-- Both apps must use this same Supabase project. No row means OFF.
begin;
alter table public.enrollments
  add column if not exists login_email_attempts integer not null default 0,
  add column if not exists login_email_error text,
  add column if not exists login_claim_id uuid,
  add column if not exists login_claimed_at timestamptz,
  add column if not exists second_payment_on date;

create table if not exists public.welcome_email_controls (
  cohort text primary key,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.welcome_email_controls enable row level security;
revoke all on public.welcome_email_controls from public, anon, authenticated;
grant select, insert, update on public.welcome_email_controls to service_role;

-- The same atomic claim protects webhook, student imports and admin releases.
-- Eligibility and the switch are checked again for each student, not just on page load.
create or replace function public.claim_welcome_email(
  student_id uuid, cohort_name text, new_hash text, previous_send timestamptz default null
) returns uuid language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  claim uuid := gen_random_uuid();
begin
  if not exists (select 1 from public.welcome_email_controls
                 where cohort = cohort_name and enabled for share) then return null; end if;
  if exists (select 1 from public.cohort_members m join public.users u on u.id = m.user_id
             join public.enrollments e on e.id = student_id
             where m.application_id = student_id or lower(u.email) = lower(e.username)) then
    return null;
  end if;
  update public.enrollments
  set login_claim_id = claim, login_claimed_at = now(),
      password_hash = new_hash, must_change_password = true
  where id = student_id and cohort = cohort_name and paid_at is not null
    and must_change_password is true
    and login_sent_at is not distinct from previous_send
    and (login_claim_id is null or login_claimed_at < now() - interval '30 minutes')
    and nullif(trim(username),'') is not null;
  if not found then return null; end if;
  return claim;
end;
$$;
revoke all on function public.claim_welcome_email(uuid,text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.claim_welcome_email(uuid,text,text,timestamptz) to service_role;
notify pgrst, 'reload schema';
commit;
