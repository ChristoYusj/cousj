-- B03a, P1-DB-1 (design 02 §13.2): the platform part of the baseline migration: our schemas, the
-- default-grant revokes of DM-3, and the extensions of 02 §1.1. B03b adds the helpers, the enums,
-- app_settings, get_public_config(), audit_log and job_runs.

create schema if not exists private;
create schema if not exists svc;
revoke all on schema private, svc from public;
grant usage on schema private to authenticated;        -- for the private.rls_* helpers only
grant usage on schema svc to service_role;

-- DM-3: behave the same whatever the platform defaults are
alter default privileges in schema public revoke all on tables    from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public, private, svc revoke execute on functions from public, anon, authenticated;
revoke all on all tables in schema public from anon, authenticated, service_role;

create extension if not exists postgis with schema extensions;
create extension if not exists btree_gist with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- DM-3 for functions (B03a, proven by supabase/tests/database/00-baseline.test.sql): Postgres grants
-- EXECUTE to PUBLIC by a global default, which a per-schema default cannot revoke, so a new function
-- stayed callable by anon and authenticated. The global default is revoked too, after the extensions,
-- whose functions keep their PUBLIC grant; every function we write grants EXECUTE explicitly.
alter default privileges revoke execute on functions from public;
