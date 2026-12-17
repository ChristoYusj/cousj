-- B39 report tests added after the 17 Dec 2026 mutation run (audits/mutation-17dec.md, items 9 to 12 and 14), second
-- part: the input checks of public.create_report with the field and the rule each refusal names, the faculty of the
-- snapshot, the repeat of a message report with and without the yes to the conversation, the sender labels, the one
-- notification.created broadcast, and the three helpers private.report_context, private.trip_reportable and
-- private.can_report (a banned or deleting member is out of every context, each status on its own). Test-only: no
-- function changes. Fictitious people and public corners only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(69);
set local search_path = "$user", public, extensions;
update public.app_settings set value = '100' where key = 'limits.reports_per_day';

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- create_report as a persona: {"ok": response} or {state, message, detail}. Kept unless p_keep is false.
create function pg_temp.report(p_code text, p_kind text, p_target text, p_category text default 'other',
  p_source text default 'profile', p_note text default null, p_incl boolean default false, p_keep boolean default true)
returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    v := jsonb_build_object('ok', public.create_report(p_kind, p_target, p_category, p_source, p_note, p_incl, null));
    if not p_keep then
      raise exception using errcode = 'P0099', message = 'rollback', detail = v::text;
    end if;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := v_detail::jsonb;
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
      v := jsonb_build_object('state', v_state, 'message', v_message, 'detail', v_detail::jsonb);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- The outcome in one word: 'ok', or '<message>:<field>:<rule>' (the rule is '-' when the error has none).
create function pg_temp.why(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok'
    else (p ->> 'message') || ':' || coalesce(p #>> '{detail,field}', '-') || ':' || coalesce(p #>> '{detail,rule}', '-') end
$$;

create function pg_temp.id_of(p jsonb) returns uuid
language sql immutable as $$
  select (p #>> '{ok,report_id}')::uuid
$$;

create function pg_temp.row_of(p jsonb) returns public.reports
language sql stable as $$
  select r from public.reports as r where r.id = (p #>> '{ok,report_id}')::uuid
$$;

-- Item 9. The inputs and the rule each refusal names (03 §4.9): the kind, the category, the source, the id.
select is(pg_temp.why(pg_temp.report('U-ACC', null, pg_temp.uid('U-DRV')::text, p_keep => false)), 'invalid_input:target_kind:enum',
  'a null target kind: enum');
select is(pg_temp.why(pg_temp.report('U-ACC', 'person', pg_temp.uid('U-DRV')::text, p_keep => false)), 'invalid_input:target_kind:enum',
  'an unknown target kind: enum');
select is(pg_temp.why(pg_temp.report('U-ACC', 'rating', gen_random_uuid()::text, p_keep => false)), 'invalid_input:target_kind:not_available',
  'a rating report: not_available (X4 waits), not just refused');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, null, p_keep => false)), 'invalid_input:category:enum',
  'a null category: enum');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'rude', p_keep => false)), 'invalid_input:category:enum',
  'an unknown category: enum');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'other', null, p_keep => false)), 'invalid_input:source:enum',
  'a null source: enum');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'other', 'menu', p_keep => false)), 'invalid_input:source:enum',
  'an unknown source: enum');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'other', 'urgence', p_keep => false)),
  'invalid_input:source:not_available', 'the urgence source while its flag is off: not_available');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'other', 'rating', p_keep => false)),
  'invalid_input:source:not_available', 'the rating source while its flag is off: not_available');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', 'not-a-uuid', p_keep => false)), 'invalid_input:target_id:format',
  'a member id that is no uuid: format, not a raw 22P02');
select is(pg_temp.why(pg_temp.report('U-ACC', 'trip', 'not-a-uuid', p_keep => false)), 'invalid_input:target_id:format',
  'a trip id that is no uuid: format');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', null, p_keep => false)), 'invalid_input:target_id:format', 'a null member id: format');
select is(pg_temp.why(pg_temp.report('U-ACC', 'trip', null, p_keep => false)), 'invalid_input:target_id:format', 'a null trip id: format');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text || '0', p_keep => false)), 'invalid_input:target_id:format',
  'a uuid with a character too many: format');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', replace(pg_temp.uid('U-DRV')::text, '-', ''), p_keep => false)),
  'invalid_input:target_id:format', 'a uuid without its dashes: format');
select is(pg_temp.why(pg_temp.report('U-ACC', 'message', null, p_keep => false)), 'invalid_input:target_id:format', 'a null message id: format');
select is(pg_temp.why(pg_temp.report('U-ACC', 'message', '', p_keep => false)), 'invalid_input:target_id:format', 'an empty message id: format');
select is(pg_temp.why(pg_temp.report('U-ACC', 'message', '12a', p_keep => false)), 'invalid_input:target_id:format', 'a message id with a letter: format');
select is(pg_temp.why(pg_temp.report('U-ACC', 'message', '1234567890123456789', p_keep => false)), 'invalid_input:target_id:format',
  'a message id of 19 digits: format (it would overflow a bigint)');
select is(pg_temp.why(pg_temp.report('U-ACC', 'message', '999999999999999999', p_keep => false)), 'not_found:target_id:-',
  'a message id of 18 digits is well formed: not_found');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', upper(pg_temp.uid('U-DRV')::text), p_keep => false)), 'ok',
  'an upper-case uuid is a uuid');
select is(pg_temp.why(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'other', 'chat', p_keep => false)), 'ok',
  'and a well formed report is answered');

-- Item 10. The faculty is in the snapshot only for what the reporter saw on a person card (round 1, L3b): a member or a message
-- report, a trip report by a booked rider. A prospect reporting a trip captures none. U-DRV has a faculty here.
update public.profiles set faculty_code = (select f.code from public.faculties as f order by f.code limit 1)
  where id = pg_temp.uid('U-DRV');
create temp table fa1 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'spam') as v;
select is((select x.evidence #>> '{target,faculty}' from fa1, pg_temp.row_of(fa1.v) as x), (select f.name from public.faculties as f
  order by f.code limit 1), 'a member report captures the target''s faculty');
create temp table fa2 as select pg_temp.report('U-ACC', 'message',
  (select id::text from public.messages where body = 'Hi, I will be at the roundabout at 07:41.'), 'spam', 'chat') as v;
select is((select x.evidence #>> '{target,faculty}' from fa2, pg_temp.row_of(fa2.v) as x), (select f.name from public.faculties as f
  order by f.code limit 1), 'a message report captures it too');
create temp table fa3 as select pg_temp.report('U-ACC', 'trip', 'a2800000-0000-4000-8000-000000000001', 'spam', 'trip') as v;
select is((select row(x.booking_id is not null, x.evidence #>> '{target,faculty}' is not null)::text from fa3, pg_temp.row_of(fa3.v) as x),
  '(t,t)', 'a trip report by a booked rider captures it');
create temp table fa4 as select pg_temp.report('U-UNR', 'trip', 'a2800000-0000-4000-8000-000000000002', 'spam', 'trip') as v;
select is((select row(x.booking_id is null, x.evidence -> 'target' ? 'faculty', x.evidence #> '{target,faculty}')::text
  from fa4, pg_temp.row_of(fa4.v) as x), '(t,t,null)', 'a prospect reporting a trip has the faculty key, with no value');

-- Item 12 (first part). The sender labels are target, reporter and other: a system message has no sender, so it reads other.
insert into public.messages (conversation_id, sender_id, kind, body)
values ('a3500000-0000-4000-8000-000000000001', null, 'system', 'This conversation was moved.');
create temp table sl1 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'harassment', 'chat', null, true) as v;
select is((select string_agg(m ->> 'sender', ',' order by (m ->> 'id')::bigint) from sl1, pg_temp.row_of(sl1.v) as x,
    jsonb_array_elements(x.evidence -> 'messages') as m), 'target,reporter,reporter,other',
  'the thread''s four messages: the target, the reporter twice, and the system message labelled other');
create temp table sl2 as select pg_temp.report('U-DRV', 'member', pg_temp.uid('U-ACC')::text, 'harassment', 'chat', null, true) as v;
select is((select string_agg(m ->> 'sender', ',' order by (m ->> 'id')::bigint) from sl2, pg_temp.row_of(sl2.v) as x,
    jsonb_array_elements(x.evidence -> 'messages') as m), 'reporter,target,target,other',
  'the driver reporting the passenger: the labels turn round with the roles');

-- Item 12 (second part). One notification.created broadcast per new report, none for a repeat.
create function pg_temp.broadcasts(p_code text) returns bigint
language sql as $$
  select count(*) from realtime.messages as m where m.topic = 'user:' || pg_temp.uid(p_code) and m.event = 'notification.created'
$$;
create temp table bc0 as select pg_temp.broadcasts('U-ACC') as n;
create temp table bc1 as select pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'payment') as v;
select is((select pg_temp.broadcasts('U-ACC') - n from bc0), 1::bigint, 'a new report sends one notification.created broadcast to its reporter');
select is((select count(*)::int from realtime.messages as m
    where m.topic = 'user:' || pg_temp.uid('U-ACC') and m.event = 'notification.created'
      and m.payload ->> 'notification_id' = (select n.id::text from public.notifications as n
        where n.type = 'report.received' and n.ctx ->> 'report_id' = (select pg_temp.id_of(v)::text from bc1))),
  1, 'it names the report.received notification of that report');
select is(pg_temp.id_of(pg_temp.report('U-ACC', 'member', pg_temp.uid('U-DRV')::text, 'payment')), (select pg_temp.id_of(v) from bc1),
  'a repeat returns the open report');
select is((select pg_temp.broadcasts('U-ACC') - n from bc0), 1::bigint, 'and sends no second broadcast');
select is((select count(*)::int from public.notifications as n where n.type = 'report.received' and n.ctx ->> 'report_id' = (select pg_temp.id_of(v)::text from bc1)),
  1, 'nor a second notification');

-- Item 11. A repeat of a message report (03 §3.17): without the yes the thread is not captured, so a repeat dedupes; a repeat
-- that adds the yes to a report that left it out is a new one (the held thread is what the snapshot and the hold need).
create function pg_temp.msg() returns text
language sql stable as $$
  select id::text from public.messages where body = 'Hi, I will be at the roundabout at 07:41.'
$$;
create temp table mr1 as select pg_temp.report('U-ACC', 'message', pg_temp.msg(), 'unsafe_driving', 'chat') as v;
select is((select jsonb_array_length(x.evidence -> 'messages') from mr1, pg_temp.row_of(mr1.v) as x), 1,
  'a message report without the yes captures the message alone');
select is(pg_temp.id_of(pg_temp.report('U-ACC', 'message', pg_temp.msg(), 'unsafe_driving', 'chat', p_keep => false)), (select pg_temp.id_of(v) from mr1),
  'a repeat without the yes returns the open report');
create temp table mr2 as select pg_temp.report('U-ACC', 'message', pg_temp.msg(), 'unsafe_driving', 'chat', null, true) as v;
select is((select row(pg_temp.id_of(mr2.v) <> pg_temp.id_of(mr1.v), jsonb_array_length(x.evidence -> 'messages') > 1)::text
  from mr1, mr2, pg_temp.row_of(mr2.v) as x), '(t,t)',
  'a repeat that adds the yes is a new report that captures the thread (neighbours exist)');
select is(pg_temp.id_of(pg_temp.report('U-ACC', 'message', pg_temp.msg(), 'unsafe_driving', 'chat', null, true, false)), (select pg_temp.id_of(v) from mr2),
  'and a second repeat with the yes returns that report');
-- With no neighbour left to capture, the yes adds nothing: every other message of the thread is removed (hidden).
update public.messages set hidden_at = now() where conversation_id = 'a3500000-0000-4000-8000-000000000001' and id <> pg_temp.msg()::bigint;
create temp table mr3 as select pg_temp.report('U-ACC', 'message', pg_temp.msg(), 'payment', 'chat') as v;
select is(pg_temp.id_of(pg_temp.report('U-ACC', 'message', pg_temp.msg(), 'payment', 'chat', null, true, false)), (select pg_temp.id_of(v) from mr3),
  'when the thread holds no other visible message, a repeat with the yes still dedupes');
select is((select jsonb_array_length(x.evidence -> 'messages') from mr3, pg_temp.row_of(mr3.v) as x), 1, 'the report holds the one message');
update public.messages set hidden_at = null where conversation_id = 'a3500000-0000-4000-8000-000000000001';

-- Item 14. The helpers, called as the owner. The base case first: U-ACC and U-DRV have met (a thread), so U-ACC may report U-DRV.
select is(private.report_context(pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV')), true, 'report_context: a pair with history');
select is(private.report_context(pg_temp.uid('U-ACC'), pg_temp.uid('U-ACC')), false, 'report_context: nobody reports itself');
select is(private.report_context(null, pg_temp.uid('U-DRV')), false, 'report_context: a null viewer is false');
select is(private.report_context(pg_temp.uid('U-ACC'), null), false, 'report_context: a null subject is false');
select is(private.report_context(pg_temp.uid('U-UNR'), pg_temp.uid('U-DRV')), false, 'report_context: no history is false');
update public.profile_private set account_status = 'banned', suspended_until = null where user_id = pg_temp.uid('U-DRV');
select is(private.report_context(pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV')), false, 'report_context: a banned subject is out');
update public.profile_private set account_status = 'deleting', suspended_until = null where user_id = pg_temp.uid('U-DRV');
select is(private.report_context(pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV')), false, 'report_context: a deleting subject is out');
update public.profile_private set account_status = 'suspended', suspended_until = now() + interval '7 days' where user_id = pg_temp.uid('U-DRV');
select is(private.report_context(pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV')), true, 'report_context: a suspended subject can be reported');
update public.profile_private set account_status = 'active', suspended_until = null where user_id = pg_temp.uid('U-DRV');
update public.profile_private set account_status = 'suspended', suspended_until = now() + interval '7 days' where user_id = pg_temp.uid('U-ACC');
select is(private.report_context(pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV')), true, 'report_context: a suspended viewer may report (17 Dec)');
update public.profile_private set account_status = 'banned', suspended_until = null where user_id = pg_temp.uid('U-ACC');
select is(private.report_context(pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV')), false, 'report_context: a banned viewer may not');
update public.profile_private set account_status = 'deleting', suspended_until = null where user_id = pg_temp.uid('U-ACC');
select is(private.report_context(pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV')), false, 'report_context: a deleting viewer may not');
update public.profile_private set account_status = 'active', suspended_until = null, onboarded_at = null where user_id = pg_temp.uid('U-ACC');
select is(private.report_context(pg_temp.uid('U-ACC'), pg_temp.uid('U-DRV')), false, 'report_context: a viewer before first run may not');
update public.profile_private set onboarded_at = now() where user_id = pg_temp.uid('U-ACC');

-- trip_reportable: U-ACC holds a seat on T1 (a booking); U-UNR is a prospect of T2 (scheduled, in search); U-DRV drives both.
select is(private.trip_reportable(pg_temp.uid('U-ACC'), 'a2800000-0000-4000-8000-000000000001'), true, 'trip_reportable: a booked rider');
select is(private.trip_reportable(pg_temp.uid('U-UNR'), 'a2800000-0000-4000-8000-000000000002'), true, 'trip_reportable: a prospect of a scheduled trip');
select is(private.trip_reportable(null, 'a2800000-0000-4000-8000-000000000001'), false, 'trip_reportable: a null viewer is false');
select is(private.trip_reportable(pg_temp.uid('U-ACC'), gen_random_uuid()), false, 'trip_reportable: an unknown trip is false');
select is(private.trip_reportable(pg_temp.uid('U-DRV'), 'a2800000-0000-4000-8000-000000000001'), false, 'trip_reportable: never one''s own trip');
update public.profile_private set account_status = 'banned', suspended_until = null where user_id = pg_temp.uid('U-DRV');
select is(private.trip_reportable(pg_temp.uid('U-ACC'), 'a2800000-0000-4000-8000-000000000001'), false, 'trip_reportable: a banned driver is out');
update public.profile_private set account_status = 'deleting', suspended_until = null where user_id = pg_temp.uid('U-DRV');
select is(private.trip_reportable(pg_temp.uid('U-ACC'), 'a2800000-0000-4000-8000-000000000001'), false, 'trip_reportable: a deleting driver is out');
update public.profile_private set account_status = 'suspended', suspended_until = now() + interval '7 days' where user_id = pg_temp.uid('U-DRV');
select is(private.trip_reportable(pg_temp.uid('U-ACC'), 'a2800000-0000-4000-8000-000000000001'), true,
  'trip_reportable: a suspended driver can be reported by a rider who holds a seat');
select is(private.trip_reportable(pg_temp.uid('U-UNR'), 'a2800000-0000-4000-8000-000000000002'), false,
  'but a prospect no longer finds a suspended driver in search, so cannot report the trip');
update public.profile_private set account_status = 'active', suspended_until = null where user_id = pg_temp.uid('U-DRV');
insert into public.blocks (blocker_id, blocked_id) values (pg_temp.uid('U-DRV'), pg_temp.uid('U-UNR'));
select is(private.trip_reportable(pg_temp.uid('U-UNR'), 'a2800000-0000-4000-8000-000000000002'), false,
  'trip_reportable: a prospect the driver blocked does not see the trip, so cannot report it');
select is(private.trip_reportable(pg_temp.uid('U-ACC'), 'a2800000-0000-4000-8000-000000000001'), true,
  'while a rider who holds a seat still may');
update public.profile_private set account_status = 'banned', suspended_until = null where user_id = pg_temp.uid('U-ACC');
select is(private.trip_reportable(pg_temp.uid('U-ACC'), 'a2800000-0000-4000-8000-000000000001'), false, 'trip_reportable: a banned viewer may not');
update public.profile_private set account_status = 'active', suspended_until = null where user_id = pg_temp.uid('U-ACC');
select is(private.can_report(pg_temp.uid('U-ACC')), true, 'can_report: an active onboarded member');
select is(private.can_report(null), false, 'can_report: a null caller');

-- Item 12 (third part). The rate window is one Beirut day (08 §14): its counter is the 86400-second bucket that starts at
-- Beirut midnight, and a report over limits.reports_per_day is refused with the seconds left until the next midnight.
update public.app_settings set value = '1' where key = 'limits.reports_per_day';
create temp table rl1 as select pg_temp.report('U-REQ', 'member', pg_temp.uid('U-DRV')::text, 'fake_identity') as v;
create temp table rl2 as select pg_temp.report('U-REQ', 'member', pg_temp.uid('U-DRV')::text, 'discrimination') as v;
select is((select pg_temp.why(rl1.v) from rl1), 'ok', 'the first report of the day within a limit of one');
select is((select row(rl2.v ->> 'state', rl2.v ->> 'message', rl2.v #>> '{detail,limit}')::text from rl2), '(PT429,rate_limited,1)',
  'the second is refused: rate_limited, with the limit');
select is((select (rl2.v #>> '{detail,retry_after_s}')::int from rl2),
  ceil(extract(epoch from (date_trunc('day', now() at time zone 'Asia/Beirut') + interval '1 day') at time zone 'Asia/Beirut' - now()))::int,
  'and the seconds left to the next Beirut midnight');
select is((select row(c.action, c.window_start, c.hits)::text from private.rate_limit_counters as c
    where c.subject = pg_temp.uid('U-REQ')::text and c.action like 'create_report@%'),
  row('create_report@86400', date_trunc('day', now() at time zone 'Asia/Beirut') at time zone 'Asia/Beirut', 1)::text,
  'the counter is the one-day bucket from Beirut midnight, one hit (the refused call left none)');

select * from finish();
rollback;
