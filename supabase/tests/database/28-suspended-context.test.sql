-- B31, issue #203 (design 03 §3.17, DL-19 (j); 02 §5.3; 08 §6.3, §6.4): a member whose suspension is running is
-- out of every ride context, as a subject too. While U-DRV is suspended, U-REQ's pending request RQ1 on T1 no
-- longer reaches U-DRV's name through profiles_select or get_person_card, and the other way round; get_trip and the
-- boxes already hide it (25-request-reads). A suspension that has ended reads active again (03 §1.2), so the
-- context comes back. Branch (2), a conversation (B35), ends the same way. Fictitious people only; everything rolls
-- back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(19);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one read as a persona and returns its single value as text ('<null>' for none, the SQLSTATE on an error).
create function pg_temp.read_as(p_code text, p_sql text) returns text
language plpgsql as $$
declare
  v text;
  v_state text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
    raise exception using errcode = 'P0099', message = coalesce(v, '<null>');
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v = message_text;
    when others then
      get stacked diagnostics v_state = returned_sqlstate;
      v := v_state;
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

create function pg_temp.suspend(p_code text, p_until timestamptz) returns void
language sql as $$
  update public.profile_private set account_status = 'suspended', suspended_until = p_until
  where user_id = pg_temp.uid(p_code)
$$;

create function pg_temp.restore(p_code text) returns void
language sql as $$
  update public.profile_private set account_status = 'active', suspended_until = null where user_id = pg_temp.uid(p_code)
$$;

create function pg_temp.name_of(p_viewer text, p_subject text) returns text
language sql as $$
  select pg_temp.read_as(p_viewer, format('select first_name || '' '' || last_name from public.profiles where id = %L',
    pg_temp.uid(p_subject)))
$$;

create function pg_temp.card_of(p_viewer text, p_subject text) returns text
language sql as $$
  select pg_temp.read_as(p_viewer, format('select public.get_person_card(%L) ->> ''first_name''', pg_temp.uid(p_subject)))
$$;

-- 1. Control: RQ1 is pending, so U-REQ and U-DRV read each other's name and card (branch (1), 02 §5.3).
update public.ride_requests set status = 'pending', expires_at = now() + interval '1 hour', decided_at = null
where id = 'a3100000-0000-4000-8000-000000000001';
select ok(private.in_ride_context(pg_temp.uid('U-REQ'), pg_temp.uid('U-DRV')), 'control: U-REQ and U-DRV share a ride context');
select is(pg_temp.name_of('U-REQ', 'U-DRV'), (select p.first_name || ' ' || p.last_name from public.profiles as p
  where p.id = pg_temp.uid('U-DRV')), 'control: U-REQ reads U-DRV''s full name');
select is(pg_temp.card_of('U-REQ', 'U-DRV'), (select p.first_name from public.profiles as p where p.id = pg_temp.uid('U-DRV')),
  'control: and gets U-DRV''s person card');

-- 2. U-DRV suspended (#203): out of U-REQ's ride context, so no name and no card, though RQ1 is still pending.
select pg_temp.suspend('U-DRV', now() + interval '1 day');
select ok(not private.in_ride_context(pg_temp.uid('U-REQ'), pg_temp.uid('U-DRV')),
  'a suspended subject is outside every ride context (DL-19 (j))');
select is(pg_temp.name_of('U-REQ', 'U-DRV'), '<null>', 'U-REQ reads no row of the suspended driver''s profile');
select is(pg_temp.card_of('U-REQ', 'U-DRV'), 'PT404', 'and gets not_found for the person card, as for any stranger');
select is(pg_temp.read_as('U-REQ', 'select public.get_trip(''a2800000-0000-4000-8000-000000000001'') -> ''driver'''), 'null',
  'get_trip still gives no driver object');
select is((select r.status::text from public.ride_requests as r where r.id = 'a3100000-0000-4000-8000-000000000001'), 'pending',
  'RQ1 itself is untouched (its closing is RQ-6, B40)');

-- 3. The other way round: a suspended requester's name leaves the driver's reads.
select pg_temp.restore('U-DRV');
select pg_temp.suspend('U-REQ', now() + interval '1 day');
select is(pg_temp.name_of('U-DRV', 'U-REQ'), '<null>', 'U-DRV reads no row of the suspended requester''s profile');
select is(pg_temp.card_of('U-DRV', 'U-REQ'), 'PT404', 'nor its person card');

-- 4. A suspension that has ended reads active (03 §1.2, private.is_active_member): the context is back.
select pg_temp.suspend('U-REQ', now() - interval '1 minute');
select ok(private.in_ride_context(pg_temp.uid('U-DRV'), pg_temp.uid('U-REQ')), 'an ended suspension no longer counts');
select is(pg_temp.card_of('U-DRV', 'U-REQ'), (select p.first_name from public.profiles as p where p.id = pg_temp.uid('U-REQ')),
  'and U-DRV gets the card again');
select pg_temp.restore('U-REQ');

-- 5. Self stays: a suspended member still matches its own context (the profile and card rules decide the rest).
select pg_temp.suspend('U-DRV', now() + interval '1 day');
select ok(private.in_ride_context(pg_temp.uid('U-DRV'), pg_temp.uid('U-DRV')), 'self is always in its own context');
select ok(not private.in_ride_context(pg_temp.uid('U-DRV'), pg_temp.uid('U-REQ')),
  'a suspended viewer has none (unchanged, DM-8)');
select pg_temp.restore('U-DRV');

-- 6. Branch (2), a conversation (B35): U-DRV and U-ACC share C1, so they read each other's name until U-ACC is
-- suspended; then U-ACC is out of U-DRV's context too.
select ok(private.in_ride_context(pg_temp.uid('U-DRV'), pg_temp.uid('U-ACC')), 'control: C1 puts U-DRV and U-ACC in one context');
select is(pg_temp.name_of('U-DRV', 'U-ACC'), (select p.first_name || ' ' || p.last_name from public.profiles as p
  where p.id = pg_temp.uid('U-ACC')), 'control: U-DRV reads U-ACC''s full name through C1');
select pg_temp.suspend('U-ACC', now() + interval '1 day');
select ok(not private.in_ride_context(pg_temp.uid('U-DRV'), pg_temp.uid('U-ACC')),
  'a suspended subject is out of the conversation branch too');
select is(pg_temp.name_of('U-DRV', 'U-ACC'), '<null>', 'U-DRV reads no row of the suspended passenger''s profile');
select is(pg_temp.card_of('U-DRV', 'U-ACC'), 'PT404', 'nor its person card');
select pg_temp.restore('U-ACC');

select * from finish();
rollback;
