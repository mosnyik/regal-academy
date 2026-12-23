-- Live reactions move from Postgres Changes, which checks Row Level Security
-- for every person in the room on every reaction, to a private Broadcast
-- channel per class, "reactions:<session id>", checked when someone joins.
-- Reactions are still saved in public.reactions for the instructor's totals.
begin;

-- May the signed-in user use this Realtime topic? Staff, or a student of the
-- class's cohort. Any other topic is refused, without a failed cast.
create or replace function public.can_use_reactions(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_topic ~ '^reactions:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then public.can_see_session(split_part(p_topic, ':', 2)::uuid)
    else false
  end
$$;
revoke all on function public.can_use_reactions(text) from public, anon;
grant execute on function public.can_use_reactions(text) to authenticated;

drop policy if exists reactions_receive on realtime.messages;
create policy reactions_receive on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select public.can_use_reactions((select realtime.topic()))));

drop policy if exists reactions_send on realtime.messages;
create policy reactions_send on realtime.messages for insert to authenticated
  with check (extension = 'broadcast' and (select public.can_use_reactions((select realtime.topic()))));

do $$ begin
  if exists (select 1 from pg_publication_tables
             where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reactions') then
    alter publication supabase_realtime drop table public.reactions;
  end if;
end $$;

commit;
