-- B39 part 2 (design 02 §4, §6.7.2, §9; 03 §1.1-§1.8, §3.17, §3.20, §4.9; 06 §9.3 evidence schema v1; 08 §6.6, §13.2,
-- §14; BUILD-STEPS B39): members report a member, a trip or a message. public.reports holds the report with a
-- server-built evidence snapshot that survives chat purging and is never changed; the reporter reads its status
-- columns only, the reported member nothing (08 §13.2). public.create_report files one, public.list_my_reports lists
-- the caller's own. Not here: the block RPCs (a later part), the staff reads and decisions (B40), the retention job
-- (B43), a rating target (X4). No message body, note, e-mail or coordinate reaches the audit row or a log.

-- 02 §4.
create type public.report_category as enum ('harassment', 'inappropriate_message', 'unsafe_driving',
  'asked_for_cash_or_fare', 'fake_identity', 'discrimination', 'spam', 'low_rating_followup', 'payment', 'other');
create type public.report_source as enum ('profile', 'chat', 'trip', 'rating', 'urgence');
create type public.report_status as enum ('open', 'in_review', 'escalated', 'actioned', 'dismissed');

-- 02 §6.7.2, verbatim. Every link is set null when its row goes, so the report and its evidence outlive them.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  target_kind text not null constraint reports_target_kind_chk check (target_kind in ('member', 'trip', 'message', 'rating')),
  target_user_id uuid references public.profiles (id) on delete set null,
  trip_id uuid references public.trips (id) on delete set null,
  booking_id uuid references public.bookings (id) on delete set null,
  conversation_id uuid references public.conversations (id) on delete set null,
  message_id bigint references public.messages (id) on delete set null,
  category public.report_category not null,
  source public.report_source not null,
  note text constraint reports_note_chk check (private.is_clean_text(note, 2000)),
  evidence jsonb not null default '{}' constraint reports_evidence_chk
    -- 02's (evidence->>'schema')::int = 1, made strict: a missing or non-numeric schema fails rather than passing as
    -- null, so the '{}' default can never be stored and only create_report's snapshot fits (decided by Claude, B39).
    check (coalesce(evidence -> 'schema' = '1'::jsonb, false) and pg_column_size(evidence) < 262144),
  status public.report_status not null default 'open',
  assigned_to uuid references public.profiles (id) on delete set null,
  resolution_reason text constraint reports_resolution_reason_chk check (private.is_clean_text(resolution_reason, 500)),
  closed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  constraint reports_closed_chk check ((status in ('actioned', 'dismissed')) = (closed_at is not null))
);
create index reports_queue_idx on public.reports (status, created_at) where status in ('open', 'in_review', 'escalated');
create index reports_target_user_id_created_at_idx on public.reports (target_user_id, created_at desc);
create index reports_reporter_id_created_at_idx on public.reports (reporter_id, created_at desc);
create index reports_conversation_id_idx on public.reports (conversation_id) where status in ('open', 'in_review', 'escalated');
alter table public.reports enable row level security;

-- 02 §6.7.2: the reporter, status columns only (the grant); the reported member never; staff through admin_* (B40).
create policy reports_select on public.reports for select to authenticated using (
  reporter_id = (select auth.uid()));
grant select (id, reporter_id, target_kind, category, source, status, created_at, closed_at)
  on public.reports to authenticated;

-- 02 §9: the reports' edges, added to B33's list (copied whole: the function replaces it).
create or replace function private.check_transition(p_table text, p_from text, p_to text) returns void
language plpgsql set search_path = ''
as $$
declare
  v_edges constant jsonb := '{
    "trips": {
      "scheduled": ["boarding", "in_progress", "lapsed", "cancelled"],
      "boarding": ["in_progress", "lapsed", "cancelled"],
      "in_progress": ["arrived", "cancelled"],
      "arrived": ["completed"]
    },
    "trip_stops": {
      "pending": ["done", "removed"]
    },
    "ride_requests": {
      "pending": ["accepted", "declined", "withdrawn", "expired", "cancelled"]
    },
    "bookings": {
      "confirmed": ["boarded", "completed", "no_show", "driver_no_show", "disputed", "cancelled_by_passenger",
        "cancelled_by_driver", "cancelled_by_system"],
      "boarded": ["completed", "disputed", "cancelled_by_driver", "cancelled_by_system"],
      "no_show": ["disputed"],
      "driver_no_show": ["disputed"],
      "completed": ["disputed"],
      "disputed": ["completed", "no_show", "driver_no_show", "cancelled_by_system"]
    },
    "reports": {
      "open": ["in_review", "dismissed"],
      "in_review": ["open", "actioned", "dismissed", "escalated"],
      "escalated": ["actioned", "dismissed"],
      "actioned": ["in_review"],
      "dismissed": ["in_review"]
    }
  }'::jsonb;
  v_allowed text[];
begin
  if p_from is not distinct from p_to then
    return;
  end if;
  v_allowed := array(select jsonb_array_elements_text(coalesce(v_edges -> p_table -> p_from, '[]')));
  if p_to is null or not (p_to = any (v_allowed)) then
    raise exception using
      errcode = 'PT409',
      message = 'invalid_state',
      detail = json_build_object('table', p_table, 'state', p_from, 'to', p_to, 'allowed', v_allowed)::text,
      hint = 'errors.invalid_state';
  end if;
end;
$$;

-- BUILD-STEPS B39 "report evidence is immutable": nobody, the owner included, changes a snapshot once filed (06 §9.3:
-- a removed message stays in it). Retention deletes the whole row (02 §10.1).
create function private.reports_evidence_frozen() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.evidence is distinct from old.evidence then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('field', 'evidence', 'state', 'frozen')::text, hint = 'errors.invalid_state';
  end if;
  return new;
end;
$$;
revoke all on function private.reports_evidence_frozen() from public, anon, authenticated, service_role;
create trigger reports_evidence_frozen before update on public.reports
  for each row execute function private.reports_evidence_frozen();
create trigger reports_status before update of status on public.reports
  for each row execute function private.status_transition();
create trigger reports_touch before update on public.reports
  for each row execute function private.touch_updated_at();

-- Critique (Opus, 16 Dec 2026, L2): create_report sets conversations.legal_hold, and both members read updated_at
-- (B35's column grant), so a hold alone must not move it: the reported member never sees a report land on their
-- thread (08 :587). Any other change still touches it.
create or replace trigger conversations_touch before update on public.conversations
  for each row
  when ((pg_catalog.to_jsonb(old) - 'legal_hold' - 'updated_at') is distinct from
        (pg_catalog.to_jsonb(new) - 'legal_hold' - 'updated_at'))
  execute function private.touch_updated_at();

-- 08 §13.4, 03 §1.7: the trail accepts report.create {target_kind} (suggested; waits for the student). Never the
-- note, the category or the target: a report can be data about an offence (08 §13.2). The whole catalogue, as B33.
create or replace function private.audit_catalogue() returns jsonb
language sql immutable set search_path = ''
as $$
  select '{
    "role.grant": {"fields": ["role"], "reason": true},
    "role.revoke": {"fields": ["role"], "reason": true},
    "role.bootstrap": {"fields": ["role"], "reason": true},
    "consent.grant": {"fields": ["purpose"], "reason": false},
    "consent.withdraw": {"fields": ["purpose"], "reason": false},
    "trip.publish": {"fields": ["campus_id", "direction"], "reason": false},
    "trip.edit": {"fields": ["edit_seq", "changed"], "reason": false},
    "booking.create": {"fields": ["trip_id"], "reason": false},
    "report.create": {"fields": ["target_kind"], "reason": false}
  }'::jsonb
$$;

-- The student's answer of Tue 15 Dec 2026 (02 §5.3, 03 §4.9): a report is a safety act, so a block, either way, never
-- stops it. May p_viewer report p_subject? private.in_ride_context's rule without its block line and its request state: an active reporter, a
-- subject that is not banned or deleting, and a request (any state) or a conversation the two shared (every booking opens
-- one). The answer is the same with or without a block, so it reveals none, and it never lists members (no directory).
create function private.report_context(p_viewer uuid, p_subject uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when p_viewer is null or p_subject is null or p_subject = p_viewer then false
    when not private.is_active_member(p_viewer) then false
    when exists (select 1 from public.profile_private as t
                 where t.user_id = p_subject and t.account_status in ('banned', 'deleting')) then false
    else exists (
      -- Any state (B39 part 1 round 2, M2): a block's own cancel of the pair's request, a decline, an expiry and a
      -- withdrawal all leave the same history, so the answer never says which of them happened (08 AZ-9).
      select 1 from public.ride_requests as r
      where ((r.driver_id = p_viewer and r.passenger_id = p_subject)
          or (r.passenger_id = p_viewer and r.driver_id = p_subject)))
      or exists (
        select 1 from public.conversations as c
        where (c.driver_id = p_viewer and c.passenger_id = p_subject)
           or (c.passenger_id = p_viewer and c.driver_id = p_subject))
  end
$$;
revoke all on function private.report_context(uuid, uuid) from public, anon, authenticated, service_role;

-- A message: private.conversation_member's rule without its block terms (an active member, one of the thread's two).
create function private.report_conversation_member(p_viewer uuid, p_conv uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.is_active_member(p_viewer) and exists (
    select 1 from public.conversations as c
    where c.id = p_conv and (c.driver_id = p_viewer or c.passenger_id = p_viewer)), false)
$$;
revoke all on function private.report_conversation_member(uuid, uuid) from public, anon, authenticated, service_role;

-- 03 §4.9: may p_viewer report the trip? A ride context with it (a booking of the viewer on it, in any state, or a
-- request of the viewer's, in any state), whatever a block says; or a trip the viewer could see in search right now (scheduled, its driver
-- active, no block either way), so a prospect can report an offensive trip note. Never the viewer's own trip, never
-- one whose driver is banned or deleting (02 §5.3's subject rule).
create function private.trip_reportable(p_viewer uuid, p_trip uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.is_active_member(p_viewer) and exists (
    select 1 from public.trips as t
    where t.id = p_trip and t.driver_id is not null and t.driver_id <> p_viewer
      and not exists (select 1 from public.profile_private as pp
                      where pp.user_id = t.driver_id and pp.account_status in ('banned', 'deleting'))
      and (exists (select 1 from public.bookings as b where b.trip_id = t.id and b.passenger_id = p_viewer)
        or exists (select 1 from public.ride_requests as r
                   where r.trip_id = t.id and r.passenger_id = p_viewer)
        or (t.status = 'scheduled' and private.is_active_member(t.driver_id)
          and not private.is_blocked_between(p_viewer, t.driver_id)))), false)
$$;
revoke all on function private.trip_reportable(uuid, uuid) from public, anon, authenticated, service_role;

-- 06 §9.3 schema v1's trip block: direction, departure, status, the note the driver wrote (what a searcher saw, the
-- reason a prospect reports a trip, 03 §4.9) and the stops as role labels only (R-8): never a stop's label, address
-- or point. The campus end carries the campus's short name.
create function private.report_trip_block(p_trip uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('trip_id', t.id, 'direction', t.direction, 'departure_at', t.departure_at,
    'status', t.status, 'notes', t.notes,
    'stops', coalesce((
      select jsonb_agg(jsonb_build_object('seq', s.seq, 'label', case
          when s.kind = 'origin' then case when t.direction = 'to_campus' then 'Driver departure' else c.short_name end
          when s.kind = 'destination' then case when t.direction = 'to_campus' then c.short_name else 'Driver destination' end
          when s.kind = 'pickup' then 'Pickup ' || s.n
          else 'Drop-off ' || s.n end) order by s.seq)
      from (select ts.seq, ts.kind, row_number() over (partition by ts.kind order by ts.seq) as n
            from public.trip_stops as ts where ts.trip_id = t.id and ts.status <> 'removed') as s), '[]'))
  from public.trips as t join public.campuses as c on c.id = t.campus_id
  where t.id = p_trip
$$;
revoke all on function private.report_trip_block(uuid) from public, anon, authenticated, service_role;

-- 03 §4.9: the caller files a report on a member, a trip or a message (a rating with X4). Checked in order, the first
-- failure wins: not deleted; the inputs; a ride context with the target, or for a trip one the caller could see in
-- search; at most limits.reports_per_day a Beirut day; then an identical open report (same target and category)
-- returns the existing id. Else the report with its evidence snapshot (06 §9.3 v1: built here, never from the
-- client; senders labelled target, reporter or other, never by id), the conversation held, report.received to the
-- reporter and the audit row. Returns {report_id}; idempotent by p_client_request_id (03 §1.4). Anything that does not
-- qualify is not_found: a block, an unknown id and a stranger look the same (no directory, 03 §1.3).
create function public.create_report(
  p_target_kind text,
  p_target_id text,
  p_category text,
  p_source text,
  p_note text default null,
  p_include_conversation boolean default false,
  p_client_request_id uuid default null
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_include constant boolean := coalesce(p_include_conversation, false);
  v_response jsonb;
  v_note text;
  v_target uuid;
  v_trip uuid;
  v_booking uuid;
  v_conv uuid;
  v_message public.messages;
  v_id uuid;
  v_messages jsonb := '[]'::jsonb;
  v_request_note text;
  v_evidence jsonb;
  v_notification uuid;
begin
  -- 1-2. Not deleted (03 §4.9 Auth); a replay returns its stored response.
  perform private.assert_not_deleted(v_uid);
  v_response := private.idem_begin(v_uid, 'create_report', p_client_request_id, jsonb_build_object(
    'target_kind', p_target_kind, 'target_id', p_target_id, 'category', p_category, 'source', p_source,
    'note', p_note, 'include_conversation', v_include));
  if v_response is not null then
    return v_response;
  end if;

  -- 3. The inputs: 02's target kinds and enums; the X4 and X5 sources behind their flags; a note of at most 1000
  -- characters once cleaned (02's CHECK allows 2000; 03 §4.9 takes 1000).
  if p_target_kind is null or p_target_kind not in ('member', 'trip', 'message', 'rating') then
    perform private.invalid_input('target_kind', 'enum');
  end if;
  if p_target_kind = 'rating' then
    perform private.invalid_input('target_kind', 'not_available');
  end if;
  if p_category is null or not (p_category = any (enum_range(null::public.report_category)::text[])) then
    perform private.invalid_input('category', 'enum');
  end if;
  if p_source is null or not (p_source = any (enum_range(null::public.report_source)::text[])) then
    perform private.invalid_input('source', 'enum');
  end if;
  if (p_source = 'rating' and not private.feature('ratings')) or (p_source = 'urgence' and not private.feature('urgence')) then
    perform private.invalid_input('source', 'not_available');
  end if;
  v_note := private.clean_text(p_note, true);
  if v_note is not null and not private.is_clean_text(v_note, 1000) then
    perform private.invalid_input('note', 'length');
  end if;

  -- 4. The target and the ride context.
  if p_target_kind in ('member', 'trip') then
    if p_target_id is null
      or p_target_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      perform private.invalid_input('target_id', 'format');
    end if;
  elsif p_target_id is null or p_target_id !~ '^[0-9]{1,18}$' then
    perform private.invalid_input('target_id', 'format');
  end if;

  if p_target_kind = 'member' then
    v_target := p_target_id::uuid;
    if v_target = v_uid or not private.report_context(v_uid, v_target) then
      raise exception using errcode = 'PT404', message = 'not_found',
        detail = json_build_object('field', 'target_id')::text, hint = 'errors.not_found';
    end if;
    if v_include then
      -- The pair's latest thread, whatever a block says (a report is a safety act).
      select c.id into v_conv from public.conversations as c
      where (c.driver_id = v_uid and c.passenger_id = v_target) or (c.passenger_id = v_uid and c.driver_id = v_target)
      order by coalesce(c.last_message_at, c.opened_at) desc, c.id
      limit 1;
    end if;
    -- The target's request note, as the reporter (its driver) saw it.
    select r.note into v_request_note from public.ride_requests as r
    where r.passenger_id = v_target and r.driver_id = v_uid and r.note is not null
    order by r.created_at desc limit 1;
  elsif p_target_kind = 'trip' then
    v_trip := p_target_id::uuid;
    if not private.trip_reportable(v_uid, v_trip) then
      raise exception using errcode = 'PT404', message = 'not_found',
        detail = json_build_object('field', 'target_id')::text, hint = 'errors.not_found';
    end if;
    select t.driver_id into v_target from public.trips as t where t.id = v_trip;
    select b.id into v_booking from public.bookings as b
    where b.trip_id = v_trip and b.passenger_id = v_uid order by b.created_at desc, b.id limit 1;
    if v_include then
      select c.id into v_conv from public.conversations as c
      where c.trip_id = v_trip and c.passenger_id = v_uid and c.driver_id = v_target
      order by c.opened_at desc, c.id limit 1;
    end if;
  else
    -- A message the caller can read in its own thread (02 §5.4), written by the other member, not removed.
    select * into v_message from public.messages as m where m.id = p_target_id::bigint;
    if not found or v_message.sender_id is null or v_message.sender_id = v_uid or v_message.hidden_at is not null
      or not private.report_conversation_member(v_uid, v_message.conversation_id)
      -- Round 2 (L2): the member path's subject rule (02 §5.3): a banned or deleting sender is out of every context.
      or exists (select 1 from public.profile_private as pp
                 where pp.user_id = v_message.sender_id and pp.account_status in ('banned', 'deleting')) then
      raise exception using errcode = 'PT404', message = 'not_found',
        detail = json_build_object('field', 'target_id')::text, hint = 'errors.not_found';
    end if;
    v_target := v_message.sender_id;
    v_conv := v_message.conversation_id;
  end if;
  if v_conv is not null then
    select c.booking_id, c.trip_id into v_booking, v_trip from public.conversations as c where c.id = v_conv;
  end if;

  -- 5. 08 §14: at most limits.reports_per_day a Beirut day.
  perform private.rl_hit('create_report', v_uid::text, (private.setting('limits.reports_per_day') #>> '{}')::integer,
    interval '1 day');

  -- 6. 03 §1.8: the caller's lock (level 4), so two identical reports never both insert; an identical open report
  -- (same target and category) returns the existing id (03 §3.17).
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  select r.id into v_id from public.reports as r
  where r.reporter_id = v_uid and r.target_kind = p_target_kind and r.category = p_category::public.report_category
    and r.status in ('open', 'in_review', 'escalated')
    and r.target_user_id is not distinct from v_target
    and (p_target_kind <> 'trip' or r.trip_id = v_trip)
    and (p_target_kind <> 'message' or r.message_id = v_message.id)
    -- Review round 1 (L2): a repeat that adds the reporter's yes to the conversation is not identical to a report
    -- that left it out, since the held thread is what the snapshot and the legal hold need. Critique (16 Dec, L1):
    -- the same thread, not any thread, so a newer thread is captured and held; and a message report holds its
    -- neighbours only if it was made with the yes (its snapshot has more than the message), or none exist.
    and (v_conv is null or r.conversation_id = v_conv)
    and (p_target_kind <> 'message' or not v_include or jsonb_array_length(r.evidence -> 'messages') > 1
      or not exists (select 1 from public.messages as x
                     where x.conversation_id = v_conv and x.hidden_at is null and x.id <> v_message.id))
  order by r.created_at, r.id limit 1;
  if v_id is not null then
    return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('report_id', v_id));
  end if;

  -- 7. The snapshot (06 §9.3 v1). A message: it, and with the reporter's yes the 10 before and the 10 after; a member
  -- or a trip with the reporter's yes: the thread's last 50. Removed messages are left out (the reporter no longer
  -- saw them).
  if v_conv is not null then
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id,
        'sender', case when m.sender_id = v_target then 'target' when m.sender_id = v_uid then 'reporter' else 'other' end,
        'sent_at', m.created_at, 'body', m.body) order by m.id), '[]')
    into v_messages
    from (
      select x.* from public.messages as x
      where p_target_kind = 'message' and x.id = v_message.id
      union all
      (select x.* from public.messages as x
       where p_target_kind = 'message' and v_include and x.conversation_id = v_conv and x.hidden_at is null
         and x.id < v_message.id order by x.id desc limit 10)
      union all
      (select x.* from public.messages as x
       where p_target_kind = 'message' and v_include and x.conversation_id = v_conv and x.hidden_at is null
         and x.id > v_message.id order by x.id limit 10)
      union all
      (select x.* from public.messages as x
       where p_target_kind <> 'message' and x.conversation_id = v_conv and x.hidden_at is null
       order by x.id desc limit 50)
    ) as m;
  end if;
  v_evidence := jsonb_build_object(
    'schema', 1,
    'captured_at', v_now,
    'target', (select jsonb_build_object('user_id', p.id, 'display_name', p.first_name || ' ' || p.last_name,
        -- Review round 1 (L3b): the faculty is on the person card, which a prospect reporting a trip never saw (05 M35).
        'faculty', case when p_target_kind <> 'trip' or v_booking is not null or v_request_note is not null
          then (select f.name from public.faculties as f where f.code = p.faculty_code) end)
      from public.profiles as p where p.id = v_target),
    'trip', case when v_trip is not null then private.report_trip_block(v_trip) end,
    'messages', v_messages,
    'request_note', v_request_note,
    'photo_path', null,
    'rating', null);

  insert into public.reports (reporter_id, target_kind, target_user_id, trip_id, booking_id, conversation_id, message_id,
    category, source, note, evidence)
  values (v_uid, p_target_kind, v_target, v_trip, v_booking, v_conv, v_message.id,
    p_category::public.report_category, p_source::public.report_source, v_note, v_evidence)
  returning id into v_id;

  -- 8. 02 §6.5.1, 08 §13.2: the thread is kept past its purge date while the report is open.
  if v_conv is not null then
    update public.conversations as c set legal_hold = true where c.id = v_conv and not c.legal_hold;
  end if;

  -- 9. 03 §3.20: report.received, in-app, to the reporter. private.emit never tells the actor about its own action,
  -- so the inbox row and its broadcast are written here as emit writes them (the catalogue gives it no push).
  insert into public.notifications (user_id, type, ctx, dedupe_key)
  values (v_uid, 'report.received', jsonb_build_object('report_id', v_id), 'report.received:' || v_id::text)
  on conflict (dedupe_key) do nothing
  returning id into v_notification;
  if v_notification is not null then
    perform private.broadcast('user:' || v_uid::text, 'notification.created',
      jsonb_build_object('notification_id', v_notification));
  end if;

  -- 10. The trail (03 §1.7): the kind only.
  perform private.audit(v_uid, 'report.create', 'report', v_id::text, jsonb_build_object('target_kind', p_target_kind));
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('report_id', v_id));
end;
$$;
revoke all on function public.create_report(text, text, text, text, text, boolean, uuid) from public, anon, service_role;
grant execute on function public.create_report(text, text, text, text, text, boolean, uuid) to authenticated;
comment on function public.create_report(text, text, text, text, text, boolean, uuid) is
  'B39, 03 §4.9: the caller reports a member, a trip or a message it met; the evidence snapshot, the legal hold.';

-- 03 §4.9, 05 M63b: the caller's own reports, newest first, with the status columns of 02 §6.7.2's grant only: no
-- target, no note, no evidence, no staff column. Not deleted (03 §1.2): suspended and banned members too.
create function public.list_my_reports() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_not_deleted(v_uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'target_kind', r.target_kind, 'category', r.category,
      'source', r.source, 'status', r.status, 'created_at', r.created_at, 'closed_at', r.closed_at)
      order by r.created_at desc, r.id)
    from public.reports as r where r.reporter_id = v_uid), '[]');
end;
$$;
revoke all on function public.list_my_reports() from public, anon, service_role;
grant execute on function public.list_my_reports() to authenticated;
comment on function public.list_my_reports() is
  'B39, 03 §4.9: the caller''s own reports, status columns only.';

comment on table public.reports is
  'A report on a member, a trip or a message (02 §6.7.2): read by its reporter, status columns only; frozen evidence.';
