-- B39 follow-ups (the student's card of 15 Dec; decided by Claude, decisions log): a SUSPENDED member may report, a
-- BANNED or deleting one stays refused (03 §4.9, 02 §5.3); report_category gains `charter` (so "Didn't respect the
-- charter" stops using `other`, 05 M62); list_my_reports still carries no outcome category (02 §6.7.2's grant).
-- Fictitious people and public corners only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(21);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement as the owner in a subtransaction that is always rolled back: 'ok', or the SQLSTATE.
create function pg_temp.state(p_sql text) returns text
language plpgsql as $$
declare
  v_state text;
begin
  begin
    execute p_sql;
    raise exception using errcode = 'P0U01', message = 'undo';
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
  end;
  return case when v_state = 'P0U01' then 'ok' else v_state end;
end;
$$;

-- create_report as a persona: {"ok": response} or {state, message}. Kept unless p_keep is false.
create function pg_temp.report(p_code text, p_kind text, p_target text, p_category text default 'other',
  p_source text default 'profile', p_note text default null, p_incl boolean default false, p_key uuid default null,
  p_keep boolean default true) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    v := jsonb_build_object('ok', public.create_report(p_kind, p_target, p_category, p_source, p_note, p_incl, p_key));
    if not p_keep then
      raise exception using errcode = 'P0099', message = 'rollback', detail = v::text;
    end if;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := v_detail::jsonb;
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text;
      v := jsonb_build_object('state', v_state, 'message', v_message);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- The outcome in one word: 'ok', or the error's message.
create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok' else p ->> 'message' end
$$;

-- The report a response names.
create function pg_temp.row_of(p jsonb) returns public.reports
language sql stable as $$
  select r from public.reports as r where r.id = (p #>> '{ok,report_id}')::uuid
$$;

-- One read as a persona, its single value as text (or the SQLSTATE when refused); rolled back.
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
  return v;
end;
$$;


-- 1. report_category: 02's ten values plus `charter`, `other` still last.
select enum_has_labels('public', 'report_category', array['harassment', 'inappropriate_message', 'unsafe_driving',
  'asked_for_cash_or_fare', 'fake_identity', 'discrimination', 'spam', 'low_rating_followup', 'payment', 'charter',
  'other'], 'report_category: 02 §4 plus charter');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'charter', p_keep => false)), 'ok',
  'a report with the category charter is accepted');
create temp table rc as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'charter', 'chat') as v;
select is((select x.category::text from rc, pg_temp.row_of(rc.v) as x), 'charter', 'and stored as charter, not other');
select is(pg_temp.read_as('U-ACC', $q$select e ->> 'category'
  from jsonb_array_elements(public.list_my_reports()) as e where e ->> 'category' = 'charter'$q$), 'charter',
  'list_my_reports lists the category charter');

-- 2. list_my_reports keeps the status columns of 02's grant: still no outcome category (05 M63b is amended).
select is(pg_temp.read_as('U-ACC', $q$select string_agg(distinct k, ',' order by k)
  from jsonb_array_elements(public.list_my_reports()) as e, jsonb_object_keys(e) as k$q$),
  'category,closed_at,created_at,id,source,status,target_kind', 'list_my_reports: still the status columns, no outcome');

-- 3. A suspended member reports (U-ACC is in U-DRV's ride context: C1, RQ1).
update public.profile_private set account_status = 'suspended', suspended_until = now() + interval '7 days'
  where user_id = pg_temp.uid('U-ACC');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment', p_keep => false)), 'ok',
  'a suspended member reports a member of its ride context');
select is(pg_temp.out(pg_temp.report('U-ACC', 'trip',
    (select b.trip_id::text from public.bookings as b where b.passenger_id = pg_temp.uid('U-ACC') limit 1),
    'other', 'trip', p_keep => false)), 'ok', 'a suspended member reports the trip it booked');
select is(pg_temp.out(pg_temp.report('U-ACC', 'message',
    (select m.id::text from public.messages as m join public.conversations as c on c.id = m.conversation_id
      where c.passenger_id = pg_temp.uid('U-ACC') and m.sender_id = pg_temp.uid('U-DRV')
      order by m.id desc limit 1), 'inappropriate_message', 'chat', p_keep => false)), 'ok',
  'a suspended member reports a message of its own thread');
create temp table rs as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'discrimination', 'chat',
  null, true) as v;
select is((select row(x.conversation_id is not null and jsonb_array_length(x.evidence -> 'messages') > 0, c.legal_hold)::text
  from rs, pg_temp.row_of(rs.v) as x join public.conversations as c on c.id = x.conversation_id), '(t,t)',
  'a suspended member reports with the conversation frozen as evidence and held');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-UNR')::text, p_keep => false)), 'not_found',
  'a suspended member still needs a ride context with the target (no directory)');
select is(pg_temp.read_as('U-ACC', format($q$select count(*)::text from jsonb_array_elements(public.list_my_reports()) as e
  where e ->> 'id' = %L$q$, (select v #>> '{ok,report_id}' from rs))), '1',
  'and lists the report it filed while suspended');
-- A suspended member is in no search (08 §13.2): a trip it only saw before is not reportable, its own ride context is.
select is(pg_temp.out(pg_temp.report('U-SUS', 'trip',
    (select t.id::text from public.trips as t where t.status = 'scheduled' and t.driver_id = pg_temp.uid('U-DRV') limit 1),
    'other', 'trip', p_keep => false)), 'not_found', 'a suspended prospect cannot report a trip it could not see in search');
-- The suspension's end does not matter: account_status says suspended until a job clears it.
update public.profile_private set suspended_until = now() - interval '1 day' where user_id = pg_temp.uid('U-ACC');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment', p_keep => false)), 'ok',
  'a suspension past its end, not yet cleared, reports too (also true before: is_active_member allows it)');

-- 4. A banned member is refused, whatever the target (the subject rule's twin, 02 §5.3).
update public.profile_private set account_status = 'banned', suspended_until = null where user_id = pg_temp.uid('U-ACC');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment', p_keep => false)), 'not_found',
  'a banned member cannot report a member');
select is(pg_temp.out(pg_temp.report('U-ACC', 'trip',
    (select b.trip_id::text from public.bookings as b where b.passenger_id = pg_temp.uid('U-ACC') limit 1),
    'other', 'trip', p_keep => false)), 'not_found', 'nor a trip');
select is(pg_temp.out(pg_temp.report('U-ACC', 'message',
    (select m.id::text from public.messages as m join public.conversations as c on c.id = m.conversation_id
      where c.passenger_id = pg_temp.uid('U-ACC') and m.sender_id = pg_temp.uid('U-DRV')
      order by m.id desc limit 1), 'inappropriate_message', 'chat', p_keep => false)), 'not_found', 'nor a message');
select is(pg_temp.out(pg_temp.report('U-BAN', 'trip',
    (select t.id::text from public.trips as t where t.status = 'scheduled' and t.driver_id = pg_temp.uid('U-DRV') limit 1),
    'other', 'trip', p_keep => false)), 'not_found', 'nor a trip seen in search');

-- 5. A member being deleted is refused at the door (03 §1.2), a not-onboarded one finds no context.
update public.profile_private set account_status = 'deleting', suspended_until = null where user_id = pg_temp.uid('U-ACC');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment', p_keep => false)),
  'account_inactive', 'a member being deleted: account_inactive');
update public.profile_private set account_status = 'active', onboarded_at = null where user_id = pg_temp.uid('U-ACC');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, p_keep => false)), 'not_found',
  'a member with a ride context but no finished first run: not_found');
update public.profile_private set onboarded_at = now() where user_id = pg_temp.uid('U-ACC');

-- 6. The subject side is unchanged: a suspended SUBJECT is still reportable, a banned or deleting one is not.
update public.profile_private set account_status = 'active', suspended_until = null where user_id = pg_temp.uid('U-ACC');
update public.profile_private set account_status = 'suspended', suspended_until = now() + interval '7 days'
  where user_id = pg_temp.uid('U-DRV');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment', p_keep => false)), 'ok',
  'a suspended member is still reportable');
update public.profile_private set account_status = 'banned', suspended_until = null where user_id = pg_temp.uid('U-DRV');
select is(pg_temp.out(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment', p_keep => false)), 'not_found',
  'a banned member is not (02 §5.3)');

select * from finish();
rollback;
