-- B35 part 1a (design 02 §4 message_kind, §5.1, §5.3 branch (2), §5.4, §6.5.1, §6.5.2, §10.1; 03 §1.8, §3.13, §3.15;
-- 08 §6.3, §6.6, §7.2; BUILD-STEPS B35, §0): the chat tables and who reads them. public.conversations holds the 1:1
-- thread of one booking, public.messages its messages; both are read through RLS by the thread's two members only,
-- unless a block separates them, and written by the database only (DM-1): the booking triggers below open a thread
-- when a booking is confirmed and close it at a cancellation, and send_message (part 2a) writes the messages. A
-- conversation that is not purged is branch (2) of the ride context. The conversation: Realtime topic comes with
-- part 1b, the RPCs with part 2. Lock order (03 §1.8, note as built): conversations sit after bookings (level 6) and
-- before trip_stops (level 7).

-- 02 §4: system stays for later lines (the trip changed, …); B35 writes none.
create type public.message_kind as enum ('text', 'quick_reply', 'system');

-- 02 §6.5.1: one thread per booking. read_only_at and purge_after are fixed by the triggers below and re-fixed by
-- the steps that move a trip's end (B36 edits, B38 arrival: TR-6, TR-8) or close a thread (B39 blocks).
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  booking_id uuid not null constraint conversations_booking_key unique references public.bookings (id) on delete cascade,
  driver_id uuid references public.profiles (id) on delete set null,
  passenger_id uuid references public.profiles (id) on delete set null,
  opened_at timestamptz not null default now(),
  read_only_at timestamptz not null,
  purge_after timestamptz not null,
  closed_reason text constraint conversations_closed_reason_chk
    check (closed_reason in ('booking_cancelled', 'blocked', 'moderation')),
  legal_hold boolean not null default false,
  last_message_at timestamptz,
  driver_read_at timestamptz,
  passenger_read_at timestamptz,
  created_at timestamptz not null default now(),
  -- Decided by Claude (B35, D13): 02 §1's updated_at rule; 02 §6.5.1's table omits it (note as built).
  updated_at timestamptz not null default now(),
  -- Decided by Claude (B35): a thread is never purged while it is still writable.
  constraint conversations_window_chk check (read_only_at <= purge_after)
);
create index conversations_driver_id_last_message_at_idx on public.conversations (driver_id, last_message_at desc);
create index conversations_passenger_id_last_message_at_idx on public.conversations (passenger_id, last_message_at desc);
create index conversations_driver_id_passenger_id_idx on public.conversations (driver_id, passenger_id);
create index conversations_passenger_id_driver_id_idx on public.conversations (passenger_id, driver_id);
create index conversations_trip_id_idx on public.conversations (trip_id);
create index conversations_purge_after_idx on public.conversations (purge_after) where not legal_hold;
alter table public.conversations enable row level security;
create trigger conversations_touch before update on public.conversations
  for each row execute function private.touch_updated_at();

-- 02 §6.5.2: text or a quick reply; no photos. A quick reply's body is its code (D14), so the row stays clean text.
create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete cascade,
  kind public.message_kind not null,
  body text not null constraint messages_body_chk check (private.is_clean_text(body, 1000)),
  quick_reply_code text constraint messages_quick_reply_code_chk
    check (quick_reply_code in ('at_pickup', 'running_5_late', 'running_10_late', 'cant_find_you', 'on_my_way', 'boarded')),
  client_msg_id uuid,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  constraint messages_sender_chk check ((kind = 'system') = (sender_id is null)),
  constraint messages_quick_reply_chk check ((kind = 'quick_reply') = (quick_reply_code is not null))
);
create index messages_conversation_id_id_idx on public.messages (conversation_id, id desc);
create unique index messages_client_msg_key on public.messages (conversation_id, sender_id, client_msg_id)
  where client_msg_id is not null;
create index messages_sender_id_created_at_idx on public.messages (sender_id, created_at desc);
alter table public.messages enable row level security;

-- 02 §5.4, :397, :1098 (DM-8): the viewer is an active member and one of the two, and the other is not in the
-- viewer's block set (either way). A null counterpart (a deleted account) blocks nobody, so the remaining member
-- keeps the thread. The active-member term is the restrictive default while the student's question waits (D-Q1).
create function private.conversation_member(p_viewer uuid, p_conv uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.is_active_member(p_viewer) and exists (
    select 1 from public.conversations as c
    where c.id = p_conv
      and ((c.driver_id = p_viewer and (c.passenger_id is null or not private.is_blocked_between(p_viewer, c.passenger_id)))
        or (c.passenger_id = p_viewer and (c.driver_id is null or not private.is_blocked_between(p_viewer, c.driver_id))))),
    false)
$$;
revoke all on function private.conversation_member(uuid, uuid) from public, anon, authenticated, service_role;

-- 02 §5.4: the policy helper, the caller as the viewer (T-FN-2, 02 §12.3).
create function private.rls_conversation_member(p_conv uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.conversation_member((select auth.uid()), p_conv)
$$;
revoke all on function private.rls_conversation_member(uuid) from public, anon, service_role;
grant execute on function private.rls_conversation_member(uuid) to authenticated;

-- 02 §6.5.1, §6.5.2: the two members, verbatim; no staff branch (DM-9; moderators read a report's evidence).
create policy conversations_select on public.conversations for select to authenticated using (
  private.rls_conversation_member(id));
create policy messages_select on public.messages for select to authenticated using (
  private.rls_conversation_member(conversation_id));
-- Every column but closed_reason and legal_hold (B35 review round 1, R1-1): 08 AZ-9 (:558) and 08 :587 win over
-- 02 :1103, since in a 1:1 thread a 'blocked' reason or a legal hold names the other member.
grant select (id, trip_id, booking_id, driver_id, passenger_id, opened_at, read_only_at, purge_after, last_message_at,
  driver_read_at, passenger_read_at, created_at, updated_at) on public.conversations to authenticated;
grant select on public.messages to authenticated;

-- 02 §5.3: the "no directory" rule, B31's definition with branch (2), a conversation between the two members that
-- is not purged yet (08 §6.3). B33 part 1b adds branch (3), the bookings.
create or replace function private.in_ride_context(p_viewer uuid, p_subject uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when p_viewer is null or p_subject is null then false
    when p_subject = p_viewer then true
    when not private.is_active_member(p_viewer) then false
    when private.is_blocked_between(p_viewer, p_subject) then false
    when exists (select 1 from public.profile_private as t
                 where t.user_id = p_subject and t.account_status in ('banned', 'deleting')) then false
    else exists (
      select 1 from public.ride_requests as r
      where r.status = 'pending'
        and ((r.driver_id = p_viewer and r.passenger_id = p_subject)
          or (r.passenger_id = p_viewer and r.driver_id = p_subject)))
      -- (2) a conversation between them that is not purged yet
      or exists (
        select 1 from public.conversations as c
        where (c.driver_id = p_viewer and c.passenger_id = p_subject)
           or (c.passenger_id = p_viewer and c.driver_id = p_subject))
  end
$$;
revoke all on function private.in_ride_context(uuid, uuid) from public, anon, authenticated, service_role;

-- S0-126 (the student, Fri 16 Oct 2026; 03 §3.15 :687): a chat stays writable for a week after the trip, so
-- chat.read_only_after_trip becomes 168 hours (B11b seeded 03 §1.6's older 24). Review round 2 (low): each duration the
-- triggers below read gets a maximum, so a staff edit cannot overflow inside an accept or a cancel.
update public.app_settings set value = '168',
  value_schema = '{"type":"integer","unit":"hours","minimum":1,"maximum":720}'
where key = 'chat.read_only_after_trip';
update public.app_settings set value_schema = '{"type":"integer","unit":"hours","minimum":1,"maximum":168}'
where key = 'chat.read_only_after_cancel';
update public.app_settings set value_schema = '{"type":"integer","unit":"days","minimum":1,"maximum":365}'
where key = 'chat.purge_after_trip';

-- 03 §3.15 "opened at acceptance" (03 §3.13; 02 :1098): a booking confirmed opens its thread, in the same
-- transaction as the accept (an AFTER INSERT trigger rather than a line in accept_ride_request; conflict 6). Its end
-- is 02 §10.1's trip end, here the booking's window (the trip's at confirmation): read-only a week after it, purged
-- 30 days after it (conflict 7; B38's TR-6 and TR-8 re-fix both at arrival). It cannot raise inside accept: the
-- window is not null, the two settings are read-only, and a second insert for one booking does nothing.
create function private.open_conversation() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.conversations (trip_id, booking_id, driver_id, passenger_id, read_only_at, purge_after)
  values (new.trip_id, new.id, new.driver_id, new.passenger_id,
    new.window_end_at + make_interval(hours => (private.setting('chat.read_only_after_trip') #>> '{}')::int),
    new.window_end_at + make_interval(days => (private.setting('chat.purge_after_trip') #>> '{}')::int))
  on conflict (booking_id) do nothing;
  return null;
end;
$$;
revoke all on function private.open_conversation() from public, anon, authenticated, service_role;
create trigger bookings_open_conversation after insert on public.bookings
  for each row when (new.status = 'confirmed') execute function private.open_conversation();

-- 03 §3.15: a cancellation makes the thread read-only 2 h later (chat.read_only_after_cancel), never later than it
-- already was, and names the reason unless another came first (a block, moderation). From cancelled_at, which
-- bookings_cancelled_chk guarantees (it is now() inside the cancel RPCs). The thread stays writable until then
-- (03 :685 over 02 :1123; conflict 4).
create function private.close_conversation_on_cancel() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.conversations
  set read_only_at = least(read_only_at,
        new.cancelled_at + make_interval(hours => (private.setting('chat.read_only_after_cancel') #>> '{}')::int)),
      closed_reason = coalesce(closed_reason, 'booking_cancelled')
  where booking_id = new.id;
  return null;
end;
$$;
revoke all on function private.close_conversation_on_cancel() from public, anon, authenticated, service_role;
create trigger bookings_close_conversation after update of status on public.bookings
  for each row when (new.status in ('cancelled_by_passenger', 'cancelled_by_driver', 'cancelled_by_system')
    and old.status is distinct from new.status)
  execute function private.close_conversation_on_cancel();

comment on table public.conversations is
  'The 1:1 driver and passenger thread of one booking (02 §6.5.1): read by its two members only, written by the database.';
comment on table public.messages is
  'The messages of a conversation (02 §6.5.2): text or a quick reply, read by the two members only, written by send_message.';
