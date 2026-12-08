-- Regal Cyber Academy learning platform: its tables, following the data
-- model in "Regal Cyber Academy Learning Platform Plan and Architecture"
-- (users, cohorts, enrollments, courses, sessions, devices, recordings,
-- chat_messages, attendance, audit_log), plus what the screens need: course
-- modules, staff invites, class feedback, reactions, lab progress and the
-- community feed.
--
-- It shares the Supabase project with the marketing site (regal-landing,
-- supabase/schema.sql), which already owns enrollments, inquiries,
-- waitlist and settings. Run that file first. The marketing site's table is
-- a paid application: the Stripe webhook stores the student's academy login
-- there (username = email, scrypt password_hash, must_change_password) and
-- emails the password. This platform verifies that login, so the doc's
-- "enrollments" table is called cohort_members here, linked to it.
--
-- Row Level Security is on for every table. A student only ever reads their
-- own cohort's rows; staff read everything; writes are limited by role.
-- Sign-in, device limits and revocation run on the server with the secret
-- key, through the functions at the end (callable by service_role only).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- Types

create type public.app_role as enum ('student', 'instructor', 'admin', 'owner');
create type public.account_status as enum ('invited', 'active', 'revoked');
create type public.session_status as enum ('scheduled', 'live', 'ended', 'cancelled');
create type public.recording_status as enum ('recording', 'ready', 'failed');
create type public.class_pace as enum ('too-slow', 'about-right', 'too-fast');
create type public.post_category as enum ('Questions', 'Study groups', 'Jobs', 'Wins');
create type public.lab_status as enum ('locked', 'in-progress', 'submitted', 'reviewed');
create type public.reaction_kind as enum ('thumbsUp', 'check', 'heart', 'clock');

-- ---------------------------------------------------------------- Tables

-- Everyone who can sign in. One row per auth.users row; role decides every
-- permission. "invited" until the first sign-in.
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique check (email = lower(email)),
  name text not null check (char_length(name) between 1 and 120),
  role public.app_role not null default 'student',
  status public.account_status not null default 'invited',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text
);

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  position int not null,
  title text not null,
  unique (course_id, position)
);

-- name matches the marketing site's cohort label on a paid enrollment
-- ("<cohort name> <year>", e.g. "Spring Cohort 2027").
create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id),
  name text not null unique,
  starts_on date not null,
  ends_on date not null,
  time_zone text not null default 'America/New_York',
  -- Set when an admin releases the recordings after the cohort ends.
  recordings_released_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);

-- A student's place in a cohort. application_id is their paid row in the
-- marketing site's enrollments table, where their password lives.
-- Revoking one student = set revoked_at.
create table public.cohort_members (
  user_id uuid not null references public.users (id) on delete cascade,
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  application_id uuid references public.enrollments (id) on delete set null,
  -- The student's private calendar feed: /api/calendar/<calendar_token>.
  -- Stops working when the student is revoked.
  calendar_token uuid not null unique default gen_random_uuid(),
  enrolled_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, cohort_id)
);

-- One row per live class; drives the timetable and the calendar feed.
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  module_id uuid references public.modules (id),
  -- The course week; null for an extra class outside the weekly plan.
  week int check (week > 0),
  title text not null check (char_length(title) between 1 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  instructor_id uuid references public.users (id),
  -- The class's Mux live stream (made when the instructor gets ready to
  -- broadcast) and its signed, DRM playback ID.
  mux_live_stream_id text unique,
  mux_playback_id text,
  status public.session_status not null default 'scheduled',
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index sessions_cohort_starts on public.sessions (cohort_id, starts_at);

-- Signed-in devices; enforces the 2-device limit. auth_session_id is the
-- session_id claim of the Supabase session on that device.
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  auth_session_id uuid not null unique,
  label text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index devices_user on public.devices (user_id) where revoked_at is null;

-- The stream key lets anyone broadcast as the class, so it lives apart from
-- sessions (which students can read): RLS on, no policies, so only the
-- server's secret key reads it, after checking the caller is staff.
create table public.stream_keys (
  session_id uuid primary key references public.sessions (id) on delete cascade,
  stream_key text not null
);

-- Mux records every broadcast as an asset (several if the instructor's
-- connection drops for longer than the reconnect window). Filled from Mux
-- webhooks. Students watch with signed, DRM tokens once the cohort's
-- recordings are released.
create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  mux_asset_id text not null unique,
  playback_id text,
  status public.recording_status not null default 'recording',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds int
);
create index recordings_session on public.recordings (session_id);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  is_question boolean not null default false,
  answered_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index chat_session on public.chat_messages (session_id, created_at);

-- Filled when a student opens the live class.
create table public.attendance (
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  hand_raised_at timestamptz,
  primary key (session_id, user_id)
);

create table public.reactions (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  kind public.reaction_kind not null,
  created_at timestamptz not null default now()
);
create index reactions_session on public.reactions (session_id, kind);

-- Feedback after a class. user_id is null when the student chose "Send
-- without my name"; feedback_receipts records only that they replied, so
-- one reply per student per class holds without unmasking anyone.
create table public.class_feedback (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid references public.users (id) on delete set null,
  rating int not null check (rating between 1 and 5),
  pace public.class_pace,
  helped text check (char_length(helped) <= 2000),
  unclear text check (char_length(unclear) <= 2000),
  created_at timestamptz not null default now()
);

create table public.feedback_receipts (
  session_id uuid not null references public.sessions (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (session_id, user_id)
);

-- Logins, recordings started, capture alerts, revocations.
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.users (id) on delete set null,
  action text not null,
  target text,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_target on public.audit_log (target, action);

-- Staff invitations. The link holds a random token; only its SHA-256 hash
-- is stored. Valid once, for 7 days.
create table public.staff_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email)),
  name text not null,
  role public.app_role not null check (role in ('instructor', 'admin')),
  token_hash text not null unique,
  invited_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  cancelled_at timestamptz
);

-- Lab: the exercises run in Regal Lab, a separate app. This is the
-- student's progress and the coach's feedback as the platform sees them.
create table public.lab_exercises (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  week int not null,
  title text not null,
  topic text not null,
  module text not null,
  brief text not null,
  step_names text[] not null default '{}',
  unique (course_id, week)
);

create table public.lab_progress (
  user_id uuid not null references public.users (id) on delete cascade,
  exercise_id uuid not null references public.lab_exercises (id) on delete cascade,
  status public.lab_status not null default 'locked',
  step int not null default 1,
  due_on date,
  updated_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);

create table public.lab_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  exercise_id uuid not null references public.lab_exercises (id) on delete cascade,
  coach_id uuid references public.users (id) on delete set null,
  quote text not null,
  points text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Community feed, per cohort.
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  author_id uuid not null references public.users (id) on delete cascade,
  category public.post_category not null,
  body text not null check (char_length(body) between 1 and 2000),
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);
create index posts_cohort on public.posts (cohort_id, created_at desc);

create table public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  primary key (post_id, user_id)
);

create table public.post_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.community_events (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts (id) on delete cascade,
  title text not null,
  starts_at timestamptz not null,
  note text
);

-- ---------------------------------------------------------------- Helpers
-- security definer so policies can call them without recursing into RLS.

create function public.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.users where id = auth.uid() and status <> 'revoked'
$$;

create function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() in ('instructor', 'admin', 'owner'), false)
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() in ('admin', 'owner'), false)
$$;

create function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() = 'owner', false)
$$;

-- The signed-in user is an active student of this cohort.
create function public.in_cohort(p_cohort uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.cohort_members e
    join public.users u on u.id = e.user_id
    where e.user_id = auth.uid() and e.cohort_id = p_cohort
      and e.revoked_at is null and u.status <> 'revoked'
  )
$$;

create function public.can_see_session(p_session uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_staff() or exists (
    select 1 from public.sessions s where s.id = p_session and public.in_cohort(s.cohort_id)
  )
$$;

create function public.can_see_post(p_post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_staff() or exists (
    select 1 from public.posts p where p.id = p_post and public.in_cohort(p.cohort_id)
  )
$$;

-- Names (not emails) of the people a user can see: themselves, staff, and
-- classmates. Used for chat authors, the community feed and the class list.
create view public.people with (security_barrier) as
  select u.id, u.name, u.role
  from public.users u
  where u.id = auth.uid()
     or public.is_staff()
     or u.role <> 'student'
     or exists (
       select 1 from public.cohort_members mine
       join public.cohort_members theirs on theirs.cohort_id = mine.cohort_id
       where mine.user_id = auth.uid() and mine.revoked_at is null
         and theirs.user_id = u.id
     );

-- ---------------------------------------------------------------- RLS

alter table public.users enable row level security;
alter table public.courses enable row level security;
alter table public.modules enable row level security;
alter table public.cohorts enable row level security;
alter table public.cohort_members enable row level security;
alter table public.sessions enable row level security;
alter table public.devices enable row level security;
alter table public.recordings enable row level security;
alter table public.stream_keys enable row level security;
alter table public.chat_messages enable row level security;
alter table public.attendance enable row level security;
alter table public.reactions enable row level security;
alter table public.class_feedback enable row level security;
alter table public.feedback_receipts enable row level security;
alter table public.audit_log enable row level security;
alter table public.staff_invites enable row level security;
alter table public.lab_exercises enable row level security;
alter table public.lab_progress enable row level security;
alter table public.lab_feedback enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_replies enable row level security;
alter table public.community_events enable row level security;

-- users: yourself, or staff. Admins change students; the owner changes
-- staff roles. Nobody makes an owner here.
create policy users_select on public.users for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy users_update on public.users for update to authenticated
  using (public.is_owner() or (public.is_admin() and role = 'student'))
  with check (role <> 'owner' and (public.is_owner() or role = 'student'));

create policy courses_select on public.courses for select to authenticated using (true);
create policy modules_select on public.modules for select to authenticated using (true);
create policy lab_exercises_select on public.lab_exercises for select to authenticated using (true);

create policy cohorts_select on public.cohorts for select to authenticated
  using (public.is_staff() or public.in_cohort(id));
create policy cohorts_update on public.cohorts for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy members_select on public.cohort_members for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
create policy members_write on public.cohort_members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy sessions_select on public.sessions for select to authenticated
  using (public.is_staff() or public.in_cohort(cohort_id));
create policy sessions_insert on public.sessions for insert to authenticated
  with check (public.is_admin());
create policy sessions_update on public.sessions for update to authenticated
  using (public.is_admin() or instructor_id = auth.uid())
  with check (public.is_admin() or instructor_id = auth.uid());
create policy sessions_delete on public.sessions for delete to authenticated
  using (public.is_admin());

create policy devices_select on public.devices for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Students see a recording only once it's ready and released.
create policy recordings_select on public.recordings for select to authenticated
  using (
    public.is_staff() or (
      status = 'ready' and exists (
        select 1 from public.sessions s join public.cohorts c on c.id = s.cohort_id
        where s.id = session_id and c.recordings_released_at is not null and public.in_cohort(c.id)
      )
    )
  );
create policy recordings_update on public.recordings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy chat_select on public.chat_messages for select to authenticated
  using (public.is_staff() or (deleted_at is null and public.can_see_session(session_id)));
create policy chat_insert on public.chat_messages for insert to authenticated
  with check (
    user_id = auth.uid() and public.can_see_session(session_id)
    and answered_at is null and deleted_at is null
  );
create policy chat_update on public.chat_messages for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy attendance_select on public.attendance for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
create policy attendance_insert on public.attendance for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_session(session_id));
create policy attendance_update on public.attendance for update to authenticated
  using (user_id = auth.uid() or public.is_staff())
  with check (user_id = auth.uid() or public.is_staff());

create policy reactions_select on public.reactions for select to authenticated
  using (public.can_see_session(session_id));
create policy reactions_insert on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_session(session_id));

create policy feedback_select on public.class_feedback for select to authenticated
  using (public.is_staff());
create policy feedback_insert on public.class_feedback for insert to authenticated
  with check ((user_id is null or user_id = auth.uid()) and public.can_see_session(session_id));
create policy receipts_select on public.feedback_receipts for select to authenticated
  using (user_id = auth.uid());
create policy receipts_insert on public.feedback_receipts for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_session(session_id));
create policy receipts_delete on public.feedback_receipts for delete to authenticated
  using (user_id = auth.uid());

create policy audit_select on public.audit_log for select to authenticated
  using (public.is_admin());

create policy invites_all on public.staff_invites for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

create policy lab_progress_select on public.lab_progress for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
create policy lab_feedback_select on public.lab_feedback for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
create policy lab_feedback_insert on public.lab_feedback for insert to authenticated
  with check (public.is_staff() and coach_id = auth.uid());

create policy posts_select on public.posts for select to authenticated
  using (public.is_staff() or public.in_cohort(cohort_id));
create policy posts_insert on public.posts for insert to authenticated
  with check (
    author_id = auth.uid() and (public.is_staff() or (public.in_cohort(cohort_id) and pinned = false))
  );
create policy posts_update on public.posts for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy posts_delete on public.posts for delete to authenticated
  using (author_id = auth.uid() or public.is_staff());

create policy likes_select on public.post_likes for select to authenticated
  using (public.can_see_post(post_id));
create policy likes_insert on public.post_likes for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_post(post_id));
create policy likes_delete on public.post_likes for delete to authenticated
  using (user_id = auth.uid());

create policy replies_select on public.post_replies for select to authenticated
  using (public.can_see_post(post_id));
create policy replies_insert on public.post_replies for insert to authenticated
  with check (author_id = auth.uid() and public.can_see_post(post_id));
create policy replies_delete on public.post_replies for delete to authenticated
  using (author_id = auth.uid() or public.is_staff());

create policy events_select on public.community_events for select to authenticated
  using (public.is_staff() or public.in_cohort(cohort_id));
create policy events_write on public.community_events for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------- Grants
-- Nothing for anon: every page needs a sign-in. (The marketing site's
-- tables keep their own setup: RLS on, no policies, secret key only.)

revoke all on public.users, public.courses, public.modules, public.cohorts, public.cohort_members,
  public.sessions, public.stream_keys, public.devices, public.recordings, public.chat_messages, public.attendance,
  public.reactions, public.class_feedback, public.feedback_receipts, public.audit_log,
  public.staff_invites, public.lab_exercises, public.lab_progress, public.lab_feedback, public.posts,
  public.post_likes, public.post_replies, public.community_events, public.people
  from anon;
revoke all on public.staff_invites from authenticated;
revoke all on public.stream_keys from anon, authenticated;
grant select (id, email, name, role, invited_by, created_at, expires_at, accepted_at, cancelled_at)
  on public.staff_invites to authenticated;
grant update (cancelled_at) on public.staff_invites to authenticated;
grant select on public.people to authenticated;

-- ---------------------------------------------------------------- Server-only functions
-- Called with the secret key from server actions; never from the browser.

-- Records a new signed-in device. Past p_max active devices, the oldest are
-- signed out and the admin is alerted (audit_log 'device_limit').
create function public.register_device(p_user uuid, p_auth_session uuid, p_label text, p_max int default 2)
returns int
language plpgsql security definer set search_path = '' as $$
declare
  dropped int := 0;
  old record;
begin
  insert into public.devices (user_id, auth_session_id, label)
    values (p_user, p_auth_session, left(p_label, 120))
    on conflict (auth_session_id) do update set last_seen_at = now(), revoked_at = null;
  for old in
    select id, auth_session_id, label from public.devices
    where user_id = p_user and revoked_at is null
    order by last_seen_at desc
    offset p_max
  loop
    update public.devices set revoked_at = now() where id = old.id;
    delete from auth.sessions where id = old.auth_session_id;
    insert into public.audit_log (actor_id, action, target, meta)
      values (p_user, 'device_limit', p_user::text, jsonb_build_object('signed_out', old.label));
    dropped := dropped + 1;
  end loop;
  update public.users set status = 'active', last_seen_at = now()
    where id = p_user and status = 'invited';
  return dropped;
end
$$;

-- Signs a user out everywhere (p_device null) or on one device.
create function public.sign_out_devices(p_user uuid, p_device uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.sessions s using public.devices d
    where d.user_id = p_user and (p_device is null or d.id = p_device)
      and s.id = d.auth_session_id;
  if p_device is null then
    delete from auth.sessions where user_id = p_user;
  end if;
  update public.devices set revoked_at = now()
    where user_id = p_user and revoked_at is null and (p_device is null or id = p_device);
end
$$;

revoke all on function public.register_device(uuid, uuid, text, int) from public, anon, authenticated;
revoke all on function public.sign_out_devices(uuid, uuid) from public, anon, authenticated;
grant execute on function public.register_device(uuid, uuid, text, int) to service_role;
grant execute on function public.sign_out_devices(uuid, uuid) to service_role;

-- Live chat, reactions and hands update in the room as they happen.
alter publication supabase_realtime add table public.chat_messages, public.reactions, public.attendance, public.sessions;
