-- B36 part 3b, the edits that need a quote (design 03 §3.7, §3.8 steps 3 to 5, §4.2 update_trip; 02 §6.3.5,
-- §6.4.2; 04 §3.3; 05 M30): the departure, the latest arrival and the driver's pin of a scheduled trip, each with
-- an edit quote the trip-quote function stored (mode edit, the trip's route version, the caller's, unexpired). The
-- same value rules as publish_trip (the lead is trip.min_lead), the driver's own overlap, the promise (a quote
-- that breaks it needs the ack), every pickup promised again at its new time, the pending requests' expiry
-- recomputed and a moved pin recorded as a distance, never a point. The quote rows are written here as the owner,
-- as svc.store_route_quote will write them (L11). Fictitious people and public corners only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(37);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- As 38-trip-edits: setup as the owner, p_sql as the persona, the probe as the owner; always rolled back.
create function pg_temp.call(p_code text, p_sql text, p_probe text default 'select null::jsonb',
  p_setup text default null) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_probe jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    if p_setup is not null then
      execute p_setup;
    end if;
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
    perform pg_catalog.set_config('role', 'postgres', true);
    perform pg_catalog.set_config('request.jwt.claims', '', true);
    execute p_probe into v_probe;
    v := jsonb_build_object('ok', v, 'probe', v_probe);
    raise exception using errcode = 'P0099', message = 'rollback', detail = v::text;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := v_detail::jsonb;
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
      v := jsonb_build_object('state', v_state, 'message', v_message,
        'detail', case when v_detail ~ '^\s*\{' then v_detail::jsonb else to_jsonb(nullif(v_detail, '')) end);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- T1's departure moved by p_shift, as an ISO text for a patch.
create function pg_temp.dep(p_shift interval) returns text
language sql stable as $$
  select to_jsonb(t.departure_at + p_shift) #>> '{}' from public.trips as t
  where t.id = 'a2800000-0000-4000-8000-000000000001'
$$;

-- The SQL that stores Q (an edit quote) for T1 with its departure moved by p_shift: T1's live stops in order, the
-- origin at p_pin, every ETA moved by p_shift and the campus's by p_late more, B1's pickup shifted by p_shift
-- (later only), 10 minutes valid (already expired with p_expired). p_by, p_version and p_drop_stop make it wrong.
create function pg_temp.quote(p_shift interval default interval '0', p_pin text default 'POINT(35.6267 33.9817)',
  p_late interval default interval '0', p_by text default 'U-DRV', p_version integer default null,
  p_expired boolean default false, p_drop_stop boolean default false) returns text
language sql stable as $$
  select format($q$
    insert into private.route_quotes (id, trip_id, route_version, mode, requested_by, inputs_hash, stops, route_line,
      distance_m, duration_s, detour_m, detour_s, campus_eta_at, provider, base_distance_m, base_duration_s, shifts,
      created_at, expires_at)
    select 'a3900000-0000-4000-8000-000000000001', t.id, coalesce(%L::integer, t.route_version), 'edit', %L,
      repeat('e', 64),
      (select jsonb_agg(jsonb_build_object('seq', s.seq, 'kind', s.kind, 'stop_id', s.id,
          'point', case when s.kind = 'origin' then jsonb_build_array(round(st_x(%L::geometry)::numeric, 5),
              round(st_y(%L::geometry)::numeric, 5))
            else jsonb_build_array(st_x(s.point::geometry), st_y(s.point::geometry)) end,
          'label', s.label,
          'eta_at', s.planned_eta_at + %L::interval + case when s.kind = 'destination' then %L::interval else '0' end,
          'leg_distance_m', s.leg_distance_m, 'leg_duration_s', s.leg_duration_s) order by s.seq)
        from public.trip_stops as s where s.trip_id = t.id and s.status <> 'removed'
          and not (%L and s.kind = 'pickup')),
      t.route_line, 20900, 1440, 0, 0, t.planned_arrival_at + %L::interval + %L::interval, 'osrm', 20300, 1320,
      case when %L::interval > interval '0' then (select jsonb_agg(jsonb_build_object('stop_id', s.id,
          'shift_s', extract(epoch from %L::interval)::integer)) from public.trip_stops as s
        where s.trip_id = t.id and s.kind = 'pickup' and s.status <> 'removed') else '[]' end,
      now() - case when %L then interval '20 minutes' else interval '0' end,
      now() + case when %L then interval '-10 minutes' else interval '10 minutes' end
    from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001'$q$,
    p_version, pg_temp.uid(p_by), 'SRID=4326;' || p_pin, 'SRID=4326;' || p_pin, p_shift, p_late, p_drop_stop,
    p_shift, p_late, p_shift, p_shift, p_expired, p_expired)
$$;

-- update_trip on T1 at edit_seq 1 with the patch and Q; the outcome as "code rule-or-field".
create function pg_temp.upd(p_patch text, p_setup text default null, p_ack boolean default false,
  p_quote text default 'a3900000-0000-4000-8000-000000000001', p_code text default 'U-DRV') returns text
language sql as $$
  select case when r ? 'ok' then 'ok'
    else concat_ws(' ', r ->> 'message', coalesce(r -> 'detail' ->> 'rule', r -> 'detail' ->> 'field')) end
  from pg_temp.call(p_code, format(
    'select public.update_trip(%L, 1, %L, %L, %L, %L)', 'a2800000-0000-4000-8000-000000000001', p_patch, 'occurrence',
    p_quote, p_ack), 'select null::jsonb', p_setup) as r
$$;

-- 1. The quote: needed, the caller's, current, matching, unexpired.
select is(pg_temp.upd(format('{"departure_at": "%s"}', pg_temp.dep('-10 minutes')), null, false, null),
  'invalid_input required', 'a new departure needs its quote');
select is(pg_temp.upd('{"notes": "x"}', pg_temp.quote()), 'invalid_input unexpected',
  'a quote with no quoted field is refused');
select is(pg_temp.upd(format('{"departure_at": "%s"}', pg_temp.dep('-10 minutes'))), 'invalid_input quote_unknown',
  'an unknown quote');
select is(pg_temp.upd(format('{"departure_at": "%s"}', pg_temp.dep('-10 minutes')),
    pg_temp.quote('-10 minutes', p_by => 'U-ACC')), 'invalid_input quote_unknown', 'another member''s quote');
select is(pg_temp.upd(format('{"departure_at": "%s"}', pg_temp.dep('-10 minutes')),
    pg_temp.quote('-10 minutes', p_version => 1)), 'route_changed p_route_quote_id',
  'a quote made before the route last changed');
select is(pg_temp.upd(format('{"departure_at": "%s"}', pg_temp.dep('-10 minutes')),
    pg_temp.quote('-10 minutes', p_expired => true)), 'quote_expired p_route_quote_id', 'an expired quote');
select is(pg_temp.upd(format('{"departure_at": "%s"}', pg_temp.dep('-10 minutes')),
    pg_temp.quote('-5 minutes')), 'invalid_input quote_mismatch', 'a quote for another departure');
select is(pg_temp.upd(format('{"departure_at": "%s"}', pg_temp.dep('-10 minutes')),
    pg_temp.quote('-10 minutes', p_drop_stop => true)), 'invalid_input quote_mismatch',
  'a quote that leaves out a passenger''s pickup');
select is(pg_temp.upd('{"pin": {"lat": 33.9850, "lng": 35.6300, "label": "Kaslik"}}', pg_temp.quote()),
  'invalid_input quote_mismatch', 'a quote from another start than the new pin');

-- 2. The values, as publish_trip's (03 §4.2: the lead is trip.min_lead).
select is(pg_temp.upd(format('{"departure_at": "%s"}', to_jsonb(now() + interval '5 minutes') #>> '{}'),
    pg_temp.quote((now() + interval '5 minutes') - (select departure_at from public.trips
      where id = 'a2800000-0000-4000-8000-000000000001'))), 'horizon_exceeded min_lead', 'under trip.min_lead');
select is(pg_temp.upd(format('{"departure_at": "%s"}', pg_temp.dep('8 days'))), 'horizon_exceeded horizon',
  'past the publishing horizon');
select is(pg_temp.upd(format('{"departure_at": "%s"}', pg_temp.dep('-3 hours -30 minutes')),
    pg_temp.quote('-3 hours -30 minutes')), 'invalid_input local_time_window', 'before 05:00 Beirut time');
select is(pg_temp.upd('{"departure_at": "soon"}'), 'invalid_input timestamp', 'a departure that is not a time');
select is(pg_temp.upd(format('{"latest_arrival_at": "%s"}', pg_temp.dep('10 minutes')), pg_temp.quote()),
  'promise_impossible latest_arrival_at', 'a promise sooner than the drive');
select is(pg_temp.upd(format('{"latest_arrival_at": "%s"}', pg_temp.dep('3 hours 1 minute')), pg_temp.quote()),
  'invalid_input max_promise_span', 'a promise over 3 h after the departure');
select is(pg_temp.upd('{"pin": {"lat": 40.0, "lng": 35.6, "label": "Kaslik"}}', pg_temp.quote(p_pin => 'POINT(35.6 40.0)')),
  'pin_out_of_area outside_lebanon', 'a pin outside Lebanon');
select is(pg_temp.upd('{"pin": {"lat": "x", "lng": 35.6, "label": "Kaslik"}}'), 'invalid_input lat_lng',
  'a pin that is not two numbers');
select is(pg_temp.upd(format('{"departure_at": "%s"}', pg_temp.dep('-10 minutes')), pg_temp.quote('-10 minutes')
    || $s$; update public.trips set status = 'boarding' where id = 'a2800000-0000-4000-8000-000000000001'$s$),
  'invalid_state departure_at', 'the departure only moves while scheduled');
select is(pg_temp.upd(format('{"departure_at": "%s", "latest_arrival_at": "%s"}', pg_temp.dep('1 day 15 minutes'),
    pg_temp.dep('1 day 40 minutes')), pg_temp.quote('1 day 15 minutes')), 'booking_conflict departure_at',
  'onto the driver''s own other trip (T2)');

-- 3. The promise (03 §3.8 step 5).
select is(pg_temp.upd(format('{"latest_arrival_at": "%s"}', pg_temp.dep('26 minutes')),
    pg_temp.quote(p_late => '10 minutes')), 'late_risk_not_acknowledged',
  'a route that misses the promise needs the ack');
select is(pg_temp.upd(format('{"latest_arrival_at": "%s"}', pg_temp.dep('26 minutes')),
    pg_temp.quote(p_late => '10 minutes'), true), 'ok', 'and passes with it');

-- 4. A departure 10 minutes later on T1 (B1 live, RQ1 pending), the promise too: Q moves every stop 10 minutes.
create temp table moved as
select pg_temp.call('U-DRV', format($s$select public.update_trip('a2800000-0000-4000-8000-000000000001', 1,
    '{"departure_at": "%s", "latest_arrival_at": "%s"}', 'occurrence', 'a3900000-0000-4000-8000-000000000001')$s$,
    pg_temp.dep('10 minutes'), pg_temp.dep('35 minutes')),
  $p$select jsonb_build_object(
    'trip', (select jsonb_build_object('dep_moved', t.departure_at - o.departure_at, 'route_version', t.route_version,
        'edit_seq', t.edit_seq, 'planned', t.planned_arrival_at - o.planned_arrival_at,
        'window', t.window_end_at = t.latest_arrival_at + interval '30 minutes',
        'date', t.occurrence_date = (t.departure_at at time zone 'Asia/Beirut')::date)
      from public.trips as t, pg_temp.t1 as o where t.id = o.id),
    'stops', (select jsonb_agg(jsonb_build_object('kind', s.kind, 'moved', s.planned_eta_at - o.planned_eta_at,
        'promise_is_eta', s.promised_at = s.planned_eta_at) order by s.seq)
      from public.trip_stops as s join pg_temp.s1 as o on o.id = s.id),
    'change', (select jsonb_build_object('fields', c.fields - 'departure_at', 'keys', jsonb_path_query_array(c.fields, '$.keyvalue().key'),
        'moved', (c.fields -> 'departure_at' ->> 1)::timestamptz - (c.fields -> 'departure_at' ->> 0)::timestamptz,
        'shifted', c.shifted_stops)
      from public.trip_changes as c where c.trip_id = 'a2800000-0000-4000-8000-000000000001'),
    'free', (select b.free_cancel_until = t.departure_at from public.bookings as b join public.trips as t on t.id = b.trip_id
      where b.id = 'a3300000-0000-4000-8000-000000000001'),
    'expiry', (select r.expires_at = least(t.departure_at - interval '15 minutes', r.created_at + interval '12 hours')
      from public.ride_requests as r join public.trips as t on t.id = r.trip_id
      where r.id = 'a3100000-0000-4000-8000-000000000001'),
    'told', (select count(*) from public.notifications as n where n.type = 'trip.edited'))$p$,
  $s$create temp table t1 as select * from public.trips where id = 'a2800000-0000-4000-8000-000000000001';
     create temp table s1 as select * from public.trip_stops where trip_id = 'a2800000-0000-4000-8000-000000000001'
       and status <> 'removed';$s$ || pg_temp.quote('10 minutes')) as r;
select is((select r -> 'ok' -> 'edit_seq' from moved), '2'::jsonb, 'the edit is accepted');
select is((select r -> 'probe' -> 'trip' from moved),
  '{"dep_moved": "00:10:00", "route_version": 3, "edit_seq": 2, "planned": "00:10:00", "window": true, "date": true}'::jsonb,
  'the trip takes the departure, the quote''s arrival and window, the next route version and its local date');
select is((select r -> 'probe' -> 'stops' from moved),
  '[{"kind": "origin", "moved": "00:10:00", "promise_is_eta": null},
    {"kind": "pickup", "moved": "00:10:00", "promise_is_eta": true},
    {"kind": "destination", "moved": "00:10:00", "promise_is_eta": null}]'::jsonb,
  'every stop takes its new time, and the pickup is promised again at it (03 §3.8 step 4)');
select is((select r -> 'probe' -> 'change' -> 'moved' from moved), '"00:10:00"'::jsonb,
  'the change records the departure''s old and new time');
select is((select r -> 'probe' -> 'change' -> 'shifted' from moved),
  '[{"booking_id": "a3300000-0000-4000-8000-000000000001", "shift_s": 600}]'::jsonb,
  'and the pickups moved past the notice threshold, by booking (DL-3)');
select is((select r -> 'probe' -> 'change' -> 'keys' from moved), '["departure_at", "latest_arrival_at"]'::jsonb,
  'and nothing else');
select is((select r -> 'probe' -> 'free' from moved), 'true'::jsonb, 'the live seat cancels free until the new departure');
select is((select r -> 'probe' -> 'expiry' from moved), 'true'::jsonb, 'the pending request''s expiry follows (DL-11)');
select is((select r -> 'probe' -> 'told' from moved), '3'::jsonb, 'the passenger, the requester and the invitee (IV1) are told');

-- 5. The pin, 300 m away with a new label; the latest arrival 10 minutes later.
create temp table pinned as
select pg_temp.call('U-DRV', $s$select public.update_trip('a2800000-0000-4000-8000-000000000001', 1,
    '{"pin": {"lat": 33.98440, "lng": 35.62670, "label": "Kaslik, by the church"}}', 'occurrence',
    'a3900000-0000-4000-8000-000000000001')$s$,
  $p$select jsonb_build_object(
    'trip', (select jsonb_build_object('label', t.home_label,
        'pin', round(st_y(t.home_pin::geometry)::numeric, 5) || ' ' || round(st_x(t.home_pin::geometry)::numeric, 5))
      from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001'),
    'origin', (select jsonb_build_object('label', s.label, 'at_pin', st_distance(s.point, t.home_pin) < 1)
      from public.trip_stops as s join public.trips as t on t.id = s.trip_id
      where s.trip_id = 'a2800000-0000-4000-8000-000000000001' and s.kind = 'origin'),
    'fields', (select c.fields from public.trip_changes as c
      where c.trip_id = 'a2800000-0000-4000-8000-000000000001'))$p$,
  pg_temp.quote(p_pin => 'POINT(35.6267 33.9844)')) as r;
select is((select r -> 'probe' -> 'trip' from pinned), '{"label": "Kaslik, by the church", "pin": "33.98440 35.62670"}'::jsonb,
  'the trip takes the new pin, rounded, and its label');
select is((select r -> 'probe' -> 'origin' from pinned), '{"label": "Kaslik, by the church", "at_pin": true}'::jsonb,
  'so does the start stop');
select is((select r -> 'probe' -> 'fields' from pinned),
  '{"home_label": ["Kaslik", "Kaslik, by the church"], "home_pin_moved_m": 300}'::jsonb,
  'the change records the move as a distance in metres, never a point (02 §6.3.5)');
select is(pg_temp.call('U-ACC', $s$select public.get_last_trip_change('a3300000-0000-4000-8000-000000000001')$s$,
    'select null::jsonb', $s$update public.trips set edit_seq = 2 where id = 'a2800000-0000-4000-8000-000000000001';
      insert into public.trip_changes (trip_id, edit_seq, changed_by, actor, fields)
      select t.id, 2, t.driver_id, 'member', '{"home_pin_moved_m": 300}' from public.trips as t
      where t.id = 'a2800000-0000-4000-8000-000000000001'$s$) -> 'ok' -> 'fields',
  '[{"name": "home_pin_moved_m", "old": null, "new": 300}]'::jsonb, 'a passenger reads the move as a distance');
select is((select (pg_temp.call('U-ACC', $s$select public.get_last_trip_change('a3300000-0000-4000-8000-000000000001')$s$,
    'select null::jsonb', $s$update public.trips set edit_seq = 2 where id = 'a2800000-0000-4000-8000-000000000001';
      insert into public.trip_changes (trip_id, edit_seq, changed_by, actor, fields)
      select t.id, 2, t.driver_id, 'member', '{"seats_total": [3, 4]}' from public.trips as t
      where t.id = 'a2800000-0000-4000-8000-000000000001'$s$) -> 'ok' ->> 'new_pickup_eta_at')::timestamptz
    = s.planned_eta_at from public.trip_stops as s where s.booking_id = 'a3300000-0000-4000-8000-000000000001'),
  true, 'with their pickup''s time now (05 M32)');
select is(pg_temp.upd(format('{"latest_arrival_at": "%s"}', pg_temp.dep('35 minutes')), pg_temp.quote()), 'ok',
  'a later promise needs a quote and passes');

-- Review round 1: the lead and the departure's window bind a new departure only; a pin moved 10 minutes before the
-- departure, at any hour, passes.
select is(pg_temp.upd('{"pin": {"lat": 33.98440, "lng": 35.62670, "label": "Kaslik"}}',
    $s$update public.trips set departure_at = now() + interval '10 minutes',
        occurrence_date = ((now() + interval '10 minutes') at time zone 'Asia/Beirut')::date,
        latest_arrival_at = now() + interval '45 minutes', planned_arrival_at = now() + interval '32 minutes',
        window_end_at = now() + interval '75 minutes'
      where id = 'a2800000-0000-4000-8000-000000000001';
      update public.trip_stops as s set planned_eta_at = now() + interval '10 minutes' + make_interval(mins => 11 * s.seq)
      where s.trip_id = 'a2800000-0000-4000-8000-000000000001';$s$ || pg_temp.quote(p_pin => 'POINT(35.6267 33.9844)')),
  'ok', 'a pin alone is not held to the departure''s lead');

select * from finish();
rollback;
