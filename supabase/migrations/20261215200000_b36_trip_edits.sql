-- B36 part 3a (03 §1.3, §1.4, §1.8, §3.8, §4.2 update_trip; 02 §6.3.5 trip_changes, §6.4.5; 05 M30, M32): the edits
-- that need no quote. The driver changes the seats or the note of one occurrence; every accepted edit bumps
-- edit_seq, writes one trip_changes row and an audit row, frees the live seats' cancellation until the departure
-- (DL-3) and tells each live passenger and pending requester (trip.edited). A passenger reads the trip's last change
-- and keeps their seat. The departure, the latest arrival and the pin need an edit quote: part 3b adds them to
-- private.update_trip_core, with the request expiry recompute and the pickup promises (§3.8 steps 3, 4 and 5).

-- 03 §4.2's rate limit (`rate_limited`, limits.trip_edits_per_day); 03 names no value: 20 in any 24 h, a staff row.
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
values ('limits.trip_edits_per_day', '20', '{"type":"integer","minimum":1}', 'staff', true, 'limits', 'Core',
  'settings.limits.trip_edits_per_day.help');

-- 03 §3.8 step 1: an audit row per accepted edit, with the edit_seq and the names of the changed fields (never a
-- note's text or a place).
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
    "booking.create": {"fields": ["trip_id"], "reason": false}
  }'::jsonb
$$;

-- 02 §6.3.5: one row per edit, append-only (DM-12), so the app can show what changed (05 M32). A moved pin is a
-- distance in part 3b, never a coordinate.
create table public.trip_changes (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips (id) on delete cascade,
  edit_seq integer not null constraint trip_changes_edit_seq_chk check (edit_seq > 1),
  changed_by uuid,
  actor public.actor_kind not null,
  fields jsonb not null constraint trip_changes_fields_chk check (jsonb_typeof(fields) = 'object' and fields <> '{}'),
  shifted_stops jsonb not null default '[]' constraint trip_changes_shifted_stops_chk
    check (jsonb_typeof(shifted_stops) = 'array'),
  created_at timestamptz not null default now(),
  constraint trip_changes_trip_edit_seq_key unique (trip_id, edit_seq)
);
comment on table public.trip_changes is 'B36, 02 §6.3.5: one row per trip edit, append-only.';
alter table public.trip_changes enable row level security;
-- The driver reads the table; a passenger reads only their trip's changes made while their seat is live, through
-- get_last_trip_change, so a note the driver replaced never reaches a later or former passenger (review round 1).
create policy trip_changes_select on public.trip_changes for select to authenticated using (
  private.rls_trip_driver(trip_id));
create trigger trip_changes_append_only before update or delete on public.trip_changes
  for each row execute function private.forbid_update_delete();
create trigger trip_changes_no_truncate before truncate on public.trip_changes
  for each statement execute function private.forbid_update_delete();
revoke all on table public.trip_changes from public, anon, authenticated, service_role;
grant select on public.trip_changes to authenticated;

-- 03 §3.8, one occurrence, as the trip's driver: validates the patch against the trip's state, applies it and
-- tells the members (§3.8 steps 1 and 2; trip.edited per recipient). Called by update_trip with the trip locked
-- and its edit_seq checked, and by B29's series edits (L15) per occurrence with p_operation, the bulk operation's
-- key: the inbox and push dedupe on it, so a series edit tells each member once (DL-17; the push half with part
-- 3b). Owner-only.
create function private.update_trip_core(p_trip_id uuid, p_driver uuid, p_patch jsonb, p_quote_id uuid,
  p_ack_late_risk boolean, p_operation text, p_now timestamptz) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  v_trip public.trips;
  v_key text;
  v_fields jsonb := '{}';
  v_seats numeric;
  v_notes text;
  v_seq integer;
  v_changed text;
  v_told uuid[] := '{}';
  v_uid uuid;
  v_ctx jsonb;
begin
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}' then
    perform private.invalid_input('patch', 'object');
  end if;
  for v_key in select k from jsonb_object_keys(p_patch) as k order by k loop
    if v_key not in ('departure_at', 'latest_arrival_at', 'pin', 'seats_total', 'notes', 'price_mode',
      'price_cap_minor', 'vehicle_id', 'instant_booking') then
      perform private.invalid_input('patch', 'unknown_key');
    end if;
  end loop;
  -- Part 3b brings the quote-carrying fields; X1, X3 and X7 their keys, behind their flags.
  for v_key in select k from jsonb_object_keys(p_patch) as k order by k loop
    if v_key not in ('seats_total', 'notes') then
      perform private.invalid_input(v_key, 'not_available');
    end if;
  end loop;
  if p_quote_id is not null then
    perform private.invalid_input('route_quote_id', 'not_available');
  end if;

  select * into v_trip from public.trips as t where t.id = p_trip_id for update;
  if not found or v_trip.driver_id is distinct from p_driver then
    perform private.not_found('trip_id');
  end if;

  if p_patch ? 'seats_total' then
    if jsonb_typeof(p_patch -> 'seats_total') <> 'number' then
      perform private.invalid_input('seats_total', 'seats_1_to_4');
    end if;
    v_seats := (p_patch ->> 'seats_total')::numeric;
    if v_seats <> trunc(v_seats) or v_seats not between 1 and 4 then
      perform private.invalid_input('seats_total', 'seats_1_to_4');
    end if;
    if v_trip.status = 'scheduled' then
      if v_seats < v_trip.seats_booked then
        perform private.invalid_input('seats_total', 'seats_below_booked');
      end if;
    elsif v_trip.status <> 'boarding' or v_seats < v_trip.seats_total then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('field', 'seats_total', 'state', v_trip.status)::text, hint = 'errors.invalid_state';
    end if;
    if v_seats <> v_trip.seats_total then
      v_fields := v_fields || jsonb_build_object('seats_total', jsonb_build_array(v_trip.seats_total, v_seats::integer));
    end if;
  end if;
  if p_patch ? 'notes' then
    if jsonb_typeof(p_patch -> 'notes') not in ('string', 'null') then
      perform private.invalid_input('notes', 'text');
    end if;
    if v_trip.status not in ('scheduled', 'boarding') then
      raise exception using errcode = 'PT409', message = 'invalid_state',
        detail = json_build_object('field', 'notes', 'state', v_trip.status)::text, hint = 'errors.invalid_state';
    end if;
    v_notes := nullif(private.clean_text(p_patch ->> 'notes', true), '');
    if char_length(v_notes) > 300 then
      perform private.invalid_input('notes', 'max_length');
    end if;
    if v_notes is distinct from v_trip.notes then
      v_fields := v_fields || jsonb_build_object('notes', jsonb_build_array(v_trip.notes, v_notes));
    end if;
  end if;
  if v_fields = '{}' then
    perform private.invalid_input('patch', 'no_change');
  end if;

  -- §3.8 step 1: edit_seq, the change row, the audit row.
  v_seq := v_trip.edit_seq + 1;
  select string_agg(k, ',' order by k) into v_changed from jsonb_object_keys(v_fields) as k;
  update public.trips as t
  set seats_total = case when v_fields ? 'seats_total' then v_seats::smallint else t.seats_total end,
    notes = case when v_fields ? 'notes' then v_notes else t.notes end,
    edit_seq = v_seq, updated_at = p_now
  where t.id = p_trip_id
  returning * into v_trip;
  -- The wall clock, not p_now: a seat confirmed while this edit waited for the trip's lock is older than the change,
  -- so its passenger reads it (get_last_trip_change; review round 2).
  insert into public.trip_changes (trip_id, edit_seq, changed_by, actor, fields, created_at)
  values (p_trip_id, v_seq, p_driver, 'member', v_fields, clock_timestamp());
  perform private.audit(p_driver, 'trip.edit', 'trip', p_trip_id::text,
    jsonb_build_object('edit_seq', v_seq, 'changed', v_changed));

  -- §3.8 steps 2 and 3, in 03 §1.8's order: the pending requests (5), then the live seats (6). Each member is told
  -- once: the fields' names, never their values.
  v_ctx := jsonb_build_object('trip_id', p_trip_id, 'campus_id', v_trip.campus_id, 'direction', v_trip.direction,
    'edit_seq', v_seq, 'changed', v_changed);
  for v_uid in
    select r.passenger_id from public.ride_requests as r
    where r.trip_id = p_trip_id and r.status = 'pending' and r.expires_at > p_now and r.passenger_id is not null
    order by r.id for update
  loop
    v_told := v_told || v_uid;
  end loop;
  for v_uid in
    update public.bookings as b set free_cancel_until = v_trip.departure_at, updated_at = p_now
    where b.trip_id = p_trip_id and b.status in ('confirmed', 'boarded') -- X6-DB adds awaiting_funds
    returning b.passenger_id
  loop
    if v_uid is not null and not v_uid = any (v_told) then
      v_told := v_told || v_uid;
    end if;
  end loop;
  foreach v_uid in array v_told loop
    perform private.emit('trip.edited', v_uid, v_ctx,
      'trip.edited:' || coalesce(p_operation, p_trip_id::text || ':' || v_seq::text) || ':' || v_uid::text);
  end loop;

  perform private.broadcast('trip:' || p_trip_id::text, 'trip.updated',
    jsonb_build_object('trip_id', p_trip_id, 'edit_seq', v_seq, 'route_version', v_trip.route_version));
  return jsonb_build_object('trip_id', p_trip_id, 'edit_seq', v_seq, 'notified', cardinality(v_told));
end;
$$;
revoke all on function private.update_trip_core(uuid, uuid, jsonb, uuid, boolean, text, timestamptz)
  from public, anon, authenticated, service_role;

-- 03 §4.2 update_trip: the trip's driver, one occurrence (series_future comes with B29). The edit_seq the app showed
-- must still be the trip's (version_conflict, 05 S-STALE).
create function public.update_trip(p_trip_id uuid, p_expected_edit_seq integer, p_patch jsonb,
  p_scope text default 'occurrence', p_route_quote_id uuid default null, p_ack_late_risk boolean default false,
  p_client_request_id uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_now constant timestamptz := now();
  v_response jsonb;
  v_trip public.trips;
  v jsonb;
begin
  perform private.assert_driver(v_uid);
  v_response := private.idem_begin(v_uid, 'update_trip', p_client_request_id, jsonb_build_object(
    'trip_id', p_trip_id, 'expected_edit_seq', p_expected_edit_seq, 'patch', p_patch, 'scope', p_scope,
    'route_quote_id', p_route_quote_id, 'ack_late_risk', coalesce(p_ack_late_risk, false)));
  if v_response is not null then
    return v_response;
  end if;
  if p_scope is distinct from 'occurrence' then
    perform private.invalid_input('scope', case when p_scope = 'series_future' then 'not_available' else 'allowed' end);
  end if;

  select * into v_trip from public.trips as t where t.id = p_trip_id;
  if not found or v_trip.driver_id is distinct from v_uid then
    perform private.not_found('trip_id');
  end if;
  -- 03 §1.8: the trip (level 3); the core re-reads it under the lock.
  select * into v_trip from public.trips as t where t.id = p_trip_id for update;
  if v_trip.edit_seq is distinct from p_expected_edit_seq then
    raise exception using errcode = 'PT409', message = 'version_conflict',
      detail = json_build_object('edit_seq', v_trip.edit_seq)::text, hint = 'errors.version_conflict';
  end if;
  perform private.rl_hit('update_trip', v_uid::text,
    (private.setting('limits.trip_edits_per_day') #>> '{}')::integer, interval '1 day');

  v := private.update_trip_core(p_trip_id, v_uid, p_patch, p_route_quote_id, coalesce(p_ack_late_risk, false), null,
    v_now);
  return private.idem_finish(v_uid, p_client_request_id, jsonb_build_object('trip_ids', jsonb_build_array(p_trip_id),
    'edit_seq', v -> 'edit_seq', 'notified', v -> 'notified'));
end;
$$;
revoke all on function public.update_trip(uuid, integer, jsonb, text, uuid, boolean, uuid) from public, anon, service_role;
grant execute on function public.update_trip(uuid, integer, jsonb, text, uuid, boolean, uuid) to authenticated;
comment on function public.update_trip(uuid, integer, jsonb, text, uuid, boolean, uuid) is
  'B36, 03 §4.2: the driver edits one occurrence (the seats and the note until part 3b).';

-- 05 M32: the trip's last change, to the booking's passenger or the trip's driver (not across a block, DM-7), with
-- each field's old and new value and whether the passenger has kept their seat since; null when the trip has none.
-- A passenger sees it only while the seat is live and only for a change made after the seat was confirmed.
create function public.get_last_trip_change(p_booking_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.bookings;
begin
  perform private.assert_not_deleted(v_uid);
  select * into v from public.bookings as b where b.id = p_booking_id;
  if not found or (v.passenger_id is distinct from v_uid and v.driver_id is distinct from v_uid)
    or private.is_blocked_between(v_uid, case when v.passenger_id = v_uid then v.driver_id else v.passenger_id end) then
    perform private.not_found('booking_id');
  end if;
  return (
    select jsonb_build_object('change_id', c.id, 'edit_seq', c.edit_seq, 'created_at', c.created_at,
      'acknowledged', v.edit_seq_seen >= c.edit_seq,
      'fields', (select jsonb_agg(jsonb_build_object('name', f.key, 'old', f.value -> 0, 'new', f.value -> 1)
        order by f.key) from jsonb_each(c.fields) as f))
    from public.trip_changes as c where c.trip_id = v.trip_id
      and (v.driver_id = v_uid or (v.status in ('confirmed', 'boarded') and c.created_at > v.confirmed_at))
    order by c.edit_seq desc limit 1);
end;
$$;
revoke all on function public.get_last_trip_change(uuid) from public, anon, service_role;
grant execute on function public.get_last_trip_change(uuid) to authenticated;
comment on function public.get_last_trip_change(uuid) is
  'B36, 05 M32: the trip''s last change, to the booking''s passenger or the trip''s driver; null when none.';

-- 05 M32 "Keep my seat" (02 §6.4.5 edit_seq_seen): the passenger has seen the trip up to p_edit_seq. An older
-- edit_seq keeps the newer one.
create function public.acknowledge_trip_change(p_booking_id uuid, p_edit_seq integer) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.bookings;
  v_trip public.trips;
begin
  perform private.assert_not_deleted(v_uid);
  select * into v from public.bookings as b where b.id = p_booking_id;
  if not found or v.passenger_id is distinct from v_uid or private.is_blocked_between(v_uid, v.driver_id) then
    perform private.not_found('booking_id');
  end if;
  -- 03 §1.8: the trip (level 3, shared: its edit_seq), then the booking (level 6).
  select * into v_trip from public.trips as t where t.id = v.trip_id for share;
  select * into v from public.bookings as b where b.id = p_booking_id for update;
  if v.status <> 'confirmed' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['confirmed'])::text, hint = 'errors.invalid_state';
  end if;
  if p_edit_seq is null or p_edit_seq < 1 or p_edit_seq > v_trip.edit_seq then
    perform private.invalid_input('edit_seq', 'current');
  end if;
  update public.bookings as b set edit_seq_seen = greatest(b.edit_seq_seen, p_edit_seq), updated_at = now()
  where b.id = p_booking_id
  returning * into v;
  return jsonb_build_object('booking_id', v.id, 'edit_seq_seen', v.edit_seq_seen);
end;
$$;
revoke all on function public.acknowledge_trip_change(uuid, integer) from public, anon, service_role;
grant execute on function public.acknowledge_trip_change(uuid, integer) to authenticated;
comment on function public.acknowledge_trip_change(uuid, integer) is
  'B36, 05 M32: the passenger keeps their seat, having seen the trip up to an edit_seq.';
