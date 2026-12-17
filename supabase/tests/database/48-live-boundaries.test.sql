-- B38a live location, boundary tests added after the 17 Dec 2026 mutation run (audits/mutation-17dec.md, items 15 to 17):
-- the instant a session expires is outside it, for the passenger who watches (private.rls_can_watch_live) and the driver
-- who sends (private.rls_can_send_live); a start finds an active session whose expires_at is exactly now() already
-- expired and replaces it with the cap; and a start whose sharing window ends exactly now() is refused with
-- sharing_window_over, not left to the table CHECK. Test-only: no function changes. The transaction's now() is fixed,
-- so every boundary is exact. Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(16);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$ select p.user_id from tests.personas as p where p.code = p_code $$;

-- As a persona: the text of one value, or '<SQLSTATE>:<message>' when it raises (nothing kept on an error).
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

-- Puts rows back by hand, as the owner, with the status triggers off (no transition writes this).
create function pg_temp.reset(p_sql text) returns void
language plpgsql as $$
begin
  set local session_replication_role = replica;
  execute p_sql;
  set local session_replication_role = origin;
end;
$$;

create function pg_temp.sessions() returns bigint
language sql stable as $$ select count(*) from public.live_sessions where trip_id = 'a2800000-0000-4000-8000-000000000001' $$;
create function pg_temp.active() returns bigint
language sql stable as $$
  select count(*) from public.live_sessions where trip_id = 'a2800000-0000-4000-8000-000000000001' and ended_at is null $$;

-- Item 15. The fixture's session LS1 (T1, U-DRV's, U-ACC holds a seat): live until expires_at, and not at it.
select is(pg_temp.call_as('U-ACC', $$select private.rls_can_watch_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'true',
  'the booked passenger may watch LS1 while it is live');
select is(pg_temp.call_as('U-DRV', $$select private.rls_can_send_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'true',
  'and the driver may send on it');
select pg_temp.reset($$ update public.live_sessions set started_at = now() - interval '3 hours', expires_at = now() + interval '1 second'
  where id = 'a3a00000-0000-4000-8000-000000000001' $$);
select is(pg_temp.call_as('U-ACC', $$select private.rls_can_watch_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'true',
  'one second before expires_at the passenger still watches');
select is(pg_temp.call_as('U-DRV', $$select private.rls_can_send_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'true',
  'and the driver still sends');
select pg_temp.reset($$ update public.live_sessions set expires_at = now() where id = 'a3a00000-0000-4000-8000-000000000001' $$);
select is(pg_temp.call_as('U-ACC', $$select private.rls_can_watch_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'false',
  'at expires_at exactly the passenger no longer watches');
select is(pg_temp.call_as('U-DRV', $$select private.rls_can_send_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'false',
  'and the driver no longer sends');
select is(pg_temp.call_as('U-ACC', $$select count(*)::text from public.live_sessions$$), '0', 'the passenger reads no row of it either');
select pg_temp.reset($$ update public.live_sessions set expires_at = now() - interval '1 second' where id = 'a3a00000-0000-4000-8000-000000000001' $$);
select is(pg_temp.call_as('U-ACC', $$select private.rls_can_watch_live('a3a00000-0000-4000-8000-000000000001')::text$$), 'false',
  'a second past it: still no');

-- Items 16 and 17 need the feature on and a running trip (T1, started by the driver, arriving in 40 minutes).
select pg_temp.reset($$ update public.app_settings set value = 'true'::jsonb where key = 'features.live_location' $$);
select pg_temp.reset($$ delete from public.live_sessions $$);
create function pg_temp.t1_arrives(p_at interval) returns void
language plpgsql as $$
begin
  perform pg_temp.reset(format($q$ update public.trips set status = 'in_progress', started_at = now() + %L::interval - interval '2 hours',
      driver_started_at = now() + %L::interval - interval '2 hours', departure_at = now() + %L::interval - interval '2 hours',
      latest_arrival_at = now() + %L::interval, planned_arrival_at = now() + %L::interval - interval '5 minutes',
      window_end_at = now() + %L::interval + interval '1 hour'
    where id = 'a2800000-0000-4000-8000-000000000001' $q$, p_at, p_at, p_at, p_at, p_at, p_at));
end;
$$;

-- Item 16. A session still marked active whose expires_at is exactly now() is already over: a start replaces it, ended with the cap.
select pg_temp.t1_arrives(interval '40 minutes');
create temp table first_start as select pg_temp.call_as('U-DRV', $$select public.start_live_session('a2800000-0000-4000-8000-000000000001')::text$$)::jsonb as r;
select is((select r ->> 'session_id' is not null from first_start), true, 'a started trip gets its session');
select pg_temp.reset($$ update public.live_sessions set started_at = now() - interval '3 hours', expires_at = now()
  where id = (select (r ->> 'session_id')::uuid from first_start) $$);
create temp table second_start as select pg_temp.call_as('U-DRV', $$select public.start_live_session('a2800000-0000-4000-8000-000000000001')::text$$)::jsonb as r;
select isnt((select r ->> 'session_id' from second_start), (select r ->> 'session_id' from first_start),
  'a session that expires exactly now is not returned: a new one starts');
select is((select s.end_reason::text from public.live_sessions as s where s.id = (select (r ->> 'session_id')::uuid from first_start)), 'cap',
  'the old one ended with the cap');
select is(pg_temp.active(), 1::bigint, 'and exactly one session is active');
select pg_temp.reset($$ update public.live_sessions set expires_at = now() + interval '1 second'
  where id = (select (r ->> 'session_id')::uuid from second_start) $$);
select is(pg_temp.call_as('U-DRV', $$select public.start_live_session('a2800000-0000-4000-8000-000000000001')::text$$)::jsonb ->> 'session_id',
  (select r ->> 'session_id' from second_start), 'one second before it expires, a repeat returns the active session');

-- Item 17. The sharing window: the latest arrival + 30 minutes. At exactly now() it is over (sharing_window_over, PT409), not a
-- row the table's CHECK (expires_at after started_at) then refuses with 23514; one second earlier it still opens.
select pg_temp.reset($$ delete from public.live_sessions $$);
select pg_temp.t1_arrives(interval '-30 minutes');
select is(pg_temp.call_as('U-DRV', $$select public.start_live_session('a2800000-0000-4000-8000-000000000001')::text$$),
  'PT409:invalid_state', 'a window that ends exactly now: invalid_state, not the table''s 23514');
select is(pg_temp.detail_as('U-DRV', $$select public.start_live_session('a2800000-0000-4000-8000-000000000001')$$) ->> 'rule',
  'sharing_window_over', 'with the rule sharing_window_over');
select pg_temp.t1_arrives(interval '-30 minutes' + interval '1 second');
select is((pg_temp.call_as('U-DRV', $$select public.start_live_session('a2800000-0000-4000-8000-000000000001')::text$$)::jsonb ->> 'expires_at')::timestamptz,
  now() + interval '1 second', 'a window with one second left opens a session that ends in one second');

select * from finish();
rollback;
