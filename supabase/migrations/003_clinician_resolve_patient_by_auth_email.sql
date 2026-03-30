-- Resolve patients by Supabase Auth email (canonical login) as well as patient_profiles.patient_email.
-- Run in Supabase SQL Editor after 002_connection_requests_recommendations_calories.sql

-- Clinician invite: find user by auth email first, then profile.patient_email fallback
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

  select u.id into v_patient
  from auth.users u
  where lower(btrim(u.email::text)) = v_email
  limit 1;

  if v_patient is null then
    select pp.user_id into v_patient
    from public.patient_profiles pp
    where pp.patient_email is not null
      and lower(btrim(pp.patient_email::text)) = v_email
    limit 1;
  end if;

  if v_patient is null then
    raise exception 'No account with that email. The patient must sign up (same email you enter) first.';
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

-- Load patient in clinician portal: match mapped user by auth email or profile patient_email
create or replace function public.find_mapped_patient_by_email(p_email text)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_pid uuid;
  v_em text := lower(btrim(p_email));
begin
  if p_email is null or btrim(p_email) = '' then
    return null;
  end if;

  select m.patient_user_id into v_pid
  from public.clinician_patient_map m
  inner join auth.users u on u.id = m.patient_user_id
  where m.clinician_user_id = auth.uid()
    and lower(btrim(u.email::text)) = v_em
  limit 1;

  if v_pid is null then
    select pp.user_id into v_pid
    from public.patient_profiles pp
    inner join public.clinician_patient_map m
      on m.patient_user_id = pp.user_id
     and m.clinician_user_id = auth.uid()
    where pp.patient_email is not null
      and lower(btrim(pp.patient_email::text)) = v_em
    limit 1;
  end if;

  return v_pid;
end;
$$;
