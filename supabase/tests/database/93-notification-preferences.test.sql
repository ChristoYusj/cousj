-- B93 (X7, the per-type notification settings; docs/design/review-log.md X7-4; 05 M65; 03 §3.20): the member's
-- switches in public.notification_preferences, read and set through get_notification_preferences and
-- set_notification_preferences, and private.emit skipping only the push of a muted event type: the inbox row is
-- always written (B93 Done when: "each setting suppresses exactly its push type and never the inbox row"). The
-- switches key by event type, not by generic push key, and some events are never muted. All of it only while
-- features.notification_preferences is on. Who may execute what is the generated matrix (supabase/tests/rpc/).
-- Fictitious people only (the personas of 08 §7.1); everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(33);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$ select p.user_id from tests.personas as p where p.code = p_code $$;

-- One statement as a persona: its result, or {state, message, detail} when it raises. The owner again afterwards.
create function pg_temp.run_as(p_code text, p_sql text) returns jsonb
language plpgsql
as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
    v := jsonb_build_object('state', v_state, 'message', v_message,
      'detail', case when v_detail ~ '^\s*\{' then v_detail::jsonb end);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- An event to U-ACC from no actor (a job), keyed p_key: whether it reached the inbox and the outbox.
create function pg_temp.sent(p_event text, p_key text) returns text
language plpgsql
as $$
begin
  perform private.emit(p_event, pg_temp.uid('U-ACC'), '{}', p_key);
  return (select count(*) from public.notifications as n where n.dedupe_key = p_key)::text || ' inbox, '
    || (select count(*) from private.notification_outbox as o where o.dedupe_key = p_key)::text || ' push';
end;
$$;

create function pg_temp.flag(p_on boolean) returns void
language sql as $$
  update public.app_settings set value = to_jsonb(p_on) where key = 'features.notification_preferences'
$$;

insert into public.push_tokens (user_id, token, platform, app_version)
values (pg_temp.uid('U-ACC'), 'ExponentPushToken[b93-u-acc]', 'android', '1.0.0');

-- 1. The flag is off: the switches read as all on, and nothing can be set.
select is(pg_temp.run_as('U-ACC', 'select public.get_notification_preferences()'),
  '{"requests": true, "trip_changes": true, "reminders": true, "messages": true, "saved_rides": true, "wallet": true}',
  'with no row, every switch reads on (all on by default, X7-4)');
select is(pg_temp.run_as('U-ACC', 'select public.set_notification_preferences(p_messages => false)') -> 'detail',
  '{"field": "notification_preferences", "rule": "not_available"}',
  'while features.notification_preferences is off, nothing can be set');
select is((select count(*)::int from public.notification_preferences as n where n.member_id = pg_temp.uid('U-ACC')), 0,
  'and no row was written');

-- 2. On: a switch is set, the others stay; a null leaves a switch as it was.
select pg_temp.flag(true);
select is(pg_temp.run_as('U-ACC', 'select public.set_notification_preferences(p_messages => false)'),
  '{"requests": true, "trip_changes": true, "reminders": true, "messages": false, "saved_rides": true, "wallet": true}',
  'Messages off; the set returns every switch');
select is(pg_temp.run_as('U-ACC', 'select public.set_notification_preferences(p_reminders => false, p_messages => null)'),
  '{"requests": true, "trip_changes": true, "reminders": false, "messages": false, "saved_rides": true, "wallet": true}',
  'Reminders off too; a null leaves Messages as it was');
select is(pg_temp.run_as('U-ACC', 'select public.get_notification_preferences()') ->> 'messages', 'false',
  'the get reads the stored switches');
select is(pg_temp.run_as('U-DRV', 'select public.get_notification_preferences()') ->> 'messages', 'true',
  'another member''s switches are their own');

-- 3. A muted switch drops the push, never the inbox row.
select is(pg_temp.sent('message.new', 'b93:msg'), '1 inbox, 0 push', 'Messages off: message.new reaches the inbox, not the phone');
select is(pg_temp.sent('reminder.t15', 'b93:t15'), '1 inbox, 0 push', 'Reminders off: reminder.t15 likewise');
select is(pg_temp.sent('rating.requested', 'b93:rating'), '1 inbox, 0 push', 'rating.requested is a reminder');
select is(pg_temp.sent('request.created', 'b93:req'), '1 inbox, 1 push', 'Requests still on: request.created pushes');

-- 4. Keyed by event type, not by the generic key some types share (push.trip_update).
select pg_temp.run_as('U-ACC', 'select public.set_notification_preferences(p_trip_changes => false)');
select is(pg_temp.sent('trip.cancelled', 'b93:cxl'), '1 inbox, 0 push', 'Trip changes off: trip.cancelled is muted');
select is(pg_temp.sent('request.accepted', 'b93:acc'), '1 inbox, 0 push', 'request.accepted is a trip change');
select is(pg_temp.sent('saved_search.match', 'b93:saved'), '1 inbox, 1 push',
  'saved_search.match shares push.trip_update but follows Saved rides, which is on');
select is(pg_temp.sent('trip.security_cancelled', 'b93:sec'), '1 inbox, 1 push',
  'trip.security_cancelled is never muted, though it shares push.trip_update');
select pg_temp.run_as('U-ACC', 'select public.set_notification_preferences(p_saved_rides => false, p_trip_changes => true)');
select is(pg_temp.sent('saved_search.match', 'b93:saved2'), '1 inbox, 0 push', 'Saved rides off: its alert is muted');
select is(pg_temp.sent('trip.edited', 'b93:edit'), '1 inbox, 1 push', 'and Trip changes, on again, pushes');

-- 5. Never muted: whatever the switches, an action-needed, account or staff push, and the security cancel. Keyed by
-- the push the recipient gets, so late_arrival.marked (a trip change) still pushes while its key is action needed:
-- the driver's side, and every side until B38c gives the passengers theirs (03 §3.20).
select pg_temp.run_as('U-ACC', 'select public.set_notification_preferences(false, false, false, false, false, false)');
select is(pg_temp.sent('noshow.marked', 'b93:noshow'), '1 inbox, 1 push', 'a no-show mark always pushes');
select is(pg_temp.sent('contest.opened', 'b93:contest'), '1 inbox, 1 push', 'a contest always pushes');
select is(pg_temp.sent('trip.holiday_prompt', 'b93:holiday'), '1 inbox, 1 push', 'the holiday prompt (action needed) always pushes');
select is(pg_temp.sent('late_arrival.marked', 'b93:late'), '1 inbox, 1 push',
  'late_arrival.marked pushes while its push is action needed');
select is(pg_temp.sent('moderation.warned', 'b93:warn'), '1 inbox, 1 push', 'an account notice always pushes');
select is(pg_temp.sent('wallet.released', 'b93:wallet'), '1 inbox, 0 push', 'Wallet off: a wallet event is muted');
select is(pg_temp.sent('request.created', 'b93:req-off'), '1 inbox, 0 push', 'Requests off: request.created is muted');
select is(pg_temp.sent('message.new', 'b93:msg'), '1 inbox, 0 push',
  'the same event again: still one inbox row and no push (the dedupe is unchanged)');

-- 6. Every pushing event of the catalogue is placed: under a switch, or never muted (X7-4). Read from the catalogue
-- itself, so a new pushing event without a place turns this red.
create temp table catalogue as
select m[1] as event, m[2] as generic_key
from regexp_matches(pg_get_functiondef('private.push_catalogue(text)'::regprocedure),
  '\(''([a-z0-9_.]+)'', ''([a-z0-9_.]*)'', ''(?:high|normal|low)''\)', 'g') as m;
select ok((select count(*) from catalogue) > 60, 'the catalogue was read');
select is(
  (select coalesce(string_agg(c.event, ',' order by c.event), '') from catalogue as c
   where c.generic_key not in ('', 'push.action_needed', 'push.account', 'push.staff')
     and c.event <> 'trip.security_cancelled' and private.notification_switch(c.event) is null),
  '', 'every pushing event that may be muted is under a switch');
select is(private.notification_switch('trip.security_cancelled'), null, 'the security cancel is under no switch');
select is(
  (select string_agg(c.event || '=' || private.notification_switch(c.event), ',' order by c.event) from catalogue as c
   where private.notification_switch(c.event) is not null),
  'arrival.recorded=trip_changes,booking.cancelled_by_passenger=trip_changes,booking.removed_by_driver=trip_changes,'
  || 'booking.renewed=trip_changes,contest.resolved=trip_changes,driver.at_pickup=trip_changes,invite.accepted=requests,'
  || 'invite.created=requests,invite.declined=requests,invite.expired=requests,late_arrival.marked=trip_changes,'
  || 'message.new=messages,rating.requested=reminders,reminder.t15=reminders,reminder.t60=reminders,'
  || 'request.accepted=trip_changes,request.cancelled=trip_changes,request.created=requests,'
  || 'request.declined=trip_changes,request.expired=trip_changes,saved_search.match=saved_rides,'
  || 'series_booking.ended=trip_changes,trip.cancelled=trip_changes,trip.edited=trip_changes,'
  || 'trip.route_changed=trip_changes,trip.started=trip_changes,wallet.disabled=wallet,wallet.hold_created=wallet,'
  || 'wallet.refunded=wallet,wallet.release_blocked=wallet,wallet.released=wallet,wallet.topup_completed=wallet,'
  || 'wallet.topup_failed=wallet,wallet.withdrawal_completed=wallet,wallet.withdrawal_failed=wallet',
  'each catalogue event is under the switch X7-4 names');
select is(private.notification_switch('booking.instant_created'), 'requests', 'B90''s instant booking is a request');

-- 7. The flag off again: the stored switches are kept but ignored.
select pg_temp.flag(false);
select is(pg_temp.sent('message.new', 'b93:msg-off'), '1 inbox, 1 push', 'with the flag off, a muted type pushes again');
select is((select n.messages from public.notification_preferences as n where n.member_id = pg_temp.uid('U-ACC')), false,
  'and the switch is still stored for when it comes back');

-- 8. The row goes with the account (02: cascade from profiles).
select is((select pg_get_constraintdef(c.oid) like '%REFERENCES profiles(id) ON DELETE CASCADE%'
  from pg_constraint as c where c.conrelid = 'public.notification_preferences'::regclass and c.contype = 'f'), true,
  'deleted with the member''s profile');

select * from finish();
rollback;
