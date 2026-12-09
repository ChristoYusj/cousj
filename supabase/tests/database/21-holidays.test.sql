-- B23 part b1, the holiday calendar (design 02 §6.2.3, §14.1; 03 §3.2; T-CAMP-3): the shape of public.holidays,
-- its key and checks, no client write, private.is_holiday's truth table and the reference rows of
-- supabase/seed.sql (research 02 §4.1). Who reads which row is the generated matrix
-- (supabase/tests/rls/public.holidays.test.sql). Fictitious rows only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(31);
set local search_path = "$user", public, extensions;

-- name type [not null] [default …], in column order (09-member-places' helper).
create function pg_temp.columns_of(p_table regclass) returns text[]
language sql stable as $$
  select array_agg(
    a.attname || ' ' || pg_catalog.format_type(a.atttypid, a.atttypmod)
      || case when a.attnotnull then ' not null' else '' end
      || coalesce(' default ' || pg_catalog.pg_get_expr(d.adbin, d.adrelid), '')
    order by a.attnum)
  from pg_catalog.pg_attribute as a
  left join pg_catalog.pg_attrdef as d on d.adrelid = a.attrelid and d.adnum = a.attnum
  where a.attrelid = p_table and a.attnum > 0 and not a.attisdropped
$$;
create function pg_temp.fk_of(p_table regclass, p_column text) returns text
language sql stable as $$
  select c.confrelid::regclass::text || ' ' || c.confdeltype::text
  from pg_catalog.pg_constraint as c
  join pg_catalog.pg_attribute as a on a.attrelid = c.conrelid and a.attname = p_column
  where c.conrelid = p_table and c.contype = 'f' and c.conkey = array[a.attnum]
$$;
-- The SQLSTATE of a statement, or 'ok'; it always rolls back.
create function pg_temp.state_of(p_sql text) returns text
language plpgsql as $$
declare
  v_state text;
begin
  begin
    execute p_sql;
    raise exception using errcode = 'P0099', message = 'rollback';
  exception
    when sqlstate 'P0099' then return 'ok';
    when others then get stacked diagnostics v_state = returned_sqlstate; return v_state;
  end;
end;
$$;
create function pg_temp.campus(p_code text) returns uuid
language sql stable as $$ select c.id from public.campuses as c where c.code = p_code $$;

-- 1. The table as 02 §6.2.3 names it.
select is(pg_temp.columns_of('public.holidays'), array[
  'id uuid not null default gen_random_uuid()', 'local_date date not null', 'campus_id uuid',
  'name text not null', 'kind holiday_kind not null', 'confirmed boolean not null default true',
  'source_url text', 'note text', 'created_by uuid',
  'created_at timestamp with time zone not null default now()',
  'updated_at timestamp with time zone not null default now()'],
  'holidays has the columns of 02 §6.2.3');
select is(enum_range(null::public.holiday_kind)::text[], array['public', 'usj', 'closure'],
  'holiday_kind is public, usj, closure (02 §4)');
select is(pg_temp.fk_of('public.holidays', 'campus_id'), 'campuses c', 'holidays.campus_id → campuses, cascade');
select is(pg_temp.fk_of('public.holidays', 'created_by'), 'profiles n', 'holidays.created_by → profiles, set null');
select is(pg_temp.state_of($$insert into public.holidays (local_date, name, kind) values ('2027-06-30', 'Twice', 'usj')$$),
  '23505', 'one all-campus row a date: the key treats null campuses as equal (unique nulls not distinct)');
select is(pg_temp.state_of(format($$insert into public.holidays (local_date, campus_id, name, kind)
  values ('2027-06-29', %L, 'Twice', 'closure')$$, pg_temp.campus('FXTC'))),
  '23505', 'one row a date for a campus');
select is(pg_temp.state_of(format($$insert into public.holidays (local_date, campus_id, name, kind)
  values ('2027-06-30', %L, 'Its own closure', 'closure')$$, pg_temp.campus('FXTC'))),
  'ok', 'a campus closure may share the date of an all-campus row');
select is(pg_temp.state_of($$insert into public.holidays (local_date, name, kind) values ('2027-07-01', E'Day\u0007off', 'usj')$$),
  '23514', 'a name with a control character is refused (is_clean_text)');
select is(pg_temp.state_of(format($$insert into public.holidays (local_date, name, kind) values ('2027-07-01', %L, 'usj')$$,
  repeat('a', 121))), '23514', 'a name over 120 characters is refused');
select is(pg_temp.state_of(format($$insert into public.holidays (local_date, name, kind, note) values ('2027-07-01', 'Day', 'usj', %L)$$,
  repeat('a', 301))), '23514', 'a note over 300 characters is refused');
select is(pg_temp.state_of($$insert into public.holidays (local_date, name, kind) values ('2027-07-01', '', 'usj')$$),
  '23514', 'an empty name is refused');
select is((select count(*)::int from pg_catalog.pg_trigger as t
  where t.tgrelid = 'public.holidays'::regclass and t.tgname = 'holidays_touch'), 1, 'updated_at follows each update');

-- 2. Reference data: members read it, nobody writes it from a client (02 DM-1; the console's admin_upsert_holiday
-- comes with B44).
select ok(has_table_privilege('authenticated', 'public.holidays', 'select'), 'authenticated may select');
select ok(not has_table_privilege('authenticated', 'public.holidays', 'insert')
  and not has_table_privilege('authenticated', 'public.holidays', 'update')
  and not has_table_privilege('authenticated', 'public.holidays', 'delete'), 'authenticated may not write');
select ok(not has_table_privilege('anon', 'public.holidays', 'select'), 'anon may not select');
select is((select array_agg(p.polname::text) from pg_catalog.pg_policy as p where p.polrelid = 'public.holidays'::regclass),
  array['holidays_select'], 'one select policy');

-- 3. private.is_holiday (03 §3.2; T-CAMP-3): a row of that campus or of every campus.
select ok(private.is_holiday('2027-06-30', pg_temp.campus('CST')), 'an all-campus day is a holiday at CST');
select ok(private.is_holiday('2027-06-30', pg_temp.campus('FXTC')), 'and at every other campus');
select ok(private.is_holiday('2027-06-29', pg_temp.campus('FXTC')), 'a closure is a holiday at its campus');
select ok(not private.is_holiday('2027-06-29', pg_temp.campus('CST')),
  'a closure of one campus is no holiday at another (T-CAMP-3)');
select ok(not private.is_holiday('2027-07-01', pg_temp.campus('CST')), 'a plain day is no holiday');
select ok(private.is_holiday('2027-06-30', null), 'with no campus, an all-campus row still counts');
select ok(not private.is_holiday('2027-06-29', null), 'with no campus, no campus''s closure counts');
select ok(not private.is_holiday(null, pg_temp.campus('CST')), 'a null date is no holiday (never null)');

-- 4. The reference rows of supabase/seed.sql (02 §14.1; 03 §3.2; research 02 §4.1, the official 2026-27
-- calendar): national and USJ days for every campus, the lunar ones to be confirmed.
select is((select count(*)::int from public.holidays as h where h.campus_id is null and h.name <> 'Fixture day off'), 17,
  'the seed holds 17 all-campus days');
select is((select count(*)::int from public.holidays as h
  where h.campus_id is null and h.local_date between '2026-12-24' and '2027-01-03'), 11,
  'the Christmas and New Year break is every day from Thu 24 Dec 2026 to Sun 3 Jan 2027');
select is((select array_agg(h.local_date::text || ' ' || h.kind::text order by h.local_date) from public.holidays as h
  where h.campus_id is null and h.kind = 'public'),
  array['2026-11-01 public', '2026-11-22 public', '2026-12-25 public', '2027-01-01 public', '2027-01-06 public',
    '2027-02-09 public', '2027-03-10 public', '2027-03-11 public'],
  'the national and religious days of the list');
select is((select array_agg(h.local_date::text order by h.local_date) from public.holidays as h where not h.confirmed),
  array['2027-03-10', '2027-03-11'], 'only Eid al-Fitr is to be confirmed (a lunar date)');
select ok(not exists (select 1 from public.holidays as h
  where h.campus_id is null and h.local_date between '2027-01-07' and '2027-01-16'),
  'the "pas de cours" days are not holidays: offices are open (03 §3.2, OQ-4)');
select ok(not exists (select 1 from public.holidays as h
  where h.name <> 'Fixture day off' and h.campus_id is null and (h.source_url is null or h.source_url !~ '^https://')),
  'every seed row names its source');
select ok(private.is_holiday('2026-12-31', pg_temp.campus('CSM')), 'Thu 31 Dec 2026 is a holiday at CSM');

select * from finish();
rollback;
