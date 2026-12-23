-- Live class chat moves from Postgres Changes, which checks Row Level
-- Security for every person in the room on every message, to a private
-- Broadcast channel per class, "chat:<session id>", checked on joining.
-- The database sends each message after saving it, and nobody else may send
-- on that channel, so a message can't be forged in someone's name.
--
-- Class chat works like a Google Meet call's: it's open only while the class
-- is, and afterwards is kept only as part of the recording. A class with no
-- recording has its chat deleted. (The community feed is separate: posts and
-- replies are kept.)
--
-- Run before deploying the code that uses it. chat_messages stays in the
-- supabase_realtime publication, so the previous version keeps working.
begin;

create or replace function public.can_read_chat(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_topic ~ '^chat:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then public.can_see_session(split_part(p_topic, ':', 2)::uuid)
    else false
  end
$$;
revoke all on function public.can_read_chat(text) from public, anon;
grant execute on function public.can_read_chat(text) to authenticated;

-- Receive only: there is deliberately no insert policy for "chat:" topics.
drop policy if exists chat_receive on realtime.messages;
create policy chat_receive on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select public.can_read_chat((select realtime.topic()))));

-- Each message goes to the whole room, and Supabase disconnects people past
-- its messages-per-second limit, so a student may send 5 every 10 seconds.
-- The time is the server's: a browser can't backdate a message.
create or replace function public.check_chat_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if; -- the server's secret key
  new.created_at := now();
  if not public.is_staff() and (
    select count(*) from public.chat_messages
    where session_id = new.session_id and user_id = new.user_id
      and created_at > now() - interval '10 seconds'
  ) >= 5 then
    raise exception 'chat_too_fast';
  end if;
  return new;
end
$$;

create or replace function public.broadcast_chat_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  author record;
begin
  if tg_op = 'INSERT' then
    select u.name, u.role <> 'student' as staff into author from public.users u where u.id = new.user_id;
    perform realtime.send(
      jsonb_build_object(
        'id', new.id, 'user_id', new.user_id, 'body', new.body, 'is_question', new.is_question,
        'answered_at', new.answered_at, 'created_at', new.created_at,
        'author', jsonb_build_object('name', author.name, 'staff', author.staff)
      ),
      'message', 'chat:' || new.session_id, true);
  else
    perform realtime.send(
      jsonb_build_object('id', new.id, 'answered', new.answered_at is not null, 'deleted', new.deleted_at is not null),
      'change', 'chat:' || new.session_id, true);
  end if;
  return null;
end
$$;
revoke all on function public.check_chat_message() from public, anon, authenticated;
revoke all on function public.broadcast_chat_message() from public, anon, authenticated;

drop trigger if exists chat_check on public.chat_messages;
create trigger chat_check before insert on public.chat_messages
  for each row execute function public.check_chat_message();

drop trigger if exists chat_broadcast_new on public.chat_messages;
create trigger chat_broadcast_new after insert on public.chat_messages
  for each row execute function public.broadcast_chat_message();

drop trigger if exists chat_broadcast_change on public.chat_messages;
create trigger chat_broadcast_change after update on public.chat_messages
  for each row when (old.answered_at is distinct from new.answered_at or old.deleted_at is distinct from new.deleted_at)
  execute function public.broadcast_chat_message();

-- ---------------------------------------------------------------- Only while class is on

-- Chat is open until the class ends (or, if it never went live, until its
-- end time).
create or replace function public.chat_open(p_session uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sessions s
    where s.id = p_session and (s.status = 'live' or (s.status = 'scheduled' and now() < s.ends_at))
  )
$$;

-- Students read it during class, then only once the recordings are released.
create or replace function public.can_see_chat(p_session uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_staff() or exists (
    select 1 from public.sessions s join public.cohorts c on c.id = s.cohort_id
    where s.id = p_session and public.in_cohort(c.id)
      and (public.chat_open(s.id) or (s.status = 'ended' and c.recordings_released_at is not null))
  )
$$;
revoke all on function public.chat_open(uuid), public.can_see_chat(uuid) from public, anon;
grant execute on function public.chat_open(uuid), public.can_see_chat(uuid) to authenticated;

drop policy if exists chat_select on public.chat_messages;
create policy chat_select on public.chat_messages for select to authenticated
  using (public.is_staff() or (deleted_at is null and public.can_see_chat(session_id)));

drop policy if exists chat_insert on public.chat_messages;
create policy chat_insert on public.chat_messages for insert to authenticated
  with check (
    user_id = auth.uid() and public.can_see_session(session_id) and public.chat_open(session_id)
    and answered_at is null and deleted_at is null
  );

-- A class turns live only when its broadcast reaches Mux, which records it.
-- So a class that closes without having been live has no recording to keep
-- the chat with. One that was live may still be waiting for its recording:
-- its chat goes only if every recording fails or is deleted.
create or replace function public.clear_unrecorded_chat() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'sessions' then
    delete from public.chat_messages where session_id = new.id;
  elsif not exists (select 1 from public.recordings where session_id = old.session_id and status <> 'failed')
    and exists (select 1 from public.sessions where id = old.session_id and status in ('ended', 'cancelled')) then
    delete from public.chat_messages where session_id = old.session_id;
  end if;
  return null;
end
$$;
revoke all on function public.clear_unrecorded_chat() from public, anon, authenticated;

drop trigger if exists chat_clear_on_close on public.sessions;
create trigger chat_clear_on_close after update of status on public.sessions
  for each row when (old.status = 'scheduled' and new.status in ('ended', 'cancelled'))
  execute function public.clear_unrecorded_chat();

drop trigger if exists chat_clear_on_failed on public.recordings;
create trigger chat_clear_on_failed after update of status on public.recordings
  for each row when (new.status = 'failed') execute function public.clear_unrecorded_chat();

drop trigger if exists chat_clear_on_deleted on public.recordings;
create trigger chat_clear_on_deleted after delete on public.recordings
  for each row execute function public.clear_unrecorded_chat();

commit;
