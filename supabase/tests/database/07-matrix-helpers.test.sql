-- B10 review round 1 (F1, F3): the persona-matrix helpers of supabase/tests/fixtures/helpers.sql catch what
-- they must. Each planted grant lives in a savepoint that is rolled back before its result is asserted (so
-- pgTAP's own result rows are never rolled back); the whole file rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(11);

-- F3 (the student's decision of Thu 12 Nov 2026, option (a)): tests.check_select stays as it is, and each
-- selector gets one generated guard, tests.selector_has_rows, that its predicate matches at least one fixture
-- row for at least one persona, so an allowed read never passes on "0 of 0" for every persona at once.
select * from check_test(
  tests.selector_has_rows('public.profiles', array['id = ''00000000-0000-4000-8000-0000000000ff''', 'false'], 'vacuous'),
  false,
  'selector_has_rows fails a selector whose predicates match no fixture row (F3)',
  'vacuous (matches 0 rows)'
);
select * from check_test(
  tests.selector_has_rows(
    'public.profiles',
    array['false', pg_catalog.format('id = %L', (select p.user_id from tests.personas as p where p.code = 'U-DRV'))],
    'one persona'
  ),
  true,
  'selector_has_rows passes when one persona''s predicate matches a fixture row (F3)',
  'one persona (matches 1 rows)'
);

-- F1: tests.no_write_privilege sees every write privilege an API role could hold: a table-level one
-- (truncate bypasses RLS) and a column-level insert or update.
select ok(tests.no_write_privilege('public.app_settings'), 'no API role holds a write privilege on public.app_settings today (F1)');

savepoint planted;
grant truncate on public.app_settings to authenticated;
select not tests.no_write_privilege('public.app_settings') as seen \gset
rollback to savepoint planted;
select ok(:'seen'::boolean, 'no_write_privilege sees a truncate grant (F1)');

grant update (account_status, suspended_until) on public.profile_private to authenticated;
select not tests.no_write_privilege('public.profile_private') as seen \gset
rollback to savepoint planted;
select ok(:'seen'::boolean, 'no_write_privilege sees a column update grant on a later column (F1)');

grant insert (key) on public.app_settings to anon;
select not tests.no_write_privilege('public.app_settings') as seen \gset
rollback to savepoint planted;
select ok(:'seen'::boolean, 'no_write_privilege sees a column insert grant to anon (F1)');

grant delete on public.app_settings to service_role;
select not tests.no_write_privilege('public.app_settings') as seen \gset
rollback to savepoint planted;
select ok(:'seen'::boolean, 'no_write_privilege sees a delete grant to service_role (F1)');

grant select on public.app_settings to service_role;
select tests.no_write_privilege('public.app_settings') as seen \gset
rollback to savepoint planted;
select ok(:'seen'::boolean, 'no_write_privilege ignores a read-only grant (F1)');

select ok(tests.no_write_privilege('public.app_settings'), 'the planted grants are rolled back (F1)');

select * from finish();
rollback;
