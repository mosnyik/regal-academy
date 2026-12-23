-- Each recording opens to its cohort's students as soon as the class has
-- ended and Mux has the video ready, so anyone who missed it can catch up.
-- Before, all of them waited for an admin to release them after the cohort
-- ended. cohorts.recordings_released_at is no longer used; it's left in
-- place. Run before deploying the code that goes with it.
begin;

drop policy if exists recordings_select on public.recordings;
create policy recordings_select on public.recordings for select to authenticated
  using (
    public.is_staff() or (
      status = 'ready' and exists (
        select 1 from public.sessions s
        where s.id = session_id and s.status = 'ended' and public.in_cohort(s.cohort_id)
      )
    )
  );

-- The class chat goes with the recording: open during class, then again
-- once the recording can be watched.
create or replace function public.can_see_chat(p_session uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_staff() or exists (
    select 1 from public.sessions s
    where s.id = p_session and public.in_cohort(s.cohort_id)
      and (public.chat_open(s.id) or (s.status = 'ended' and exists (
        select 1 from public.recordings r where r.session_id = s.id and r.status = 'ready'
      )))
  )
$$;

commit;
