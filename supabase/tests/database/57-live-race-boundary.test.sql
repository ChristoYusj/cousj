-- B38a audit lows (re-review of 17 Dec, L3 and mutation items 15..17; design 03 §3.16, 08 L-3, L-5): a start cannot
-- race the kill switch, and the expiry boundary is pinned for rls_can_watch_live, rls_can_send_live and
-- start_live_session. One pgTAP file runs in one session, so the race cannot be run: the proof is the lock itself.
-- start_live_session takes a FOR SHARE row lock on the features.live_location setting (a row lock is in the tuple's
-- header, not in pg_locks, so pgrowlocks reads it); a concurrent switch-off UPDATE then waits for the start to commit, and live_ends_switch ends
-- the session it can now see. Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(17);
set local search_path = "$user", public, extensions;

-- Runs one statement as a persona and keeps its effects. Returns the text it gives, or '<SQLSTATE>:<message>' with
-- nothing kept when it raises.
create function pg_temp.call_as(p_code text, p_sql text) returns text
language plpgsql as $$
declare
  v text;
  v_state text;
  v_message text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
    perform pg_catalog.set_config('role', 'postgres', true);
    return v;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  return v_state || ':' || v_message;
end;
$$;
-- The detail of the error a persona's statement raises (nothing kept).
create function pg_temp.detail_as(p_code text, p_sql text) returns jsonb
language plpgsql as $$
declare
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql;
  exception when others then
    get stacked diagnostics v_detail = pg_exception_detail;
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  return v_detail::jsonb;
end;
$$;
-- Puts rows back by hand (as the owner, with the status triggers off: no transition writes this).
create function pg_temp.reset(p_sql text) returns void
language plpgsql as $$
begin
  set local session_replication_role = replica;
  execute p_sql;
  set local session_replication_role = origin;
end;
$$;
create function pg_temp.active() returns bigint
language sql stable as $$
  select count(*) from public.live_sessions where trip_id = 'a2800000-0000-4000-8000-000000000001' and ended_at is null $$;
-- Whether the kill switch's row carries a FOR SHARE lock. xmax cannot tell (a foreign-key check marks the row too) and
-- pg_locks lists no row locks, so pgrowlocks (a contrib extension, created here and rolled back with the test) is read.
create extension if not exists pgrowlocks with schema extensions;
create function pg_temp.switch_share_locked() returns boolean
language sql stable as $$
  select coalesce(bool_or('For Share' = any (l.modes)), false)
  from public.app_settings as s join extensions.pgrowlocks('public.app_settings') as l on l.locked_row = s.ctid
  where s.key = 'features.live_location' $$;
-- T1 running, started by the driver's tap, whose latest arrival is p_arrival away.
create function pg_temp.t1_running(p_arrival interval) returns void
language plpgsql as $$
begin
  perform pg_temp.reset(format($q$ update public.trips set status = 'in_progress', started_at = now(), driver_started_at = now(),
      departure_at = now() + %L::interval - interval '150 minutes', latest_arrival_at = now() + %L::interval,
      planned_arrival_at = now() + %L::interval - interval '5 minutes', window_end_at = now() + interval '1 hour'
    where id = 'a2800000-0000-4000-8000-000000000001' $q$, p_arrival, p_arrival, p_arrival));
end;
$$;
-- The fixture session LS1 (on T1) with its expiry set from now().
create function pg_temp.ls1_expires(p_in interval) returns void
language plpgsql as $$
begin
  perform pg_temp.reset(format($q$ update public.live_sessions set started_at = now() - interval '1 hour', expires_at = now() + %L::interval,
      ended_at = null, end_reason = null where id = 'a3a00000-0000-4000-8000-000000000001' $q$, p_in));
end;
$$;

select pg_temp.reset($$ update public.app_settings set value = 'true'::jsonb where key = 'features.live_location' $$);
select pg_temp.t1_running(interval '40 minutes');

-- 1. L3: the start locks the kill switch's row, so a concurrent switch-off waits and then ends the new session.
select pg_temp.reset($$ delete from public.live_sessions $$);
select is(pg_temp.switch_share_locked(), false, 'before a start nobody holds a share lock on the kill switch''s row');
select matches(pg_temp.call_as('U-DRV', $$select public.start_live_session('a2800000-0000-4000-8000-000000000001')::text$$), '^\{',
  'the start opens a session');
select is(pg_temp.switch_share_locked(), true,
  'L3: and holds a FOR SHARE lock on features.live_location (a switch-off UPDATE would wait for it)');
select is(pg_temp.active(), 1::bigint, 'one active session');
update public.app_settings set value = 'false'::jsonb where key = 'features.live_location';
select is((select s.end_reason::text from public.live_sessions as s
    where s.trip_id = 'a2800000-0000-4000-8000-000000000001' and s.ended_at is not null), 'switched_off',
  'the switch-off that follows the start ends the session it can now see');
select pg_temp.reset($$ update public.app_settings set value = 'true'::jsonb where key = 'features.live_location' $$);
-- The order is the whole fix: a lock taken after the flag read (or after the insert) leaves the race open, and the
-- one-session test above cannot see where in the body the lock sits, so the source order is pinned too.
select ok((select strpos(p.prosrc, 'for share;') between 1 and strpos(p.prosrc, 'private.feature(''live_location'')') - 1
    from pg_catalog.pg_proc as p where p.oid = 'public.start_live_session(uuid)'::regprocedure),
  'L3: the FOR SHARE lock comes before the flag is read');

-- 2. The expiry boundary (mutation 15): at exactly expires_at a session is no longer watched or sent on; a second
-- before, it is. now() is fixed inside the transaction, so the comparison is exact.
select pg_temp.reset($$ delete from public.live_sessions $$);
select pg_temp.reset($$ insert into public.live_sessions (id, trip_id, driver_id, consent_version, started_at, expires_at)
  select 'a3a00000-0000-4000-8000-000000000001', t.id, t.driver_id, 'live_location@v2', now() - interval '1 hour', now() + interval '1 hour'
  from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000001' $$);
select pg_temp.ls1_expires(interval '0 seconds');
select is(pg_temp.call_as('U-ACC', $$select private.rls_can_watch_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'false',
  'rls_can_watch_live: false at exactly expires_at');
select is(pg_temp.call_as('U-DRV', $$select private.rls_can_send_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'false',
  'rls_can_send_live: false at exactly expires_at');
select pg_temp.ls1_expires(interval '1 second');
select is(pg_temp.call_as('U-ACC', $$select private.rls_can_watch_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'true',
  'rls_can_watch_live: true one second before expires_at');
select is(pg_temp.call_as('U-DRV', $$select private.rls_can_send_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'true',
  'rls_can_send_live: true one second before expires_at');

-- 3. start_live_session (mutation 16): an active session at exactly expires_at is replaced (ended with the cap), one
-- second before it is returned as it is.
select is(pg_temp.call_as('U-DRV', $$select (public.start_live_session('a2800000-0000-4000-8000-000000000001')->>'session_id')$$),
  'a3a00000-0000-4000-8000-000000000001', 'one second before expires_at the start returns the open session');
select is(pg_temp.active(), 1::bigint, 'and starts no other');
select pg_temp.ls1_expires(interval '0 seconds');
create temp table restarted as
  select pg_temp.call_as('U-DRV', $$select (public.start_live_session('a2800000-0000-4000-8000-000000000001')->>'session_id')$$) as id;
select isnt((select id from restarted), 'a3a00000-0000-4000-8000-000000000001',
  'at exactly expires_at the start opens a new session');
select is((select s.end_reason::text from public.live_sessions as s where s.id = 'a3a00000-0000-4000-8000-000000000001'), 'cap',
  'and ends the old one with the cap');

-- 4. start_live_session (mutation 17): a sharing window that ends exactly now is over (PT409 sharing_window_over),
-- one that ends a second later opens a session that expires then.
select pg_temp.reset($$ delete from public.live_sessions $$);
select pg_temp.t1_running(interval '-30 minutes');
select is(pg_temp.call_as('U-DRV', $$select public.start_live_session('a2800000-0000-4000-8000-000000000001')::text$$),
  'PT409:invalid_state', 'the window (latest arrival + 30 min) ends exactly now: invalid_state');
select is(pg_temp.detail_as('U-DRV', $$select public.start_live_session('a2800000-0000-4000-8000-000000000001')$$)->>'rule',
  'sharing_window_over', 'with the rule sharing_window_over');
select pg_temp.t1_running(interval '-30 minutes' + interval '1 second');
select is(pg_temp.call_as('U-DRV', $$select (public.start_live_session('a2800000-0000-4000-8000-000000000001')->>'expires_at')::timestamptz::text$$),
  (now() + interval '1 second')::text, 'a window ending one second from now opens a session that expires then');

select * from finish();
rollback;
