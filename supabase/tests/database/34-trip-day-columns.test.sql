-- B38 part 1a, the trip-day columns and the Verified helper (design 02 §4 arrival_source, §5.5, §6.3.3, §6.4.5;
-- 03 DL-19, T-VER-1's helper part, T-VER-4, T-VER-10): the state timestamps of a trip and a booking, where an
-- arrival came from, and private.mark_verified, which records the milestone once and never moves it. The
-- transitions that call it (BK-6, TR-8) come with B38's later parts; here the helper is called as they will call
-- it. Fictitious people only (the personas of 08 §7.1); everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(63);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;
create function pg_temp.vat(p_code text) returns timestamptz
language sql stable as $$
  select pr.verified_at from public.profiles as pr where pr.id = pg_temp.uid(p_code)
$$;

-- 1. The enum (02 §4): driver_tap, passenger_tap, cron; B38c adds geofence before passenger_tap.
select enum_has_labels('public', 'arrival_source', array['driver_tap', 'geofence', 'passenger_tap', 'cron'],
  'arrival_source: driver_tap, geofence (B38c), passenger_tap, cron');

-- 2. The trip's state timestamps and its arrival source (02 §6.3.3): nullable, no default.
select has_column('public', 'trips', c, 'trips.' || c) from unnest(array['boarding_at', 'started_at', 'arrived_at',
  'completed_at', 'arrival_source']) as c;
select col_type_is('public', 'trips', c, 'timestamp with time zone', 'trips.' || c || ' is timestamptz')
from unnest(array['boarding_at', 'started_at', 'arrived_at', 'completed_at']) as c;
select col_type_is('public', 'trips', 'arrival_source', 'arrival_source', 'trips.arrival_source is arrival_source');
select col_is_null('public', 'trips', c, 'trips.' || c || ' is nullable') from unnest(array['boarding_at',
  'started_at', 'arrived_at', 'completed_at', 'arrival_source']) as c;
select col_hasnt_default('public', 'trips', c, 'trips.' || c || ' has no default') from unnest(array['boarding_at',
  'started_at', 'arrived_at', 'completed_at', 'arrival_source']) as c;

-- 3. The booking's (02 §6.4.5): "I'm here", boarded, completed, the arrival source, Absent, "driver didn't come".
select has_column('public', 'bookings', c, 'bookings.' || c) from unnest(array['at_pickup_at', 'boarded_at',
  'completed_at', 'arrival_source', 'absent_marked_at', 'driver_no_show_reported_at']) as c;
select col_type_is('public', 'bookings', c, 'timestamp with time zone', 'bookings.' || c || ' is timestamptz')
from unnest(array['at_pickup_at', 'boarded_at', 'completed_at', 'absent_marked_at', 'driver_no_show_reported_at']) as c;
select col_type_is('public', 'bookings', 'arrival_source', 'arrival_source', 'bookings.arrival_source is arrival_source');
select is((select count(*)::int from information_schema.columns as c where c.table_schema = 'public'
    and c.table_name = 'bookings' and c.column_name in ('at_pickup_at', 'boarded_at', 'completed_at', 'arrival_source',
      'absent_marked_at', 'driver_no_show_reported_at') and c.is_nullable = 'YES' and c.column_default is null), 6,
  'the six booking columns are nullable with no default');

-- 4. Who reads them (02 §6.3.3 Grants: every trip column but the money ones and, for now, route_line; 02 §6.4.5:
-- every booking column). The row filters stay the tables' own policies.
select is((select count(*)::int from unnest(array['boarding_at', 'started_at', 'arrived_at', 'completed_at',
    'arrival_source']) as c where has_column_privilege('authenticated', 'public.trips', c, 'select')), 5,
  'authenticated may select the five trip columns (02 §6.3.3 Grants)');
select is((select count(*)::int from unnest(array['at_pickup_at', 'boarded_at', 'completed_at', 'arrival_source',
    'absent_marked_at', 'driver_no_show_reported_at']) as c
    where has_column_privilege('authenticated', 'public.bookings', c, 'select')), 6,
  'and the six booking columns (02 §6.4.5 Grants)');
select is(has_column_privilege('authenticated', 'public.trips', 'route_line', 'select'), false,
  'route_line stays ungranted (B33 part 2b, doc item 19 (f))');
select is((select count(*)::int from unnest(array['boarding_at', 'started_at', 'arrived_at', 'completed_at',
    'arrival_source']) as c where has_column_privilege('anon', 'public.trips', c, 'select'))
  + (select count(*)::int from unnest(array['at_pickup_at', 'boarded_at', 'completed_at', 'arrival_source',
    'absent_marked_at', 'driver_no_show_reported_at']) as c
    where has_column_privilege('anon', 'public.bookings', c, 'select')), 0,
  'anon reads none of the eleven (review round 1)');
select is(has_column_privilege('authenticated', 'public.profiles', 'verified_at', 'select'), false,
  'profiles.verified_at stays granted to no API role (02 §5.5, §6.1.1)');

-- 5. The helper (02 §5.5): internal, SECURITY DEFINER, SQL, VOLATILE, an empty search_path, owner only.
select has_function('private', 'mark_verified', array['uuid', 'timestamp with time zone'],
  'private.mark_verified(uuid, timestamptz)');
select function_owner_is('private', 'mark_verified', array['uuid', 'timestamp with time zone'], 'postgres',
  'it is owned by postgres (02 §5.1, review round 1)');
select is_definer('private', 'mark_verified', array['uuid', 'timestamp with time zone'], 'it is SECURITY DEFINER');
select function_lang_is('private', 'mark_verified', array['uuid', 'timestamp with time zone'], 'sql', 'it is SQL');
select volatility_is('private', 'mark_verified', array['uuid', 'timestamp with time zone'], 'volatile',
  'it is VOLATILE');
select function_returns('private', 'mark_verified', array['uuid', 'timestamp with time zone'], 'void',
  'it returns nothing');
select is((select p.proconfig from pg_catalog.pg_proc as p where p.oid = 'private.mark_verified(uuid, timestamptz)'::regprocedure),
  array['search_path=""'], 'its search_path is empty');
select is(has_function_privilege(r, 'private.mark_verified(uuid, timestamp with time zone)', 'execute'), false,
  r || ' may not execute it (T-VER-10: no wrapper, no API role)')
from unnest(array['anon', 'authenticated', 'service_role']) as r;
select is((select count(*)::int from pg_catalog.pg_proc as p join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname like 'rls%verified%'), 0, 'and no private.rls_* wrapper exists for it');

-- 6. T-VER-1's helper part and T-VER-4: the first completion records its instant; any later call, later or
-- earlier, changes nothing; an unknown account is a no-op. Called as the owner, as the transitions will.
select is((select count(*)::int from public.profiles as p where p.verified_at is not null), 0,
  'before any completion nobody has the mark');
select lives_ok(format($$select private.mark_verified(%L, '2026-11-02 07:55+02')$$, pg_temp.uid('U-ACC')),
  'U-ACC''s first completed ride records the mark');
select is(pg_temp.vat('U-ACC'), '2026-11-02 07:55+02'::timestamptz, 'at the instant of that completion');
select lives_ok(format($$select private.mark_verified(%L, '2026-11-09 07:55+02')$$, pg_temp.uid('U-ACC')),
  'a second completion calls it again');
select is(pg_temp.vat('U-ACC'), '2026-11-02 07:55+02'::timestamptz, 'and the mark keeps its first date (T-VER-4)');
select lives_ok(format($$select private.mark_verified(%L, '2026-10-01 07:55+02')$$, pg_temp.uid('U-ACC')),
  'an earlier instant');
select is(pg_temp.vat('U-ACC'), '2026-11-02 07:55+02'::timestamptz, 'does not move it back either');
select lives_ok($$select private.mark_verified('00000000-0000-4000-8000-0000000000ff', now())$$,
  'an unknown account is a no-op');
select is((select count(*)::int from public.profiles as p where p.verified_at is not null), 1,
  'and only U-ACC has the mark: nobody else was touched');
select lives_ok(format($$select private.mark_verified(%L, '2026-11-03 08:00+02')$$, pg_temp.uid('U-DRV')),
  'U-DRV''s first drive with a rider');
select is(pg_temp.vat('U-DRV'), '2026-11-03 08:00+02'::timestamptz, 'records the driver''s mark at that instant');

-- 7. What members read is the boolean only (T-VER-10): get_my_profile and get_trip give `verified`, never a date.
select is((select v ? 'verified' and not (v::text ~ 'verified_at')
  from (select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid('U-ACC'), 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true)) as s, lateral (select public.get_my_profile() as v) as x),
  true, 'U-ACC''s own profile carries `verified` and no date');
reset role;
select is((select (public.get_my_profile() ->> 'verified') from (select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.uid('U-ACC'), 'role', 'authenticated')::text, true),
  set_config('role', 'authenticated', true)) as s), 'true', 'and it is true once earned');
reset role;

select * from finish();
rollback;
