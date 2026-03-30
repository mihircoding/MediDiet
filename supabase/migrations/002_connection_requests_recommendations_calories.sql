-- MediDiet Phase 1b — run in Supabase SQL Editor after 001_init_medidiet.sql
-- Consent-based clinician link, food recommendations, daily cart kcal log

-- ── Connection requests (patient must accept before map row exists) ─────────
create table if not exists public.clinician_connection_requests (
  id uuid primary key default gen_random_uuid(),
  clinician_user_id uuid not null references auth.users (id) on delete cascade,
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  message text,
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create unique index if not exists uq_clinician_connection_pending
  on public.clinician_connection_requests (clinician_user_id, patient_user_id)
  where status = 'pending';

-- ── Clinician food recommendations (only after map exists; patient marks seen) ─
create table if not exists public.clinician_food_recommendations (
  id uuid primary key default gen_random_uuid(),
  clinician_user_id uuid not null references auth.users (id) on delete cascade,
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  diet_context text,
  foods text not null,
  note text,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);

-- ── Estimated kcal in cart per calendar day (updated when patient saves cart) ─
create table if not exists public.patient_cart_calorie_days (
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  total_kcal integer not null default 0,
  item_count integer not null default 0,
  grocery_cart_id uuid references public.grocery_carts (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (patient_user_id, day)
);

create index if not exists idx_cart_calorie_days_patient_day
  on public.patient_cart_calorie_days (patient_user_id, day desc);

-- ── RPC: clinician invites by email (patient must have saved profile once) ─
create or replace function public.send_clinician_connection_request(p_patient_email text, p_message text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clin uuid := auth.uid();
  v_patient uuid;
  v_req uuid;
  v_email text := lower(btrim(p_patient_email));
begin
  if v_clin is null then
    raise exception 'Not authenticated';
  end if;
  if v_email = '' then
    raise exception 'Patient email required';
  end if;
  select pp.user_id into v_patient
  from public.patient_profiles pp
  where lower(btrim(pp.patient_email)) = v_email
  limit 1;
  if v_patient is null then
    raise exception 'No patient profile with that email. Patient must sign in and save their profile once.';
  end if;
  if v_patient = v_clin then
    raise exception 'Cannot connect to your own account.';
  end if;
  if exists (
    select 1 from public.clinician_patient_map m
    where m.clinician_user_id = v_clin and m.patient_user_id = v_patient
  ) then
    raise exception 'Already connected with this patient.';
  end if;
  if exists (
    select 1 from public.clinician_connection_requests r
    where r.clinician_user_id = v_clin and r.patient_user_id = v_patient and r.status = 'pending'
  ) then
    raise exception 'A pending request already exists for this patient.';
  end if;
  insert into public.clinician_connection_requests (clinician_user_id, patient_user_id, status, message)
  values (v_clin, v_patient, 'pending', nullif(btrim(p_message), ''))
  returning id into v_req;
  return v_req;
end;
$$;

grant execute on function public.send_clinician_connection_request(text, text) to authenticated;

-- ── RPC: patient accepts or rejects ─────────────────────────────────────────
create or replace function public.respond_clinician_connection_request(p_request_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_patient uuid := auth.uid();
  r record;
begin
  if v_patient is null then
    raise exception 'Not authenticated';
  end if;
  select * into r from public.clinician_connection_requests
  where id = p_request_id and patient_user_id = v_patient and status = 'pending';
  if not found then
    raise exception 'Request not found or already handled.';
  end if;
  if p_accept then
    update public.clinician_connection_requests
    set status = 'accepted', responded_at = now()
    where id = p_request_id;
    insert into public.clinician_patient_map (clinician_user_id, patient_user_id)
    values (r.clinician_user_id, r.patient_user_id)
    on conflict do nothing;
  else
    update public.clinician_connection_requests
    set status = 'rejected', responded_at = now()
    where id = p_request_id;
  end if;
end;
$$;

grant execute on function public.respond_clinician_connection_request(uuid, boolean) to authenticated;

-- ── RPC: clinician cancels own pending request ─────────────────────────────
create or replace function public.cancel_clinician_connection_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clin uuid := auth.uid();
  v_id uuid;
begin
  if v_clin is null then
    raise exception 'Not authenticated';
  end if;
  update public.clinician_connection_requests
  set status = 'cancelled', responded_at = now()
  where id = p_request_id and clinician_user_id = v_clin and status = 'pending'
  returning id into v_id;
  if v_id is null then
    raise exception 'Cannot cancel this request.';
  end if;
end;
$$;

grant execute on function public.cancel_clinician_connection_request(uuid) to authenticated;

-- ── RLS ─────────────────────────────────────────────────────────────────────
alter table public.clinician_connection_requests enable row level security;
alter table public.clinician_food_recommendations enable row level security;
alter table public.patient_cart_calorie_days enable row level security;

create policy clinician_connection_requests_select on public.clinician_connection_requests
  for select using (
    clinician_user_id = (select auth.uid()) or patient_user_id = (select auth.uid())
  );

-- Inserts only via RPC (security definer). No direct insert policy for clients.

create policy clinician_food_recommendations_select on public.clinician_food_recommendations
  for select using (
    patient_user_id = (select auth.uid())
    or clinician_user_id = (select auth.uid())
  );

create policy clinician_food_recommendations_insert on public.clinician_food_recommendations
  for insert with check (
    clinician_user_id = (select auth.uid())
    and exists (
      select 1 from public.clinician_patient_map m
      where m.clinician_user_id = (select auth.uid())
        and m.patient_user_id = clinician_food_recommendations.patient_user_id
    )
  );

create policy clinician_food_recommendations_update on public.clinician_food_recommendations
  for update using (patient_user_id = (select auth.uid()))
  with check (patient_user_id = (select auth.uid()));

create policy patient_cart_calorie_days_all on public.patient_cart_calorie_days
  for all using (patient_user_id = (select auth.uid()))
  with check (patient_user_id = (select auth.uid()));
