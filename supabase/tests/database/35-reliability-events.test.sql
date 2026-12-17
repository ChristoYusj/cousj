-- B38 part 1b, the reliability marks (design 02 §4 trip_role, reliability_kind, reliability_status; §6.8.1;
-- 03 T-VER-5's table part): the late cancellations and no-shows behind the counts on ride cards. The subject reads
-- their own rows and never resolved_by; nobody writes from a client; a mark never touches the Verified milestone
-- (S0-38). late_arrival and its minutes_late come with B38c. Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(37);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- 1. The enums (02 §4).
select enum_has_labels('public', 'trip_role', array['driver', 'passenger'], 'trip_role: driver, passenger');
select enum_has_labels('public', 'reliability_kind', array['late_cancel', 'no_show', 'late_arrival'],
  'reliability_kind: late_cancel, no_show, late_arrival (B38c)');
select enum_has_labels('public', 'reliability_status', array['pending', 'confirmed', 'disputed', 'voided'],
  'reliability_status: pending, confirmed, disputed, voided');

-- 2. The table (02 §6.8.1).
select has_table('public', 'reliability_events', 'public.reliability_events exists');
select columns_are('public', 'reliability_events', array['id', 'user_id', 'role', 'kind', 'trip_id', 'booking_id',
  'lead_s', 'minutes_late', 'reason_text', 'status', 'contest_until', 'resolved_at', 'resolved_by', 'created_at'],
  'the columns of 02 §6.8.1');
select col_is_pk('public', 'reliability_events', 'id', 'id is the primary key');
select is((select a.attidentity::text from pg_catalog.pg_attribute as a
    where a.attrelid = 'public.reliability_events'::regclass and a.attname = 'id'), 'a', 'id is an identity');
select col_hasnt_default('public', 'reliability_events', 'status', 'status has no default: each writer chooses it');
select col_not_null('public', 'reliability_events', c, c || ' is not null')
from unnest(array['user_id', 'role', 'kind', 'trip_id', 'status', 'created_at']) as c;
select is((select string_agg(a.attname || '=' || c.confdeltype::text, ',' order by a.attname)
    from pg_catalog.pg_constraint as c
    join pg_catalog.pg_attribute as a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.conrelid = 'public.reliability_events'::regclass and c.contype = 'f'),
  'booking_id=r,resolved_by=n,trip_id=r,user_id=c',
  'the FKs: user_id cascades, trip_id and booking_id restrict, resolved_by sets null (02 §6.8.1, §6 deletion)');

-- 3. The keys (02 §6.8.1).
select ok((select i.indisunique and i.indnullsnotdistinct from pg_catalog.pg_index as i
    where i.indrelid = 'public.reliability_events'::regclass and pg_catalog.pg_get_indexdef(i.indexrelid)
      like '%(kind, user_id, trip_id, booking_id)%'), 'unique nulls not distinct (kind, user_id, trip_id, booking_id)');
select ok((select pg_catalog.pg_get_expr(i.indpred, i.indrelid) = '(status = ''confirmed''::reliability_status)'
      from pg_catalog.pg_index as i where i.indrelid = 'public.reliability_events'::regclass
        and pg_catalog.pg_get_indexdef(i.indexrelid) like '%(user_id, kind, created_at DESC)%'),
  'the card-count index (user_id, kind, created_at desc) where status = confirmed');

-- 4. Who reads it (02 §6.8.1 RLS and Grants): RLS on, the subject only, never resolved_by, no client DML.
select ok((select c.relrowsecurity from pg_catalog.pg_class as c where c.oid = 'public.reliability_events'::regclass),
  'RLS is enabled');
select policies_are('public', 'reliability_events', array['reliability_events_select'], 'one policy, the read');
select is(has_column_privilege('authenticated', 'public.reliability_events', 'resolved_by', 'select'), false,
  'resolved_by is not granted (02 §6.8.1 Grants)');
select is((select count(*)::int from unnest(array['id', 'user_id', 'role', 'kind', 'trip_id', 'booking_id', 'lead_s',
    'minutes_late', 'reason_text', 'status', 'contest_until', 'resolved_at', 'created_at']) as c
    where has_column_privilege('authenticated', 'public.reliability_events', c, 'select')), 13,
  'every other column is granted');
select is((select count(*)::int from unnest(array['insert', 'update', 'delete', 'truncate']) as p
    where has_table_privilege('authenticated', 'public.reliability_events', p)
       or has_table_privilege('anon', 'public.reliability_events', p)), 0, 'no client writes (CLAUDE.md, 02 DM-2)');
select is(has_table_privilege('anon', 'public.reliability_events', 'select'), false, 'anon reads nothing');

-- 5. The checks: a clean, short reason; minutes_late stays null until late_arrival exists (B38c).
create function pg_temp.mark(p_kind text, p_code text, p_booking uuid, p_status text, p_reason text default null,
  p_minutes smallint default null) returns void
language sql as $$
  insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, status, reason_text, minutes_late)
  values (pg_temp.uid(p_code), case when p_booking is null then 'driver' else 'passenger' end::public.trip_role,
    p_kind::public.reliability_kind, 'a2800000-0000-4000-8000-000000000001', p_booking,
    p_status::public.reliability_status, p_reason, p_minutes)
$$;
select throws_ok($$ select pg_temp.mark('late_cancel', 'U-DRV', null, 'confirmed', repeat('a', 141)) $$, '23514', null,
  'a reason over 140 characters is refused');
select throws_ok($$ select pg_temp.mark('late_cancel', 'U-DRV', null, 'confirmed', e'Car broke\x07down') $$,
  '23514', null, 'a reason with a control character is refused (is_clean_text)');
select throws_ok($$ select pg_temp.mark('late_cancel', 'U-DRV', null, 'confirmed', '') $$,
  '23514', null, 'and an empty one');
select throws_ok($$ select pg_temp.mark('late_cancel', 'U-DRV', null, 'confirmed', null, 6::smallint) $$, '23514',
  null, 'minutes_late is refused before late_arrival exists (B38c)');
select lives_ok($$ select pg_temp.mark('late_cancel', 'U-DRV', null, 'confirmed', 'Car broke down') $$,
  'a driver late cancellation, trip-level, with a clean reason');
select throws_ok($$ select pg_temp.mark('late_cancel', 'U-DRV', null, 'confirmed') $$, '23505', null,
  'a second trip-level late cancel on the same trip is a duplicate (nulls not distinct)');
select throws_ok($$ select pg_temp.mark('late_cancel', 'U-CXL', 'a3300000-0000-4000-8000-000000000002', 'confirmed') $$,
  '23505', null, 'the fixture RE1 already holds U-CXL''s late cancel on bx');

-- 6. The subject reads their own rows only (02 §6.8.1 policy).
select tests.authenticate_as('U-DRV');
select is((select count(*)::int from public.reliability_events), 1, 'U-DRV reads their one row');
reset role;
select tests.authenticate_as('U-CXL');
select is((select count(*)::int from public.reliability_events where kind = 'late_cancel'), 1,
  'U-CXL reads their own RE1');
reset role;
select tests.authenticate_as('U-ACC');
select is((select count(*)::int from public.reliability_events), 0, 'U-ACC, on the same trip, reads nobody else''s');
reset role;

-- 7. T-VER-5, table level (S0-38): no mark of any status, for either role, touches the Verified milestone.
-- One member holds the mark and one does not, so both a set and an unset verified_at are watched (round 1, F2).
update public.profiles set verified_at = timestamptz '2026-11-02 08:15+02' where id = pg_temp.uid('U-DRV');
update public.profiles set verified_at = null where id = pg_temp.uid('U-ACC');
create temporary table before_marks on commit drop as
  select id, verified_at from public.profiles where id in (pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV'));
select pg_temp.mark('no_show', 'U-ACC', 'a3300000-0000-4000-8000-000000000001', 'pending');
update public.reliability_events set status = 'disputed' where kind = 'no_show';
update public.reliability_events set status = 'confirmed' where kind = 'no_show';
update public.reliability_events set status = 'voided' where kind = 'no_show';
select pg_temp.mark('no_show', 'U-DRV', null, 'confirmed');
select is((select count(*)::int from public.profiles as p join before_marks as b using (id)
    where p.verified_at is not distinct from b.verified_at), 2,
  'no-shows and late cancels in every status leave both members'' verified_at as it was');
select is((select verified_at from public.profiles where id = pg_temp.uid('U-DRV')), timestamptz '2026-11-02 08:15+02',
  'U-DRV keeps the mark and its instant after a confirmed no-show (S0-38: a mark never removes it)');
select is((select verified_at from public.profiles where id = pg_temp.uid('U-ACC')), null,
  'and U-ACC, who had none, gains none from a voided one');
select is((select count(*)::int from pg_catalog.pg_trigger as t
    where t.tgrelid = 'public.reliability_events'::regclass and not t.tgisinternal), 0,
  'no trigger on the table: the marks never reach profiles');

select * from finish();
rollback;
