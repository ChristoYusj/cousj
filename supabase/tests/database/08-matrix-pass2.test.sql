-- B10 pass 2 (F2; /code-review high with a security lens, Thu 12 Nov 2026): tests.persona_has_rows, the
-- generated per-persona guard. An allowed read check passes on "0 of 0" when the acting persona's predicate
-- matches no fixture row, so the generator asks each allowed persona's predicate to match one, unless the
-- matrix names that persona under the selector's `empty` (it legitimately owns none), where the guard proves
-- it owns none.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(8);

select * from check_test(
  tests.persona_has_rows(
    'public.profiles',
    pg_catalog.format('id = %L', (select p.user_id from tests.personas as p where p.code = 'U-DRV')),
    true,
    'owns one'
  ),
  true,
  'persona_has_rows passes when the persona owns a fixture row',
  'owns one (matches 1 rows)'
);
select * from check_test(
  tests.persona_has_rows(
    'public.user_roles',
    pg_catalog.format('user_id = %L', (select p.user_id from tests.personas as p where p.code = 'U-DRV')),
    true,
    'owns none'
  ),
  false,
  'persona_has_rows fails when the persona owns no fixture row (the vacuous "0 of 0" read)',
  'owns none (matches 0 rows)'
);
select * from check_test(
  tests.persona_has_rows(
    'public.user_roles',
    pg_catalog.format('user_id = %L', (select p.user_id from tests.personas as p where p.code = 'U-DRV')),
    false,
    'stated empty'
  ),
  true,
  'persona_has_rows with false passes when the persona owns no row, as the matrix states',
  'stated empty (matches 0 rows)'
);

-- Planted (last, since the file rolls back): a fixture row appears for a persona the matrix says owns none,
-- and the stated exception fails. No savepoint: pgTAP numbers its results with a sequence a rollback skips.
insert into public.user_roles (user_id, role, granted_by, reason)
select p.user_id, 'moderator'::public.staff_role, null::uuid, 'planted row'
from tests.personas as p where p.code = 'U-DRV';
select * from check_test(
  tests.persona_has_rows(
    'public.user_roles',
    pg_catalog.format('user_id = %L', (select p.user_id from tests.personas as p where p.code = 'U-DRV')),
    false,
    'planted'
  ),
  false,
  'persona_has_rows with false catches a row the matrix says does not exist',
  'planted (matches 1 rows)'
);

select * from finish();
rollback;
