-- The pgTAP helpers of the persona matrix (design 08 §7.3, 09 §4.3; B10), in schema `tests`, under the names
-- of the basejump supabase_test_helpers Supabase recommends (tests.authenticate_as, tests.rls_enabled) and
-- written here rather than installed: no new dependency, and nothing installed outside a test. They exist
-- only inside the transaction of the test file that includes them (through personas.sql) and roll back with
-- it, so schema `tests` never persists in any database (security/config-check.ts checks both the SQL a
-- deployed database is built from and the local database). No API role may use schema `tests`.
--
-- pg_prove runs every .sql file under supabase/tests, this one too: run on its own (without the
-- cousj_fixtures variable a generated file sets), it creates nothing and checks that the schema is absent.
\if :{?cousj_fixtures}
create schema tests;
revoke all on schema tests from public;

-- One row per persona of 08 §7.1 / 02 §12.1 (filled by personas.sql), anon and svc included.
create table tests.personas (
  code text primary key,
  username text,
  first_name text,
  last_name text,
  badge text,
  email text,
  user_id uuid unique,
  oid uuid,
  tid uuid,
  state text check (state in ('active', 'suspended', 'banned', 'not_onboarded')),
  session_id uuid,
  stale_session_id uuid
);

-- Acts as a persona for the rest of the (sub)transaction, with the claims PostgREST sets from its JWT: anon,
-- svc (service_role) or a signed-in member with its SSO session (the stale one with p_stale_sso). The staff
-- personas MOD and ADM have passed MFA (aal2, 06 §4.5) unless p_aal1 asks for their session before it; every
-- other member's session is aal1.
create function tests.authenticate_as(
  p_code text,
  p_stale_sso boolean default false,
  p_aal1 boolean default false
) returns void
language plpgsql
as $$
declare
  v tests.personas;
begin
  select * into v from tests.personas as p where p.code = p_code;
  if not found then
    raise exception 'tests.authenticate_as: unknown persona %', p_code;
  end if;
  if p_code = 'anon' then
    perform pg_catalog.set_config('request.jwt.claims', '{"role": "anon"}', true);
    perform pg_catalog.set_config('role', 'anon', true);
  elsif p_code = 'svc' then
    perform pg_catalog.set_config('request.jwt.claims', '{"role": "service_role"}', true);
    perform pg_catalog.set_config('role', 'service_role', true);
  else
    perform pg_catalog.set_config(
      'request.jwt.claims',
      pg_catalog.json_build_object(
        'sub', v.user_id,
        'role', 'authenticated',
        'session_id', case when p_stale_sso then v.stale_session_id else v.session_id end,
        'aal', case when p_code in ('MOD', 'ADM') and not p_aal1 then 'aal2' else 'aal1' end
      )::text,
      true
    );
    perform pg_catalog.set_config('role', 'authenticated', true);
  end if;
end;
$$;

-- Runs one statement as a persona in a subtransaction that is always rolled back, then returns 'ok' or
-- '<SQLSTATE>:<message>'. The role and the claims end with the subtransaction, so the caller is the owner
-- again and no call changes what the next one sees.
create function tests.call_as(
  p_code text,
  p_sql text,
  p_stale_sso boolean default false,
  p_aal1 boolean default false
) returns text
language plpgsql
as $$
declare
  v_state text;
  v_message text;
begin
  begin
    perform tests.authenticate_as(p_code, p_stale_sso, p_aal1);
    execute p_sql;
    raise exception using errcode = 'P0U01', message = 'tests.undo';
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
  end;
  if v_state = 'P0U01' then
    return 'ok';
  end if;
  return v_state || ':' || v_message;
end;
$$;

-- The rows a persona reads of p_table where p_where holds, against the rows that exist (read as the owner).
-- Allowed: the persona reads every one of them. Not allowed: such rows exist and the persona reads none of
-- them, or is refused (42501). Any other error fails the check. p_table and p_where come from the matrix
-- through the generator, never from a client.
create function tests.check_select(
  p_code text,
  p_table text,
  p_where text,
  p_allowed boolean,
  p_description text
) returns text
language plpgsql
as $$
declare
  v_sql text := pg_catalog.format('select count(*)::int from %s where %s', p_table::regclass, p_where);
  v_all int;
  v_seen int;
  v_state text;
  v_message text;
begin
  execute v_sql into v_all;
  begin
    perform tests.authenticate_as(p_code);
    execute v_sql into v_seen;
    raise exception using errcode = 'P0U01', message = 'tests.undo';
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
  end;
  if v_state = '42501' then
    v_seen := null;
  elsif v_state <> 'P0U01' then
    return ok(false, p_description || ' (' || v_state || ': ' || v_message || ')');
  end if;
  if p_allowed then
    return ok(
      v_seen is not distinct from v_all,
      p_description || ' (reads ' || coalesce(v_seen::text, 'denied') || ' of ' || v_all || ')'
    );
  end if;
  return ok(
    v_all > 0 and coalesce(v_seen, 0) = 0,
    p_description || ' (reads ' || coalesce(v_seen::text, 'denied') || ' of ' || v_all || ')'
  );
end;
$$;

-- Review F3 (the student's decision of Thu 12 Nov 2026, option (a)): a selector's predicates, one per
-- persona, match at least one fixture row of p_table (read as the owner). This guards the selector, not each
-- persona: it passes when one persona's predicate matches a row, so the allowed checks of the other personas
-- may still read "0 of 0". tests.persona_has_rows (below, pass 2) guards each allowed persona.
-- p_table and p_wheres come from the matrix through the generator (the %s is decisions-log B10, pass 2 F8).
create function tests.selector_has_rows(p_table text, p_wheres text[], p_description text) returns text
language plpgsql
as $$
declare
  v_where text;
  v_count int;
  v_rows int := 0;
begin
  foreach v_where in array p_wheres loop
    execute pg_catalog.format('select count(*)::int from %s where %s', p_table::regclass, v_where)
      into v_count;
    v_rows := greatest(v_rows, v_count);
  end loop;
  return ok(v_rows > 0, p_description || ' (matches ' || v_rows || ' rows)');
end;
$$;

-- B10 pass 2 (F2): one allowed persona's predicate matches at least one fixture row of p_table (read as the
-- owner), so that persona's allowed check_select reads more than "0 of 0"; with p_owns false, it matches none:
-- the matrix names the persona under the selector's `empty` because it legitimately owns no row (user_roles
-- for a member who is not staff). p_table and p_where come from the matrix through the generator.
create function tests.persona_has_rows(p_table text, p_where text, p_owns boolean, p_description text)
returns text
language plpgsql
as $$
declare
  v_count int;
begin
  execute pg_catalog.format('select count(*)::int from %s where %s', p_table::regclass, p_where) into v_count;
  return ok((v_count > 0) = p_owns, p_description || ' (matches ' || v_count || ' rows)');
end;
$$;

-- A write statement on a table, for the deny_writes rows: insert default values, update its first column
-- that can be written (not an identity or generated column, which fail with 428C9 before any privilege check)
-- to itself, delete. The privilege check runs before any row is touched, so a refused write is 42501.
create function tests.write_sql(p_verb text, p_table text) returns text
language plpgsql
as $$
declare
  v_column text;
begin
  select a.attname into v_column
  from pg_catalog.pg_attribute as a
  where a.attrelid = p_table::regclass and a.attnum > 0 and not a.attisdropped
    and a.attidentity = '' and a.attgenerated = ''
  order by a.attnum
  limit 1;
  return case p_verb
    when 'insert' then pg_catalog.format('insert into %s default values', p_table::regclass)
    when 'update' then pg_catalog.format('update %s set %I = %I', p_table::regclass, v_column, v_column)
    when 'delete' then pg_catalog.format('delete from %s', p_table::regclass)
  end;
end;
$$;

-- True when anon, authenticated and service_role hold no privilege on the table, nor on any of its columns.
create function tests.no_privilege(p_table text) returns boolean
language sql
as $$
  select not exists (
    select 1 from unnest(array['anon', 'authenticated', 'service_role']) as r (role)
    where pg_catalog.has_table_privilege(r.role, p_table, 'select, insert, update, delete, truncate, references, trigger')
       or pg_catalog.has_any_column_privilege(r.role, p_table, 'select, insert, update, references')
  )
$$;

-- True when anon, authenticated and service_role hold no write privilege on the table (02 DM-1): no insert,
-- update, delete or truncate (which bypasses RLS) on the table, and no insert or update on any of its columns.
-- The behavioural write checks reach one column only; this catalog check covers every one (review round 1, F1).
create function tests.no_write_privilege(p_table text) returns boolean
language sql
as $$
  select not exists (
    select 1 from unnest(array['anon', 'authenticated', 'service_role']) as r (role)
    where pg_catalog.has_table_privilege(r.role, p_table, 'insert, update, delete, truncate')
       or pg_catalog.has_any_column_privilege(r.role, p_table, 'insert, update')
  )
$$;

-- basejump's tests.rls_enabled(schema): RLS is on for every table of the schema (02 §12.3 T-RLS-1).
create function tests.rls_enabled(p_schema text) returns text
language sql
as $$
  select ok(
    not exists (
      select 1 from pg_catalog.pg_class as c
      join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
      where n.nspname = p_schema and c.relkind in ('r', 'p') and not c.relrowsecurity
    ),
    'RLS is enabled on every table of schema ' || p_schema || ' (T-RLS-1)'
  )
$$;
\else
select plan(1);
select ok(
  not exists (select 1 from pg_catalog.pg_namespace where nspname = 'tests'),
  'schema tests (the pgTAP helpers) is absent outside a test transaction (B10; 09 §4.3)'
);
select * from finish();
\endif
