-- The four low findings L2, L4, L8 and L9 of the 17 Dec security audit (decisions log, 17 Dec 2026), each proved here:
-- L2 a staff member who is a party to a contest gets not_found from admin_get_dispute and no row in
-- admin_list_disputes (06 R-11, §5.3; the reports already do this); L4 update_trip refuses a number the database
-- cannot hold with invalid_input, not a raw 22003 (03 §1.3); L8 admin_grant_role locks the admin rows as
-- admin_revoke_role does, so a concurrent revoke of the granting admin cannot slip a grant through; L9
-- create_ride_request answers a blocked caller before it locks the driver's trip (03 §1.8). A row lock shows as a
-- non-zero xmax on the tuple, which is how the two lock rules are seen from one session. Fictitious personas; rolled back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(24);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement as a persona (aal2 for staff): its result as jsonb, or {state, message} when it raises. The caller
-- is the owner again afterwards.
create function pg_temp.run_as(p_code text, p_sql text) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
    v := jsonb_build_object('state', v_state, 'message', v_message);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- 1. L2: the contests' staff reads, for a staff member who is a party.
create function pg_temp.get(p_code text) returns jsonb
language sql as $$
  select pg_temp.run_as(p_code, $q$select public.admin_get_dispute('a3800000-0000-4000-8000-0000000000d1')$q$)
$$;
create function pg_temp.listed(p_code text) returns boolean
language sql as $$
  select coalesce(bool_or(r ->> 'id' = 'a3800000-0000-4000-8000-0000000000d1'), false)
  from jsonb_array_elements(pg_temp.run_as(p_code, 'select public.admin_list_disputes()') -> 'rows') as r
$$;
create function pg_temp.views(p_code text) returns bigint
language sql as $$
  select count(*) from private.audit_log as a where a.action = 'dispute.view' and a.actor_id = pg_temp.uid(p_code)
$$;

create function pg_temp.party(p_code text, p_trip uuid) returns boolean
language plpgsql as $$
declare
  v boolean;
begin
  execute format('select private.is_dispute_party(%L, null, null, %L)', pg_temp.uid(p_code), p_trip) into v;
  return v;
exception when undefined_function then
  return null;
end;
$$;

select is(pg_temp.get('MOD') ->> 'id', 'a3800000-0000-4000-8000-0000000000d1', 'L2: a moderator who is no party reads the contest');
select ok(pg_temp.listed('MOD'), 'L2: and sees it in the queue');
select has_function('private', 'is_dispute_party', array['uuid', 'uuid', 'uuid', 'uuid'], 'L2: the party rule is one private helper');
select ok(to_regprocedure('private.is_dispute_party(uuid, uuid, uuid, uuid)') is not null
  and not has_function_privilege('authenticated', 'private.is_dispute_party(uuid, uuid, uuid, uuid)', 'execute'),
  'L2: the helper is owner-only');

set local session_replication_role = replica;
update public.disputes set opened_by = pg_temp.uid('MOD') where id = 'a3800000-0000-4000-8000-0000000000d1';
set local session_replication_role = origin;
select is(pg_temp.views('MOD'), 1::bigint, 'L2: one dispute.view row so far (the first read)');
select is(pg_temp.get('MOD') ->> 'message', 'not_found', 'L2: the contester gets not_found');
select ok(not pg_temp.listed('MOD'), 'L2: and the queue leaves the contest out');
select is(pg_temp.views('MOD'), 1::bigint, 'L2: the refused read writes no audit row');
select is(pg_temp.get('ADM') ->> 'id', 'a3800000-0000-4000-8000-0000000000d1', 'L2: an admin who is no party still reads it');

set local session_replication_role = replica;
update public.disputes set opened_by = pg_temp.uid('U-ACC'), against_user_id = pg_temp.uid('MOD')
  where id = 'a3800000-0000-4000-8000-0000000000d1';
set local session_replication_role = origin;
select is(pg_temp.get('MOD') ->> 'message', 'not_found', 'L2: the other side gets not_found');
select ok(not pg_temp.listed('MOD'), 'L2: and the queue leaves the contest out for the other side too');

select is(pg_temp.party('U-DRV', 'a2800000-0000-4000-8000-000000000001'), true,
  'L2: the trip''s driver is a party');
select is(pg_temp.party('U-ACC', 'a2800000-0000-4000-8000-000000000001'), true,
  'L2: a passenger of the trip is a party');
select is(pg_temp.party('MOD', 'a2800000-0000-4000-8000-000000000001'), false,
  'L2: another member is not');

-- 2. L4: a number the database cannot hold is invalid_input.
select is(pg_temp.run_as('U-DRV', $q$select public.update_trip('a2800000-0000-4000-8000-000000000001',
  (select edit_seq from public.trips where id = 'a2800000-0000-4000-8000-000000000001'),
  '{"pin": {"lat": 1e400, "lng": 35.6}}')$q$) ->> 'message', 'invalid_input', 'L4: a latitude past double range');
select is(pg_temp.run_as('U-DRV', $q$select public.update_trip('a2800000-0000-4000-8000-000000000001',
  (select edit_seq from public.trips where id = 'a2800000-0000-4000-8000-000000000001'),
  '{"pin": {"lat": 33.9, "lng": 1e-400}}')$q$) ->> 'message', 'invalid_input', 'L4: a longitude below double range');

-- 3. L8: the grant takes the same lock on the admin rows as the revoke.
select is((select count(*) from public.user_roles as r where r.role = 'admin' and r.xmax::text::bigint <> 0), 0::bigint,
  'L8: before the grant no admin row is locked');
select is(pg_temp.run_as('ADM', format($q$select public.admin_grant_role(%L, 'moderator', 'moderation duty for the audit')$q$,
  pg_temp.uid('U-UNR'))) ->> 'role', 'moderator', 'L8: an admin still grants');
select ok((select count(*) > 0 and bool_and(r.xmax::text::bigint <> 0) from public.user_roles as r where r.role = 'admin'),
  'L8: the grant locked every admin row');

-- The re-check under the lock: private.require_reason runs before it, so a stand-in that revokes the caller's admin
-- role (as a revoke that committed meanwhile would) must end the grant with forbidden, and nothing is granted.
create or replace function private.require_reason(p_reason text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.user_roles as r using tests.personas as p where p.code = 'ADM' and r.user_id = p.user_id and r.role = 'admin';
  return p_reason;
end;
$$;
select is(pg_temp.run_as('ADM', format($q$select public.admin_grant_role(%L, 'moderator', 'a second grant after a revoke')$q$,
  pg_temp.uid('U-BLK'))) ->> 'message', 'forbidden', 'L8: a grant whose admin was revoked meanwhile is refused');
select is((select count(*) from public.user_roles as r where r.user_id = pg_temp.uid('U-BLK')), 0::bigint,
  'L8: and nothing was granted');

-- 4. L9: a blocked caller is answered before the driver's trip is locked (U-DRV blocks U-BLK).
create temp table pg_temp.before as
  select t.xmax::text::bigint as x from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000002';
select is(pg_temp.run_as('U-BLK', $q$select public.create_ride_request('a2800000-0000-4000-8000-000000000002',
  33.9708, 35.6176, 'Jounieh highway exit')$q$) ->> 'message', 'not_found', 'L9: a blocked member gets not_found');
select is((select t.xmax::text::bigint from public.trips as t where t.id = 'a2800000-0000-4000-8000-000000000002'),
  (select x from pg_temp.before), 'L9: and the trip row was never locked');
select is((select count(*) from public.ride_requests as r where r.passenger_id = pg_temp.uid('U-BLK')), 0::bigint,
  'L9: no request was written');

select * from finish();
rollback;
