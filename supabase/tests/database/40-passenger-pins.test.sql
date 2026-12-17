-- B32 part 1a (design 02 §6.4.1, §4; 03 §3.3, §1.5, DL-11; 08 §6.3, V-3): the passenger_requests table, a
-- passenger's request pin for one campus, one direction and one needed time. Only its owner reads it; no client
-- writes it (its RPCs come with part 1b). Here: the table, its enums, keys, CHECKs, RLS and grants. The row reads per
-- persona are the generated supabase/tests/rls/public.passenger_requests.test.sql. Fictitious people and public
-- corners only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(29);
set local search_path = "$user", public, extensions;

-- An insert of one pin as the table owner, U-PIN's to CST in three days at 08:00, with one column's text replaced.
create function pg_temp.pin_sql(p_column text default null, p_value text default null) returns text
language sql stable as $$
  select format($s$insert into public.passenger_requests (passenger_id, campus_id, direction, pin, pin_label,
      time_kind, local_date, local_time, needed_at, expires_at, status, matched_booking_id, note)
    select p.user_id, c.id, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
    from tests.personas as p, public.campuses as c where p.code = 'U-PIN' and c.code = 'CST'$s$,
    case when p_column = 'direction' then p_value else $v$'to_campus'$v$ end,
    case when p_column = 'pin' then p_value else $v$'SRID=4326;POINT(35.5951 33.9235)'$v$ end,
    case when p_column = 'pin_label' then p_value else $v$'Jal el Dib roundabout'$v$ end,
    case when p_column = 'time_kind' then p_value else $v$'arrive_by'$v$ end,
    case when p_column = 'local_date' then p_value else $v$(now() at time zone 'Asia/Beirut')::date + 3$v$ end,
    case when p_column = 'local_time' then p_value else $v$time '08:00'$v$ end,
    case when p_column = 'needed_at' then p_value
      else $v$((now() at time zone 'Asia/Beirut')::date + 3 + time '08:00') at time zone 'Asia/Beirut'$v$ end,
    case when p_column = 'expires_at' then p_value
      else $v$((now() at time zone 'Asia/Beirut')::date + 3 + time '07:45') at time zone 'Asia/Beirut'$v$ end,
    case when p_column = 'status' then p_value else $v$'open'$v$ end,
    case when p_column = 'matched_booking_id' then p_value else 'null' end,
    case when p_column = 'note' then p_value else 'null' end)
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- The schema: the table, its enums and columns (02 §6.4.1, §4).
select has_table('public', 'passenger_requests', 'passenger_requests exists (02 §6.4.1)');
select enum_has_labels('public', 'passenger_request_status', array['open', 'matched', 'cancelled', 'expired'],
  'passenger_request_status has 03 §3.3''s four states');
select enum_has_labels('public', 'time_kind', array['arrive_by', 'depart_at'], 'time_kind has its two labels');
select columns_are('public', 'passenger_requests', array['id', 'passenger_id', 'campus_id', 'direction', 'pin',
  'pin_label', 'time_kind', 'local_date', 'local_time', 'needed_at', 'note', 'status', 'matched_booking_id',
  'expires_at', 'created_at', 'updated_at'], 'its columns are 02 §6.4.1''s, no more');
select col_type_is('public', 'passenger_requests', 'pin', 'extensions', 'geography(Point,4326)',
  'the pin is a geography point (02 §1.2)');
select col_default_is('public', 'passenger_requests', 'status', 'open'::public.passenger_request_status,
  'a pin starts open (03 §3.3)');
select fk_ok('public', 'passenger_requests', 'passenger_id', 'public', 'profiles', 'id', 'its owner is a profile');
select fk_ok('public', 'passenger_requests', 'campus_id', 'public', 'campuses', 'id', 'one campus (DL-18)');
select fk_ok('public', 'passenger_requests', 'matched_booking_id', 'public', 'bookings', 'id',
  'a matched pin names its booking');

-- 02 §6.4.1's keys: the owner's open pins (the cap), the pin, the match prefilter, the expiry job; and the owner's list.
select indexes_are('public', 'passenger_requests', array['passenger_requests_pkey',
  'passenger_requests_open_owner_idx', 'passenger_requests_open_pin_idx', 'passenger_requests_open_match_idx',
  'passenger_requests_open_expiry_idx', 'passenger_requests_owner_created_idx'], 'its keys are 02 §6.4.1''s');
select is((select indexdef ~ 'USING gist \(pin\) WHERE \(status = ''open''' from pg_indexes
           where schemaname = 'public' and indexname = 'passenger_requests_open_pin_idx'), true,
  'the pin key is a GiST on the open pins only');
select has_trigger('public', 'passenger_requests', 'passenger_requests_touch', 'updated_at follows each change');

-- ---------------------------------------------------------------------------------------------------------------
-- RLS on, the owner's policy alone, and no client write (02 DM-1, DM-2; 08 V-3).
select is((select relrowsecurity from pg_class where oid = 'public.passenger_requests'::regclass), true,
  'RLS is on (02 DM-1)');
select policies_are('public', 'passenger_requests', array['passenger_requests_select'],
  'one policy: the owner''s SELECT (the inviting driver''s branch joins with part 3)');
select is((select qual from pg_policies where schemaname = 'public' and tablename = 'passenger_requests'),
  '(passenger_id = ( SELECT auth.uid() AS uid))', 'the policy reads the caller from auth.uid() only');
select is((select count(*)::int from information_schema.role_table_grants
           where table_schema = 'public' and table_name = 'passenger_requests' and grantee in ('authenticated', 'anon')
             and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')), 0, 'no client writes a pin directly');
select is((select count(*)::int from information_schema.role_table_grants
           where table_schema = 'public' and table_name = 'passenger_requests' and grantee = 'anon'), 0,
  'anon has no grant on pins (02 DM-2)');
select ok(not has_table_privilege('service_role', 'public.passenger_requests', 'insert,update,delete'),
  'service_role writes no pin directly');

-- ---------------------------------------------------------------------------------------------------------------
-- The CHECKs, as the table owner (the RPCs of part 1b check first and answer with 03 §1.3's codes).
select lives_ok(pg_temp.pin_sql(), 'a well-formed pin is stored');
select lives_ok(replace(replace(pg_temp.pin_sql(), $v$'to_campus'$v$, $v$'from_campus'$v$), $v$'arrive_by'$v$,
  $v$'depart_at'$v$), 'a from-campus pin departs at its time');
select throws_ok(pg_temp.pin_sql('time_kind', $v$'depart_at'$v$), '23514',
  'new row for relation "passenger_requests" violates check constraint "passenger_requests_time_kind_chk"',
  'a to-campus pin is arrive_by, never depart_at (02 §6.4.1 CHECK)');
select throws_ok(pg_temp.pin_sql('direction', $v$'from_campus'$v$), '23514',
  'new row for relation "passenger_requests" violates check constraint "passenger_requests_time_kind_chk"',
  'a from-campus pin is depart_at, never arrive_by');
select throws_ok(pg_temp.pin_sql('local_time', $v$time '04:59'$v$), '23514',
  'new row for relation "passenger_requests" violates check constraint "passenger_requests_local_time_chk"',
  'a time before 05:00 is refused (02 §6.4.1 CHECK)');
select throws_ok(pg_temp.pin_sql('local_time', $v$time '23:00'$v$), '23514',
  'new row for relation "passenger_requests" violates check constraint "passenger_requests_local_time_chk"', 'a time after 22:59 is refused');
select throws_ok(pg_temp.pin_sql('needed_at',
    $v$((now() at time zone 'Asia/Beirut')::date + 3 + time '08:00') at time zone 'UTC'$v$), '23514',
  'new row for relation "passenger_requests" violates check constraint "passenger_requests_needed_chk"',
  'needed_at is the Beirut wall clock of its date and time, never another zone''s (03 §1.5)');
select throws_ok(pg_temp.pin_sql('expires_at',
    $v$((now() at time zone 'Asia/Beirut')::date + 3 + time '08:00') at time zone 'Asia/Beirut'$v$), '23514',
  'new row for relation "passenger_requests" violates check constraint "passenger_requests_expiry_chk"',
  'a pin expires before its needed time (DL-11)');
select throws_ok(pg_temp.pin_sql('status', $v$'matched'$v$), '23514',
  'new row for relation "passenger_requests" violates check constraint "passenger_requests_matched_chk"', 'a matched pin names its booking');
select throws_ok(pg_temp.pin_sql('pin_label', quote_literal(repeat('a', 121))), '23514',
  'new row for relation "passenger_requests" violates check constraint "passenger_requests_pin_label_chk"',
  'a label over 120 is refused (is_clean_text)');
select throws_ok(pg_temp.pin_sql('note', quote_literal(repeat('n', 201))), '23514',
  'new row for relation "passenger_requests" violates check constraint "passenger_requests_note_chk"',
  'a note over 200 is refused (is_clean_text)');

select * from finish();
rollback;
