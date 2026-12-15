-- B43 part a (05 M59; 08 §20.8, §20.9; 03 §4.1): list_my_consents, the caller's own consents as M59 shows
-- them. Who may execute it is the generated matrix (supabase/tests/rpc/); this file proves the behaviour and
-- the `rules` rows of security/rpc-matrix.yaml. Fictitious people only (the personas of 08 §7.1); everything
-- rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(22);
set local search_path = "$user", public, extensions;

-- A persona's account id.
create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement as a persona: its result as jsonb, or {state, message, detail, hint} when it raises. The
-- caller is the owner again afterwards.
create function pg_temp.run_as(p_code text, p_sql text) returns jsonb
language plpgsql
as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
  v_hint text;
begin
  begin
    perform tests.authenticate_as(p_code);
    execute p_sql into v;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail,
      v_hint = pg_exception_hint;
    v := jsonb_build_object('state', v_state, 'message', v_message,
      'detail', case when v_detail ~ '^\s*\{' then v_detail::jsonb else to_jsonb(nullif(v_detail, '')) end,
      'hint', nullif(v_hint, ''));
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

create function pg_temp.consents(p_code text) returns jsonb
language sql as $$
  select pg_temp.run_as(p_code, 'select public.list_my_consents()')
$$;
-- One purpose's entry of a persona's list.
create function pg_temp.entry(p_code text, p_purpose text) returns jsonb
language sql as $$
  select e from jsonb_array_elements(pg_temp.consents(p_code)) as e where e ->> 'purpose' = p_purpose
$$;
create function pg_temp.keys(p jsonb) returns text[]
language sql immutable as $$
  select array_agg(k order by k) from jsonb_object_keys(p) as k
$$;
create function pg_temp.at(p_code text, p_purpose text) returns timestamptz
language sql stable as $$
  select max(c.created_at) from public.consents as c
  where c.user_id = pg_temp.uid(p_code) and c.purpose::text = p_purpose
$$;

-- The shape: one entry per purpose, in the order M59 shows them; wallet_terms only with the wallet (X6) on.
select is(jsonb_typeof(pg_temp.consents('U-UNR')), 'array', 'list_my_consents returns an array');
select is(
  (select array_agg(e ->> 'purpose' order by o) from jsonb_array_elements(pg_temp.consents('U-UNR')) with ordinality as x (e, o)),
  array['charter', 'privacy_notice', 'location_pin', 'live_location', 'notifications'],
  'one entry per purpose, in M59''s order: the charter, the privacy notice, location for pins, live location, notifications');
select is(pg_temp.keys(pg_temp.entry('U-UNR', 'charter')),
  array['at', 'current_version', 'purpose', 'state', 'up_to_date', 'version'],
  'each entry holds the purpose, the state, the version and time of the latest row, the current version and whether it is up to date');

-- An onboarded member: the charter and the privacy notice accepted (the fixtures), nothing else given.
select is(pg_temp.entry('U-UNR', 'charter') - 'at',
  '{"purpose": "charter", "state": "granted", "version": "charter@v1", "current_version": "charter@v1", "up_to_date": true}'::jsonb,
  'the accepted charter: granted, at the current version');
select is((pg_temp.entry('U-UNR', 'charter') ->> 'at')::timestamptz, pg_temp.at('U-UNR', 'charter'),
  'with the time it was accepted');
select is(pg_temp.entry('U-UNR', 'privacy_notice') - 'at',
  '{"purpose": "privacy_notice", "state": "granted", "version": "privacy@v1", "current_version": "privacy@v1", "up_to_date": true}'::jsonb,
  'the privacy notice read: granted, at the current version');
select is(pg_temp.entry('U-UNR', 'location_pin'),
  '{"purpose": "location_pin", "state": "none", "version": null, "at": null, "current_version": "location_pin@v1", "up_to_date": false}'::jsonb,
  'a consent never given: state none, no version, no time');
select is(pg_temp.entry('U-DRV', 'live_location') - 'at',
  '{"purpose": "live_location", "state": "granted", "version": "live_location@v2", "current_version": "live_location@v2", "up_to_date": true}'::jsonb,
  'the driver''s live-location consent: granted at the current notice');

-- A member not yet onboarded: nothing given; the charter's current version still shows.
select is(pg_temp.entry('U-NEW', 'charter') ->> 'state', 'none', 'U-NEW has accepted no charter yet');
select is(pg_temp.entry('U-NEW', 'charter') ->> 'current_version', 'charter@v1', 'and sees the current charter version');

-- A grant then a withdrawal (record_consent): the latest row wins, and the withdrawal keeps the version it closes.
select is(pg_temp.run_as('U-UNR', $$select public.record_consent('notifications', 'notifications@v1', 'grant') ->> 'recorded'$$),
  '"true"'::jsonb, 'set-up: U-UNR grants notifications');
select is(pg_temp.entry('U-UNR', 'notifications') ->> 'state', 'granted', 'listed as granted');
select is(pg_temp.run_as('U-UNR', $$select public.record_consent('notifications', 'notifications@v1', 'withdraw') ->> 'recorded'$$),
  '"true"'::jsonb, 'set-up: U-UNR withdraws it');
select is(pg_temp.entry('U-UNR', 'notifications') - 'at',
  '{"purpose": "notifications", "state": "withdrawn", "version": "notifications@v1", "current_version": "notifications@v1", "up_to_date": false}'::jsonb,
  'listed as withdrawn, with the version it closed; a withdrawn consent is never up to date');

-- A new published version: the old acceptance is no longer up to date (08 §20.8: a new version re-asks).
insert into public.legal_documents (kind, version, title, body_md, published_at)
values ('charter', 'charter@v2', 'Community charter', 'The fixture charter, version 2.', now() - interval '1 minute');
select is(pg_temp.entry('U-UNR', 'charter') - 'at',
  '{"purpose": "charter", "state": "granted", "version": "charter@v1", "current_version": "charter@v2", "up_to_date": false}'::jsonb,
  'after a new charter is published: still granted at v1, current v2, not up to date');

-- Only the caller's own rows: U-DRV's live-location grant never shows in U-UNR's list.
select is(pg_temp.entry('U-UNR', 'live_location') ->> 'state', 'none', 'another member''s consent is not listed');

-- The wallet terms (X6) appear only while the wallet is on.
update public.app_settings set value = 'true' where key = 'features.wallet';
select is(
  (select array_agg(e ->> 'purpose' order by o) from jsonb_array_elements(pg_temp.consents('U-UNR')) with ordinality as x (e, o)),
  array['charter', 'privacy_notice', 'location_pin', 'live_location', 'notifications', 'wallet_terms'],
  'with features.wallet on, the wallet terms come last');
select is(pg_temp.entry('U-UNR', 'wallet_terms') ->> 'current_version', null,
  'no wallet terms published: current_version null (a grant fails closed)');
update public.app_settings set value = 'false' where key = 'features.wallet';

-- Suspended and banned members keep their privacy centre (05 §3.1; 08 §20.2 Art. 85).
select is(pg_temp.entry('U-SUS', 'charter') ->> 'state', 'granted', 'a suspended member reads its consents');
select is(pg_temp.entry('U-BAN', 'charter') ->> 'state', 'granted', 'so does a banned member');

-- Deleting (rule account_deleting): refused, as assert_not_deleted does (03 §1.2).
update public.profile_private set account_status = 'deleting' where user_id = pg_temp.uid('U-PAST');
select is(pg_temp.consents('U-PAST'),
  '{"state": "PT403", "message": "account_inactive", "detail": {"reason": "deleting"}, "hint": "errors.account_inactive"}'::jsonb,
  'list_my_consents: account_inactive (deleting)');

-- Read only: listing writes nothing.
select is((select count(*) from public.consents where user_id = pg_temp.uid('U-UNR'))::int, 4,
  'listing writes nothing (the two fixture grants and the two set-up rows)');

select * from finish();
rollback;
