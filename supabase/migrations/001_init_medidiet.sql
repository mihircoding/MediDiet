-- MediDiet Phase 1 — run once in Supabase SQL Editor
-- Enable Email auth + set Site URL / Redirect URLs to your hosted app (not file://)

create extension if not exists pgcrypto;

create table if not exists public.patient_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  patient_email text,
  display_name text,
  conditions text[] not null default '{}',
  labs jsonb not null default '{}'::jsonb,
  diet text,
  updated_at timestamptz not null default now()
);

create table if not exists public.clinician_patient_map (
  clinician_user_id uuid not null references auth.users (id) on delete cascade,
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (clinician_user_id, patient_user_id)
);

create table if not exists public.clinician_overrides (
  patient_user_id uuid primary key references auth.users (id) on delete cascade,
  clinician_user_id uuid not null references auth.users (id) on delete cascade,
  override_enabled boolean not null default false,
  diet_override text,
  sodium_mg int,
  sat_fat_pct numeric,
  avoid_keywords text[] not null default '{}',
  note text,
  updated_at timestamptz not null default now()
);

create table if not exists public.grocery_carts (
  id uuid primary key default gen_random_uuid(),
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  diet text not null,
  budget numeric not null,
  week_start date,
  created_at timestamptz not null default now()
);

create table if not exists public.grocery_cart_items (
  id bigint generated always as identity primary key,
  cart_id uuid not null references public.grocery_carts (id) on delete cascade,
  protocol_id text not null,
  item_id text not null,
  quantity int not null default 1
);

create table if not exists public.meal_plan_snapshots (
  id uuid primary key default gen_random_uuid(),
  patient_user_id uuid not null references auth.users (id) on delete cascade,
  diet text not null,
  budget numeric,
  week_start date,
  day_calories int[] not null default '{}',
  grocery_cart_id uuid references public.grocery_carts (id) on delete set null,
  created_at timestamptz not null default now()
);

create or replace function public.find_mapped_patient_by_email(p_email text)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_pid uuid;
begin
  if p_email is null or btrim(p_email) = '' then
    return null;
  end if;
  select pp.user_id into v_pid
  from public.patient_profiles pp
  where lower(btrim(pp.patient_email)) = lower(btrim(p_email))
    and exists (
      select 1 from public.clinician_patient_map m
      where m.clinician_user_id = auth.uid()
        and m.patient_user_id = pp.user_id
    )
  limit 1;
  return v_pid;
end;
$$;

grant execute on function public.find_mapped_patient_by_email(text) to authenticated;

alter table public.patient_profiles enable row level security;
alter table public.clinician_patient_map enable row level security;
alter table public.clinician_overrides enable row level security;
alter table public.grocery_carts enable row level security;
alter table public.grocery_cart_items enable row level security;
alter table public.meal_plan_snapshots enable row level security;

create policy patient_profiles_select on public.patient_profiles
  for select using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.clinician_patient_map m
      where m.clinician_user_id = (select auth.uid())
        and m.patient_user_id = patient_profiles.user_id
    )
  );

create policy patient_profiles_insert on public.patient_profiles
  for insert with check (user_id = (select auth.uid()));

create policy patient_profiles_update on public.patient_profiles
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy patient_profiles_delete on public.patient_profiles
  for delete using (user_id = (select auth.uid()));

create policy clinician_patient_map_select on public.clinician_patient_map
  for select using (
    clinician_user_id = (select auth.uid())
    or patient_user_id = (select auth.uid())
  );

create policy clinician_overrides_select on public.clinician_overrides
  for select using (
    patient_user_id = (select auth.uid())
    or exists (
      select 1 from public.clinician_patient_map m
      where m.clinician_user_id = (select auth.uid())
        and m.patient_user_id = clinician_overrides.patient_user_id
    )
  );

create policy clinician_overrides_insert on public.clinician_overrides
  for insert with check (
    clinician_user_id = (select auth.uid())
    and exists (
      select 1 from public.clinician_patient_map m
      where m.clinician_user_id = (select auth.uid())
        and m.patient_user_id = clinician_overrides.patient_user_id
    )
  );

create policy clinician_overrides_update on public.clinician_overrides
  for update using (
    exists (
      select 1 from public.clinician_patient_map m
      where m.clinician_user_id = (select auth.uid())
        and m.patient_user_id = clinician_overrides.patient_user_id
    )
  )
  with check (
    clinician_user_id = (select auth.uid())
    and exists (
      select 1 from public.clinician_patient_map m
      where m.clinician_user_id = (select auth.uid())
        and m.patient_user_id = clinician_overrides.patient_user_id
    )
  );

create policy clinician_overrides_delete on public.clinician_overrides
  for delete using (
    exists (
      select 1 from public.clinician_patient_map m
      where m.clinician_user_id = (select auth.uid())
        and m.patient_user_id = clinician_overrides.patient_user_id
    )
  );

create policy grocery_carts_all on public.grocery_carts
  for all using (patient_user_id = (select auth.uid()))
  with check (patient_user_id = (select auth.uid()));

create policy grocery_cart_items_all on public.grocery_cart_items
  for all using (
    exists (
      select 1 from public.grocery_carts c
      where c.id = grocery_cart_items.cart_id
        and c.patient_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.grocery_carts c
      where c.id = grocery_cart_items.cart_id
        and c.patient_user_id = (select auth.uid())
    )
  );

create policy meal_plan_snapshots_all on public.meal_plan_snapshots
  for all using (patient_user_id = (select auth.uid()))
  with check (patient_user_id = (select auth.uid()));

create index if not exists idx_grocery_carts_patient_created
  on public.grocery_carts (patient_user_id, created_at desc);

-- After both users exist in auth.users and the patient has saved a profile once:
-- insert into public.clinician_patient_map (clinician_user_id, patient_user_id)
-- values ('<clinician-uuid>', '<patient-uuid>');
