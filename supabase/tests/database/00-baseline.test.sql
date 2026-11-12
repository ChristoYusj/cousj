-- The baseline migration's platform part (design 02 §1.1, §13.2, DM-3; B03a).
-- Probe objects are created inside the test transaction and rolled back.
begin;
select plan(20);

-- Schemas: private for helpers and internal tables, svc for service-only functions.
select has_schema('private', 'schema private exists');
select has_schema('svc', 'schema svc exists');
select ok(not has_schema_privilege('anon', 'private', 'usage'), 'anon cannot use schema private');
select ok(has_schema_privilege('authenticated', 'private', 'usage'), 'authenticated can use schema private (the rls_* helpers only)');
select ok(not has_schema_privilege('authenticated', 'svc', 'usage'), 'authenticated cannot use schema svc');
select ok(has_schema_privilege('service_role', 'svc', 'usage'), 'service_role can use schema svc');

-- Extensions, in schema extensions, and the PostGIS version the design relies on (the PostGIS 3.3 trap).
select has_extension('extensions', 'postgis', 'postgis is installed in schema extensions');
select has_extension('extensions', 'btree_gist', 'btree_gist is installed in schema extensions');
select has_extension('extensions', 'pg_trgm', 'pg_trgm is installed in schema extensions');
select has_extension('extensions', 'unaccent', 'unaccent is installed in schema extensions');
select is(
  (select extversion from pg_catalog.pg_extension where extname = 'postgis'),
  '3.3.7',
  'PostGIS is 3.3.7 (design 02 §1.1)'
);

-- DM-3: a new table or function gets no privilege by default, whatever the platform defaults are.
create table public.dm3_probe (id int);
create function public.dm3_probe_fn() returns int language sql as 'select 1';
create function private.dm3_probe_fn() returns int language sql as 'select 1';
select ok(not has_table_privilege('anon', 'public.dm3_probe', 'select'), 'anon has no default SELECT on a new public table');
select ok(not has_table_privilege('authenticated', 'public.dm3_probe', 'insert'), 'authenticated has no default INSERT on a new public table');
select ok(not has_table_privilege('service_role', 'public.dm3_probe', 'select'), 'service_role has no default SELECT on a new public table');
select ok(not has_function_privilege('anon', 'public.dm3_probe_fn()', 'execute'), 'anon cannot execute a new public function by default');
select ok(not has_function_privilege('authenticated', 'public.dm3_probe_fn()', 'execute'), 'authenticated cannot execute a new public function by default');
select ok(not has_function_privilege('authenticated', 'private.dm3_probe_fn()', 'execute'), 'authenticated cannot execute a new private function by default');
-- B10 pass 2 (F1): service_role executes svc.* only (03 §1.1, 02 §1.3), so the platform's default EXECUTE for it
-- in public is revoked too (the B10 migration), and a new public or private function never inherits it.
select ok(not has_function_privilege('service_role', 'public.dm3_probe_fn()', 'execute'), 'service_role cannot execute a new public function by default (B10)');
select ok(not has_function_privilege('service_role', 'private.dm3_probe_fn()', 'execute'), 'service_role cannot execute a new private function by default (B10)');
-- The extensions' own functions stay callable (the global revoke comes after them).
select ok(has_function_privilege('authenticated', 'extensions.postgis_lib_version()', 'execute'), 'authenticated can still execute a PostGIS function');

select * from finish();
rollback;
