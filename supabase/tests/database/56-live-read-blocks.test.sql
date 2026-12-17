-- B38a follow-up L1 (student decision 17 Dec 2026; design 02 §5.3, §6.10.1): a live session is hidden between two
-- members when either has blocked the other, in both directions. A passenger with a live seat reads no session row of
-- a driver across a block (the one the passenger blocked, or the one that blocked the passenger); the driver keeps
-- the row of the driver's own trip. LS1 is T1's active session (fixture); U-DRV drives T1, U-ACC (booking B1) holds a
-- confirmed seat, U-CXL (B2) a cancelled one. Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(17);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$ select p.user_id from tests.personas as p where p.code = p_code $$;
-- How many sessions of T1 a persona reads (RLS applies: the row count is what the persona sees).
create function pg_temp.sees(p_code text) returns bigint
language plpgsql as $$
declare
  n bigint;
begin
  perform tests.authenticate_as(p_code);
  select count(*) into n from public.live_sessions where trip_id = 'a2800000-0000-4000-8000-000000000001';
  perform pg_catalog.set_config('role', 'postgres', true);
  return n;
end;
$$;

-- Plants or lifts a block as the owner with the triggers off, so that LS1 stays active (the real block ends LS1 and the
-- driver restarts on a new row: case 6 runs that flow). The reads below are then about the block alone.
create function pg_temp.block(p_blocker text, p_blocked text) returns void
language plpgsql as $$
begin
  set local session_replication_role = replica;
  insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid(p_blocker), pg_temp.uid(p_blocked));
  set local session_replication_role = origin;
end;
$$;
create function pg_temp.unblock(p_blocker text) returns void
language plpgsql as $$
begin
  set local session_replication_role = replica;
  delete from public.blocks where blocker_id = pg_temp.uid(p_blocker);
  set local session_replication_role = origin;
end;
$$;
create function pg_temp.ls1_active() returns boolean
language sql stable as $$ select ended_at is null from public.live_sessions where id = 'a3a00000-0000-4000-8000-000000000001' $$;

-- 1. The helper: only the policy's callers (authenticated) may run it.
select ok(has_function_privilege('authenticated', 'private.rls_can_read_live(uuid)', 'execute'),
  'authenticated may execute private.rls_can_read_live(uuid)');
select ok(not has_function_privilege('anon', 'private.rls_can_read_live(uuid)', 'execute'),
  'anon may not execute private.rls_can_read_live(uuid)');
select ok(not has_function_privilege('service_role', 'private.rls_can_read_live(uuid)', 'execute'),
  'service_role may not execute private.rls_can_read_live(uuid)');

-- 2. No block: the driver and the passenger with the live seat read the session; the cancelled seat and a stranger do not.
select is(pg_temp.sees('U-DRV'), 1::bigint, 'no block: the driver reads the session');
select is(pg_temp.sees('U-ACC'), 1::bigint, 'no block: the passenger with a confirmed seat reads it');
select is(pg_temp.sees('U-CXL'), 0::bigint, 'no block: the passenger with a cancelled seat reads nothing');

-- 3. The passenger blocked the driver (the L1 proof: after the block the driver restarts sharing, a new row).
select pg_temp.block('U-ACC', 'U-DRV');
select is(pg_temp.ls1_active(), true, 'the passenger blocked the driver, LS1 still active (the row is hidden by the block alone)');
select is(pg_temp.sees('U-ACC'), 0::bigint, 'the passenger blocked the driver: the passenger reads no session');
select is(pg_temp.sees('U-DRV'), 1::bigint, 'the passenger blocked the driver: the driver still reads the own trip''s session');
select pg_temp.unblock('U-ACC');
select is(pg_temp.sees('U-ACC'), 1::bigint, 'the block lifted: the passenger reads it again');

-- 4. The driver blocked the passenger: the other direction.
select pg_temp.block('U-DRV', 'U-ACC');
select is(pg_temp.ls1_active(), true, 'the driver blocked the passenger, LS1 still active');
select is(pg_temp.sees('U-ACC'), 0::bigint, 'the driver blocked the passenger: the passenger reads no session');
select is(pg_temp.sees('U-DRV'), 1::bigint, 'the driver blocked the passenger: the driver reads the own trip''s session');
select pg_temp.unblock('U-DRV');

-- 5. A block that does not touch this pair changes nothing for the passenger.
select pg_temp.block('U-DRV', 'U-CXL');
select is(pg_temp.sees('U-ACC'), 1::bigint, 'the driver blocks someone else: the passenger still reads the session');
select pg_temp.unblock('U-DRV');

-- 6. The whole flow of the proof: the block ends LS1 (roster_changed), the driver restarts on a new session row, the
-- blocking passenger reads neither.
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV'));
set constraints all immediate;
set constraints all deferred;
select is((select s.end_reason::text from public.live_sessions as s where s.id = 'a3a00000-0000-4000-8000-000000000001'),
  'roster_changed', 'the block ended LS1 with roster_changed');
insert into public.live_sessions (trip_id, driver_id, consent_version, started_at, expires_at)
  select trip_id, driver_id, consent_version, now(), now() + interval '2 hours'
  from public.live_sessions where id = 'a3a00000-0000-4000-8000-000000000001';
select is(pg_temp.sees('U-ACC'), 0::bigint, 'the driver restarted: the blocking passenger reads no session, old or new');
select is(pg_temp.sees('U-DRV'), 2::bigint, 'the driver reads the old and the new session');

select * from finish();
rollback;
