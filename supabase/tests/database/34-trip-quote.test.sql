-- B15 part 3c, the database side of the trip-quote Edge Function's publish mode (03 §4.3, 04 §3.3): the settings
-- rows it reads, public.begin_trip_quote (the member's own call, made by the function with the member's token:
-- the caller, the campus, the direction, the pin and the 30-a-minute limit) and svc.quote_context (the function's
-- read with the service key: the campus end, the settings, the all-campus holidays around the departure and the
-- label of the driver's end). Who may execute what is the generated matrix (supabase/tests/rpc/). Fictitious rows
-- only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(47);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$ select p.user_id from tests.personas as p where p.code = p_code $$;
create function pg_temp.cid(p_code text) returns uuid
language sql stable as $$ select c.id from public.campuses as c where c.code = p_code $$;
create function pg_temp.set(p_key text, p_value jsonb) returns void
language sql as $$ update public.app_settings set value = p_value where key = p_key $$;

-- A call as a persona: {ok: answer} or {message, detail, hint}; rolled back unless p_keep.
create function pg_temp.call(p_code text, p_sql text, p_keep boolean default false) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
  v_hint text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
    v := jsonb_build_object('ok', v);
    if not p_keep then
      raise exception using errcode = 'P0099', message = 'rollback', detail = v::text;
    end if;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := v_detail::jsonb;
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail,
        v_hint = pg_exception_hint;
      v := jsonb_build_object('state', v_state, 'message', v_message,
        'detail', case when v_detail ~ '^\s*\{' then v_detail::jsonb else to_jsonb(nullif(v_detail, '')) end,
        'hint', nullif(v_hint, ''));
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;
create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok'
    else concat_ws(' ', p ->> 'message', p #>> '{detail,field}', p #>> '{detail,rule}') end
$$;
-- begin_trip_quote's call text; the default pin is about 7 km north of CST.
create function pg_temp.b(p_campus uuid, p_mode text default 'publish', p_direction text default 'to_campus',
  p_lat float8 default 33.92353, p_lng float8 default 35.59512) returns text
language sql stable as $$
  select format('select public.begin_trip_quote(%L::text, %L::uuid, %L::text, %L::double precision, '
    || '%L::double precision)', p_mode, p_campus, p_direction, p_lat, p_lng)
$$;
-- svc.quote_context as the service.
create function pg_temp.ctx(p_campus uuid, p_lat float8 default 33.92353, p_lng float8 default 35.59512,
  p_at timestamptz default '2026-12-17 07:20+02') returns jsonb
language sql as $$
  select pg_temp.call('svc', format('select svc.quote_context(%L::uuid, %L::double precision, '
    || '%L::double precision, %L::timestamptz)', p_campus, p_lat, p_lng, p_at))
$$;

-- 1. The settings (04 §9, 03 §4.3), staff only.
select is(
  (select jsonb_object_agg(s.key, s.value) from public.app_settings as s
   where s.key in ('route.max_snap_m', 'route.min_distance_m', 'route.simplify_tolerance_m',
     'route.osrm_dataset_version', 'limits.quotes_per_min')),
  '{"route.max_snap_m": 500, "route.min_distance_m": 1000, "route.simplify_tolerance_m": 10,
    "route.osrm_dataset_version": "unset", "limits.quotes_per_min": 30}'::jsonb,
  'the five settings hold 04 §9''s and 03 §4.3''s defaults');
select is(
  (select count(*)::int from public.app_settings as s
   where s.key in ('route.max_snap_m', 'route.min_distance_m', 'route.simplify_tolerance_m',
     'route.osrm_dataset_version', 'limits.quotes_per_min') and s.visibility = 'staff'),
  5, 'all five are staff settings');

-- 2. begin_trip_quote: the function.
select function_returns('public', 'begin_trip_quote', array['text', 'uuid', 'text', 'double precision',
  'double precision'], 'jsonb', 'begin_trip_quote returns jsonb');
select is_definer('public', 'begin_trip_quote', array['text', 'uuid', 'text', 'double precision', 'double precision'],
  'begin_trip_quote is SECURITY DEFINER');
select volatility_is('public', 'begin_trip_quote', array['text', 'uuid', 'text', 'double precision',
  'double precision'], 'volatile', 'begin_trip_quote is VOLATILE (it counts the limit)');
select is(
  (select p.proconfig from pg_proc as p where p.oid = 'public.begin_trip_quote(text, uuid, text, double precision, double precision)'::regprocedure),
  array['search_path=""'], 'begin_trip_quote pins an empty search_path');

-- 3. The answer: the caller's own id, nothing else.
select is(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CST'))),
  jsonb_build_object('ok', jsonb_build_object('requested_by', pg_temp.uid('U-DRV'))),
  'an active member gets its own id as requested_by');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.b(pg_temp.cid('CST'), p_direction => 'from_campus'))), 'ok',
  'from a campus too; a member who never attested a licence may quote (publish_trip checks it)');

-- 4. The checks, in order, the first failure wins.
select is(pg_temp.out(pg_temp.call('U-NEW', pg_temp.b(pg_temp.cid('CST')))), 'account_inactive',
  'a member before onboarding is account_inactive');
select is(pg_temp.out(pg_temp.call('U-NEW', pg_temp.b(null, p_mode => 'insert'))), 'account_inactive',
  'the caller is checked first');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CST'), p_mode => 'insert'))),
  'invalid_input mode one_of', 'a mode other than publish is refused (the others come with their steps)');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CST'), p_mode => null))),
  'invalid_input mode one_of', 'so is a null mode');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(null))), 'not_found campus_id', 'a null campus is not_found');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b('00000000-0000-4000-8000-000000000000'))),
  'not_found campus_id', 'a missing campus is not_found');
update public.campuses set active = false where code = 'CSM';
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CSM')))), 'not_found campus_id',
  'a closed campus is not_found (DL-18)');
update public.campuses set active = true where code = 'CSM';
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CST'), p_direction => 'campus'))),
  'invalid_input direction one_of', 'a direction other than to_campus or from_campus');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CST'), p_lat => null))), 'invalid_input pin lat_lng',
  'a missing latitude');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CST'), p_lng => 181))), 'invalid_input pin lat_lng',
  'a longitude out of range');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CST'), p_lat => 'NaN'::float8))),
  'invalid_input pin lat_lng', 'a NaN latitude');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CST'), p_lat => 48.85, p_lng => 2.35))),
  'pin_out_of_area pin outside_lebanon', 'a pin outside Lebanon (E11)');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CLN'), p_lat => 34.700004, p_lng => 35.6))), 'ok',
  'the pin is rounded to 5 decimals before E11 (34.700004 is 34.70000, on Lebanon''s edge)');
select is(pg_temp.out(pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CST'), p_lat => 33.8656, p_lng => 35.5637))),
  'pin_out_of_area pin too_close', 'a pin under 1 km from the campus (E11)');
select is((pg_temp.call('U-DRV', pg_temp.b(pg_temp.cid('CST'), p_lat => 48.85, p_lng => 2.35))) ->> 'hint',
  'errors.pin_out_of_area', 'with its i18n key, and no coordinate in the detail');

-- 5. The limit: limits.quotes_per_min a minute per member (03 §4.3); a refused call is not counted.
create function pg_temp.hits() returns text
language sql stable as $$
  select coalesce(string_agg(c.action || '=' || c.hits, ' ' order by c.action), 'none')
  from private.rate_limit_counters as c where c.subject = pg_temp.uid('U-UNR')::text and c.action like 'trip_quote@%'
$$;
delete from private.rate_limit_counters where subject = pg_temp.uid('U-UNR')::text;
select pg_temp.set('limits.quotes_per_min', '2');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.b(pg_temp.cid('CST')), true)), 'ok', 'the first quote');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.b(pg_temp.cid('CST')), true)), 'ok', 'the second quote');
select is(pg_temp.hits(), 'trip_quote@60=2', 'two hits on the one-minute counter');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.b(pg_temp.cid('CST')), true)), 'rate_limited',
  'the third in the minute is rate_limited');
select is(pg_temp.hits(), 'trip_quote@60=2', 'and leaves the counter as it was');
select pg_temp.set('limits.quotes_per_min', '30');
select is(pg_temp.out(pg_temp.call('U-UNR', pg_temp.b(pg_temp.cid('CST'), p_direction => 'campus'), true)),
  'invalid_input direction one_of', 'an invalid quote');
select is(pg_temp.hits(), 'trip_quote@60=2', 'is not counted');

-- 6. svc.quote_context: the function.
select is_definer('svc', 'quote_context', array['uuid', 'double precision', 'double precision',
  'timestamp with time zone'], 'svc.quote_context is SECURITY DEFINER');
select is(
  (select p.proconfig from pg_proc as p
   where p.oid = 'svc.quote_context(uuid, double precision, double precision, timestamp with time zone)'::regprocedure),
  array['search_path=""'], 'svc.quote_context pins an empty search_path');

-- 7. The campus end and the settings.
select is((pg_temp.ctx(pg_temp.cid('CST'))) -> 'ok' -> 'campus',
  (select jsonb_build_object('point', jsonb_build_array(st_x(c.location::geometry), st_y(c.location::geometry)),
    'label', c.short_name) from public.campuses as c where c.code = 'CST'),
  'the campus end is the campus''s own point [lng, lat] and its short name');
select is((pg_temp.ctx(pg_temp.cid('CST'))) -> 'ok' -> 'settings',
  jsonb_build_object('tod_factors', (select s.value from public.app_settings as s where s.key = 'eta.tod_factors'),
    'slice_s', 900, 'dwell_s', 60, 'max_snap_m', 500, 'min_distance_m', 1000, 'simplify_tolerance_m', 10,
    'dataset_version', 'unset'),
  'the settings the quote reads, as stored');
select pg_temp.set('route.max_snap_m', '250');
select is((pg_temp.ctx(pg_temp.cid('CST'))) #> '{ok,settings,max_snap_m}', '250'::jsonb,
  'read on every call, never built in');
select pg_temp.set('route.max_snap_m', '500');

-- 8. The all-campus public and USJ holidays from the day before the Beirut departure day to two days after.
delete from public.holidays;
insert into public.holidays (local_date, kind, campus_id, name, confirmed) values
  ('2026-12-16', 'public', null, 'Fixture day before', true),
  ('2026-12-17', 'usj', null, 'Fixture day', false),
  ('2026-12-18', 'closure', pg_temp.cid('CST'), 'Fixture closure', true),
  ('2026-12-19', 'public', null, 'Fixture two days after', true),
  ('2026-12-20', 'public', null, 'Fixture three days after', true),
  ('2026-12-15', 'public', null, 'Fixture two days before', true),
  ('2026-12-18', 'public', pg_temp.cid('CSM'), 'Fixture one campus''s holiday', true);
select is((pg_temp.ctx(pg_temp.cid('CST'))) #> '{ok,holidays}', '["2026-12-16", "2026-12-17", "2026-12-19"]'::jsonb,
  'the window''s all-campus public and USJ days, an unconfirmed one included, never a closure or one campus''s day');
select is((pg_temp.ctx(pg_temp.cid('CST'), p_at => '2026-12-17 23:30+00')) #> '{ok,holidays}',
  '["2026-12-17", "2026-12-19", "2026-12-20"]'::jsonb,
  'the window follows the Beirut day (Fri 18 at 01:30: Thu 17 to Sun 20), not UTC''s (Wed 16 to Sat 19)');
delete from public.holidays;
select is((pg_temp.ctx(pg_temp.cid('CST'))) #> '{ok,holidays}', '[]'::jsonb, 'an empty list, never null');

-- 9. The label of the driver's end: the locality of the nearest active place within 5 km, else the district of
-- the nearest within 20 km, else Lebanon.
delete from public.places where campus_id is null;
select is((pg_temp.ctx(pg_temp.cid('CST'))) #>> '{ok,home_label}', 'Lebanon', 'no place near: Lebanon');
insert into public.places (name, kind, location, locality, district) values
  ('Fixture far place', 'landmark', st_setsrid(st_makepoint(35.6500, 34.0100), 4326)::geography, 'Fixture Far', 'Kesrouan');
select is((pg_temp.ctx(pg_temp.cid('CST'))) #>> '{ok,home_label}', 'Kesrouan',
  'a place 5 to 20 km away gives its district');
insert into public.places (name, kind, location, locality, district, active) values
  ('Fixture near closed', 'landmark', st_setsrid(st_makepoint(35.5952, 33.9236), 4326)::geography, 'Fixture Closed', 'Metn', false),
  ('Fixture near place', 'meeting_point', st_setsrid(st_makepoint(35.6000, 33.9300), 4326)::geography, 'Fixture Near', 'Metn', true);
select is((pg_temp.ctx(pg_temp.cid('CST'))) #>> '{ok,home_label}', 'Fixture Near',
  'an active place within 5 km gives its locality; an inactive one is skipped');
insert into public.places (name, kind, location, locality, district, campus_id) values
  ('Fixture gate', 'campus_gate', st_setsrid(st_makepoint(35.5951, 33.9235), 4326)::geography, 'Fixture Gate', 'Metn',
   pg_temp.cid('CST'));
select is((pg_temp.ctx(pg_temp.cid('CST'))) #>> '{ok,home_label}', 'Fixture Near',
  'a campus gate is never a driver end''s label, however near');
delete from public.places where name in ('Fixture near place', 'Fixture far place');
select is((pg_temp.ctx(pg_temp.cid('CST'))) #>> '{ok,home_label}', 'Lebanon',
  'nor its district (a gate alone near the pin gives Lebanon)');

-- 10. svc.quote_context's refusals.
select is(pg_temp.out(pg_temp.ctx('00000000-0000-4000-8000-000000000000')), 'not_found campus_id',
  'a missing campus is not_found');
select is(pg_temp.out(pg_temp.ctx(pg_temp.cid('CST'), p_lat => 91)), 'invalid_input pin lat_lng',
  'a pin out of range');
select is(pg_temp.out(pg_temp.ctx(pg_temp.cid('CST'), p_at => null)), 'invalid_input departure_at required',
  'a missing departure');
select is(pg_temp.out(pg_temp.ctx(pg_temp.cid('CST'), p_at => 'infinity')), 'invalid_input departure_at required',
  'an infinite departure');

select * from finish();
rollback;
