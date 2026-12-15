-- B24 part a (design 03 §1.2, §4.1, §8.9 T-ONB-1; 02 §5.2, §6.1.5, §6.1.7; 08 §5.10, §13.4, §20.8, T-CONS-*,
-- T-ATT-*): the first-run writes confirm_age_18, accept_legal_document, attest_driver and record_consent, and
-- private.complete_onboarding, which stamps profile_private.onboarded_at once the 18+ attestation and the
-- current charter and privacy notice exist. Who may execute what is the generated matrix
-- (supabase/tests/rpc/); this file proves the behaviour and the `rules` rows of security/rpc-matrix.yaml.
-- Fictitious people only (the personas of 08 §7.1, and U-NEW2, one more not-yet-onboarded member made here);
-- everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(98);
set local search_path = "$user", public, extensions;

-- A persona's account id.
create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement as a persona and keeps its effects: its result as jsonb, or {state, message, detail,
-- hint} when it raises (the raise rolls its own effects back). The caller is the owner again afterwards.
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

-- invalid_input with its field and rule (03 §1.3).
create function pg_temp.invalid(p_field text, p_rule text) returns jsonb
language sql immutable as $$
  select jsonb_build_object('state', 'PT400', 'message', 'invalid_input',
    'detail', jsonb_build_object('field', p_field, 'rule', p_rule), 'hint', 'errors.invalid_input')
$$;

-- account_inactive with its reason (03 §1.2).
create function pg_temp.inactive(p_reason text) returns jsonb
language sql immutable as $$
  select jsonb_build_object('state', 'PT403', 'message', 'account_inactive',
    'detail', jsonb_build_object('reason', p_reason), 'hint', 'errors.account_inactive')
$$;

create function pg_temp.onboarded(p_code text) returns boolean
language sql stable as $$
  select pp.onboarded_at is not null from public.profile_private as pp where pp.user_id = pg_temp.uid(p_code)
$$;
create function pg_temp.attestations(p_code text, p_kind text) returns bigint
language sql stable as $$
  select count(*) from public.attestations as a where a.user_id = pg_temp.uid(p_code) and a.kind::text = p_kind
$$;
create function pg_temp.consents(p_code text, p_purpose text) returns bigint
language sql stable as $$
  select count(*) from public.consents as c where c.user_id = pg_temp.uid(p_code) and c.purpose::text = p_purpose
$$;
create function pg_temp.audits(p_code text, p_action text) returns bigint
language sql stable as $$
  select count(*) from private.audit_log as a where a.actor_id = pg_temp.uid(p_code) and a.action = p_action
$$;
-- Whether assert_active_member lets the member act (03 §1.2), as 'ok' or its reason.
create function pg_temp.active(p_code text) returns text
language plpgsql as $$
declare
  v_detail text;
begin
  perform private.assert_active_member(pg_temp.uid(p_code));
  return 'ok';
exception when others then
  get stacked diagnostics v_detail = pg_exception_detail;
  return coalesce(v_detail::jsonb ->> 'reason', 'raised');
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- Before the first run (B24 done-when, persona U-NEW): assert_active_member refuses the member.
select is(pg_temp.run_as('U-NEW', $$select public.attest_driver(true, true, 'driver_licence_insurance@v1')$$),
  pg_temp.inactive('onboarding_incomplete'), 'before the first run a member RPC is refused: onboarding_incomplete');
select is(pg_temp.run_as('U-SUS', $$select public.attest_driver(true, true, 'driver_licence_insurance@v1')$$),
  pg_temp.inactive('suspended'), 'attest_driver needs an active member: a suspended one is refused');
select is(pg_temp.run_as('U-BAN', $$select public.attest_driver(true, true, 'driver_licence_insurance@v1')$$),
  pg_temp.inactive('banned'), 'and a banned one too');

-- ---------------------------------------------------------------------------------------------------------
-- confirm_age_18 (03 §4.1; T-ATT-01, 08 AC-24): true only; no date of birth; the current text version.
select is(pg_temp.run_as('U-NEW', $$select public.confirm_age_18(false)$$),
  pg_temp.invalid('is_adult', 'must_be_adult'), 'confirm_age_18(false) is refused: must_be_adult');
select is(pg_temp.run_as('U-NEW', $$select public.confirm_age_18(null)$$),
  pg_temp.invalid('is_adult', 'must_be_adult'), 'confirm_age_18(null) is refused too');
select is(pg_temp.attestations('U-NEW', 'age_18_plus'), 0::bigint, 'a refused confirmation records nothing');
select is(pg_temp.run_as('U-NEW', $$select public.confirm_age_18(true)$$),
  '{"age_confirmed": true, "onboarded": false}'::jsonb, 'U-NEW confirms 18+; not onboarded yet (no charter)');
select is((select row(a.text_version, a.valid_until, a.withdrawn_at)::text from public.attestations as a
    where a.user_id = pg_temp.uid('U-NEW') and a.kind = 'age_18_plus'),
  row('age_18_plus@v1', null::timestamptz, null::timestamptz)::text,
  'one 18+ row with the current text version, no expiry, live (02 §6.1.5)');
select is(pg_temp.run_as('U-NEW', $$select public.confirm_age_18(true)$$),
  '{"age_confirmed": true, "onboarded": false}'::jsonb, 'a second confirmation answers the same');
select is(pg_temp.attestations('U-NEW', 'age_18_plus'), 1::bigint, 'and records nothing new (natural idempotency)');
select is(pg_temp.onboarded('U-NEW'), false, 'the 18+ attestation alone does not onboard');

-- ---------------------------------------------------------------------------------------------------------
-- accept_legal_document (03 §4.1; T-CONS-*): the charter or the privacy notice, at its current published
-- version; a consents row, an audit row (08 §13.4 consent.grant); the repeat is a no-op.
select is(pg_temp.run_as('U-NEW', $$select public.accept_legal_document('licences', 'fixture_draft@v1')$$),
  pg_temp.invalid('kind', 'one_of'), 'only the charter or the privacy notice is accepted here');
select is(pg_temp.run_as('U-NEW', $$select public.accept_legal_document('live_location_notice', 'live_location@v2')$$),
  pg_temp.invalid('kind', 'one_of'), 'the live-location notice goes through record_consent, not here');
select is(pg_temp.run_as('U-NEW', $$select public.accept_legal_document('nonsense', 'charter@v1')$$),
  pg_temp.invalid('kind', 'one_of'), 'an unknown kind is invalid_input, not a cast error');
select is(pg_temp.run_as('U-NEW', $$select public.accept_legal_document(null, 'charter@v1')$$),
  pg_temp.invalid('kind', 'one_of'), 'a null kind is refused');
select is(pg_temp.run_as('U-NEW', $$select public.accept_legal_document('charter', 'charter@v0')$$),
  pg_temp.invalid('version', 'stale_version'), 'a version that is not the current one is stale_version');
select is(pg_temp.run_as('U-NEW', $$select public.accept_legal_document('charter', null)$$),
  pg_temp.invalid('version', 'stale_version'), 'a null version is stale_version');
select is(pg_temp.run_as('U-NEW', $$select public.accept_legal_document('privacy_notice', 'charter@v1')$$),
  pg_temp.invalid('version', 'stale_version'), 'the charter''s version does not accept the privacy notice');
select is(pg_temp.consents('U-NEW', 'charter') + pg_temp.consents('U-NEW', 'privacy_notice'), 0::bigint,
  'refused acceptances record nothing');
select is(pg_temp.run_as('U-NEW', $$select public.accept_legal_document('charter', 'charter@v1')$$),
  '{"kind": "charter", "version": "charter@v1", "onboarded": false}'::jsonb,
  'U-NEW accepts the charter; not onboarded yet (no privacy notice)');
select is((select row(c.action, c.text_version, c.source)::text from public.consents as c
    where c.user_id = pg_temp.uid('U-NEW') and c.purpose = 'charter'),
  row('grant', 'charter@v1', 'app')::text, 'a charter grant row with its version, from the app (02 §6.1.7)');
select is(pg_temp.audits('U-NEW', 'consent.grant'), 1::bigint, 'and one consent.grant audit row (03 §1.7, 08 §13.4)');
select is((select a.diff from private.audit_log as a where a.actor_id = pg_temp.uid('U-NEW') and a.action = 'consent.grant'),
  '{"purpose": "charter"}'::jsonb, 'the audit row carries the purpose only');
select is(pg_temp.run_as('U-NEW', $$select public.accept_legal_document('charter', 'charter@v1')$$),
  '{"kind": "charter", "version": "charter@v1", "onboarded": false}'::jsonb, 'a second acceptance answers the same');
select is(pg_temp.consents('U-NEW', 'charter') + pg_temp.audits('U-NEW', 'consent.grant'), 2::bigint,
  'and adds no consent and no audit row');
select is(pg_temp.onboarded('U-NEW'), false, 'the 18+ attestation and the charter alone do not onboard');
select is(pg_temp.run_as('U-NEW', $$select public.accept_legal_document('privacy_notice', 'privacy@v1')$$),
  '{"kind": "privacy_notice", "version": "privacy@v1", "onboarded": true}'::jsonb,
  'the privacy notice completes the first run');
select is((select pp.onboarded_at from public.profile_private as pp where pp.user_id = pg_temp.uid('U-NEW')),
  now(), 'complete_onboarding stamps onboarded_at (02 §5.2)');

-- T-ONB-1, the onboarding part (03 §8.9; Q84 c): only the three facts, no faculty, no campus, no role.
select is((select row(p.faculty_code, p.home_campus_id)::text from public.profiles as p where p.id = pg_temp.uid('U-NEW')),
  row(null::text, null::uuid)::text, 'U-NEW has no faculty and no home campus');
select is(pg_temp.active('U-NEW'), 'ok', 'T-ONB-1: the 18+ attestation and the two consents pass assert_active_member');
select is(pg_temp.run_as('U-NEW', $$select public.attest_driver(true, true, 'driver_licence_insurance@v1') ->> 'driver_attested'$$),
  'true'::jsonb, 'and the member RPC refused before the first run now runs');

-- The other order: the texts first, then 18+ (U-NEW2, made here, not yet onboarded).
insert into tests.personas (code, first_name, last_name, user_id, state) values
  ('U-NEW2', 'Rita', 'Saad', '5b000000-0000-4000-8000-000000000024', 'not_onboarded');
insert into auth.users (id, email, raw_app_meta_data)
values ('5b000000-0000-4000-8000-000000000024', 'rita.saad@net.demo.usj.test', '{"provider": "keycloak"}');
insert into public.profiles (id, first_name, last_name) values ('5b000000-0000-4000-8000-000000000024', 'Rita', 'Saad');
insert into public.profile_private (user_id) values ('5b000000-0000-4000-8000-000000000024');
select is(pg_temp.run_as('U-NEW2', $$select public.accept_legal_document('privacy_notice', 'privacy@v1') -> 'onboarded'$$),
  'false'::jsonb, 'U-NEW2 accepts the privacy notice first');
select is(pg_temp.run_as('U-NEW2', $$select public.accept_legal_document('charter', 'charter@v1') -> 'onboarded'$$),
  'false'::jsonb, 'then the charter: still no 18+');
select is(pg_temp.run_as('U-NEW2', $$select public.confirm_age_18(true)$$),
  '{"age_confirmed": true, "onboarded": true}'::jsonb, 'the 18+ confirmation last completes the first run');
select is(pg_temp.active('U-NEW2'), 'ok', 'U-NEW2 is an active member');

-- Q84 (a): a suspended or banned member may still confirm 18+ and accept the texts, and the write really
-- happens (their fixture rows are closed first, so neither call is the no-op); it does not lift the sanction.
-- An onboarded member's stamp is never moved.
update public.attestations set withdrawn_at = now() - interval '1 minute'
where user_id in (pg_temp.uid('U-SUS'), pg_temp.uid('U-BAN')) and kind = 'age_18_plus';
-- (Every row of this transaction has created_at = now(), so the id orders them, as the RPCs read them.)
insert into public.consents (user_id, purpose, action, text_version)
select p.user_id, 'charter', 'withdraw', 'charter@v1' from tests.personas as p where p.code in ('U-SUS', 'U-BAN');
select is(pg_temp.run_as('U-SUS', $$select public.confirm_age_18(true)$$),
  '{"age_confirmed": true, "onboarded": true}'::jsonb, 'U-SUS may confirm 18+ again (Q84 a)');
select is(pg_temp.run_as('U-BAN', $$select public.confirm_age_18(true) -> 'age_confirmed'$$),
  'true'::jsonb, 'U-BAN may confirm 18+ again (Q84 a)');
select is((select count(*) from public.attestations as a where a.kind = 'age_18_plus' and a.withdrawn_at is null
    and a.attested_at = now() and a.user_id in (pg_temp.uid('U-SUS'), pg_temp.uid('U-BAN'))), 2::bigint,
  'each has a new live 18+ row, written now');
select is(pg_temp.run_as('U-SUS', $$select public.accept_legal_document('charter', 'charter@v1') -> 'onboarded'$$),
  'true'::jsonb, 'U-SUS may accept the charter (Q84 a)');
select is(pg_temp.run_as('U-BAN', $$select public.accept_legal_document('charter', 'charter@v1') -> 'onboarded'$$),
  'true'::jsonb, 'U-BAN may accept the charter (Q84 a)');
select is((select string_agg(p.code || ':' || c.action::text, ',' order by p.code, c.id) from public.consents as c
    join tests.personas as p on p.user_id = c.user_id
    where c.purpose = 'charter' and p.code in ('U-SUS', 'U-BAN')),
  'U-BAN:grant,U-BAN:withdraw,U-BAN:grant,U-SUS:grant,U-SUS:withdraw,U-SUS:grant',
  'each acceptance appends a new charter grant');
select is(pg_temp.audits('U-SUS', 'consent.grant')::text || '/' || pg_temp.audits('U-BAN', 'consent.grant')::text,
  '1/1', 'with its consent.grant audit row');
select is(pg_temp.active('U-SUS'), 'suspended', 'U-SUS stays suspended');
select is(pg_temp.active('U-BAN'), 'banned', 'and U-BAN stays banned');
select is((select pp.onboarded_at < now() from public.profile_private as pp where pp.user_id = pg_temp.uid('U-SUS')),
  true, 'complete_onboarding keeps an earlier onboarded_at');

-- A newer published charter is the current one; a draft or a text published later is not (02 §6.1.8).
insert into public.legal_documents (kind, version, title, body_md, published_at, requires_reacceptance) values
  ('charter', 'charter@v2', 'Community charter', 'The fixture charter, v2.', now() - interval '1 minute', true),
  ('charter', 'charter@v3', 'Community charter', 'A draft.', null, false),
  ('charter', 'charter@v4', 'Community charter', 'Tomorrow.', now() + interval '1 day', false);
select is(private.legal_version('charter'), 'charter@v2', 'the current charter is the newest published one');
select is(pg_temp.run_as('U-NEW2', $$select public.accept_legal_document('charter', 'charter@v1')$$),
  pg_temp.invalid('version', 'stale_version'), 'charter@v1 is stale once charter@v2 is published');
select is(pg_temp.run_as('U-NEW2', $$select public.accept_legal_document('charter', 'charter@v3')$$),
  pg_temp.invalid('version', 'stale_version'), 'a draft cannot be accepted');
select is(pg_temp.run_as('U-NEW2', $$select public.accept_legal_document('charter', 'charter@v4')$$),
  pg_temp.invalid('version', 'stale_version'), 'nor a text published later');
-- The re-acceptance publish clears onboarded_at (02 §5.2, the console's job): the current consent re-stamps it.
update public.profile_private set onboarded_at = null where user_id = pg_temp.uid('U-NEW2');
select is(pg_temp.run_as('U-NEW2', $$select public.accept_legal_document('charter', 'charter@v2')$$),
  '{"kind": "charter", "version": "charter@v2", "onboarded": true}'::jsonb, 'accepting charter@v2 onboards again');
select is(pg_temp.consents('U-NEW2', 'charter'), 2::bigint, 'a new version is a new consent row');
update public.profile_private set onboarded_at = null where user_id in (pg_temp.uid('U-NEW'), pg_temp.uid('U-NEW2'));
select is(private.complete_onboarding(pg_temp.uid('U-NEW')), false,
  'complete_onboarding refuses U-NEW, whose charter consent is charter@v1');
select is(private.complete_onboarding(pg_temp.uid('U-NEW2')), true, 'and stamps U-NEW2, who accepted charter@v2');
delete from public.legal_documents where version in ('charter@v2', 'charter@v3', 'charter@v4');

-- A member being deleted is refused every first-run write (03 §1.2 assert_not_deleted).
update public.profile_private set account_status = 'deleting' where user_id = pg_temp.uid('U-PAST');
select is(pg_temp.run_as('U-PAST', $$select public.confirm_age_18(true)$$),
  pg_temp.inactive('deleting'), 'confirm_age_18: account_inactive (deleting)');
select is(pg_temp.run_as('U-PAST', $$select public.accept_legal_document('charter', 'charter@v1')$$),
  pg_temp.inactive('deleting'), 'accept_legal_document: account_inactive (deleting)');
select is(pg_temp.run_as('U-PAST', $$select public.record_consent('notifications', 'notifications@v1', 'grant')$$),
  pg_temp.inactive('deleting'), 'record_consent: account_inactive (deleting)');
update public.profile_private set account_status = 'active' where user_id = pg_temp.uid('U-PAST');

-- ---------------------------------------------------------------------------------------------------------
-- attest_driver (03 §4.1; T-ATT-*): both statements, the current version; valid 12 months (02 §6.1.5); no
-- document. A repeat is a no-op; an expired or older attestation is closed and replaced.
select is(pg_temp.run_as('U-ACC', $$select public.attest_driver(true, false, 'driver_licence_insurance@v1')$$),
  pg_temp.invalid('has_insurance', 'must_be_true'), 'no insurance: must_be_true');
select is(pg_temp.run_as('U-ACC', $$select public.attest_driver(null, true, 'driver_licence_insurance@v1')$$),
  pg_temp.invalid('has_licence', 'must_be_true'), 'no licence: must_be_true');
select is(pg_temp.run_as('U-ACC', $$select public.attest_driver(true, true, 'driver_licence_insurance@v0')$$),
  pg_temp.invalid('version', 'stale_version'), 'an older text version: stale_version');
select is(pg_temp.attestations('U-ACC', 'driver_licence_insurance'), 0::bigint, 'refused attestations record nothing');
select is(pg_temp.run_as('U-ACC', $$select public.attest_driver(true, true, 'driver_licence_insurance@v1')$$),
  jsonb_build_object('driver_attested', true, 'valid_until', now() + interval '12 months'),
  'U-ACC attests, valid for 12 months');
select is((select row(a.text_version, a.valid_until, a.withdrawn_at)::text from public.attestations as a
    where a.user_id = pg_temp.uid('U-ACC') and a.kind = 'driver_licence_insurance'),
  row('driver_licence_insurance@v1', now() + interval '12 months', null::timestamptz)::text,
  'one live driver row with the current text version');
select is(pg_temp.run_as('U-ACC', $$select public.attest_driver(true, true, 'driver_licence_insurance@v1') -> 'driver_attested'$$),
  'true'::jsonb, 'a second attestation answers the same');
select is(pg_temp.attestations('U-ACC', 'driver_licence_insurance'), 1::bigint, 'and records nothing new');
update public.attestations set valid_until = now() - interval '1 day'
where user_id = pg_temp.uid('U-DRV') and kind = 'driver_licence_insurance';
select is(pg_temp.run_as('U-DRV', $$select public.attest_driver(true, true, 'driver_licence_insurance@v1') -> 'driver_attested'$$),
  'true'::jsonb, 'U-DRV re-attests after his attestation expired');
select is((select count(*) filter (where a.withdrawn_at is null)::text || '/' || count(*)::text
    from public.attestations as a where a.user_id = pg_temp.uid('U-DRV') and a.kind = 'driver_licence_insurance'),
  '1/2', 'the expired row is closed and kept, the new one is the one live row');
select is(pg_temp.run_as('U-DRV', $$select 1 from private.assert_driver(auth.uid())$$) ->> 'state', '42501',
  'a member cannot call the private helpers itself');
select lives_ok(format('select private.assert_driver(%L)', pg_temp.uid('U-DRV')), 'U-DRV can drive again');

-- ---------------------------------------------------------------------------------------------------------
-- record_consent (03 §4.1; T-CONS-*): the four optional purposes, grant or withdraw, a <key>@v<n> version; a
-- withdrawal is a new row; a repeat of the current state is a no-op; each change is audited.
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('charter', 'charter@v1', 'grant')$$),
  pg_temp.invalid('purpose', 'one_of'), 'the charter goes through accept_legal_document');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('cookies', 'cookies@v1', 'grant')$$),
  pg_temp.invalid('purpose', 'one_of'), 'an unknown purpose is invalid_input');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('notifications', 'notifications@v1', 'maybe')$$),
  pg_temp.invalid('action', 'one_of'), 'the action is grant or withdraw');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('notifications', 'notifications v1', 'grant')$$),
  pg_temp.invalid('text_version', 'format'), 'the version is <key>@v<n> (08 §20.8)');
-- 08 §20.8: each text has a version and a new version re-asks, so a grant names the purpose's current
-- version (private.consent_version): a constant for location_pin and notifications, the newest published
-- legal_documents row for live_location (live_location_notice) and wallet_terms. Fixture text here: the
-- live-location notice, live_location@v2 (02 §6.1.8), which the fixtures publish since B28 part 2a.
insert into public.legal_documents (kind, version, title, body_md, published_at) values
  ('live_location_notice', 'live_location@v2', 'Live location', 'The fixture notice.', now() - interval '1 day')
on conflict (kind, version) do nothing;
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('notifications', 'charter@v1', 'grant')$$),
  pg_temp.invalid('text_version', 'stale_version'), 'a version of another text is refused');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('live_location', 'live_location@v99', 'grant')$$),
  pg_temp.invalid('text_version', 'stale_version'), 'a future version is refused');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('wallet_terms', 'wallet_terms@v1', 'grant')$$),
  pg_temp.invalid('text_version', 'stale_version'), 'no wallet terms are published: every grant is refused');
select is(pg_temp.consents('U-ACC', 'notifications') + pg_temp.consents('U-ACC', 'live_location')
    + pg_temp.consents('U-ACC', 'wallet_terms'), 0::bigint, 'refused grants record nothing');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('live_location', 'live_location@v2', 'grant')$$),
  '{"purpose": "live_location", "action": "grant", "recorded": true}'::jsonb, 'U-ACC grants live_location');
select is(pg_temp.run_as('U-INV', $$select public.record_consent('live_location', 'live_location@v2', 'grant') -> 'recorded'$$),
  'true'::jsonb, 'and so does U-INV');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('live_location', 'live_location@v2', 'grant') -> 'recorded'$$),
  'false'::jsonb, 'granting the same version again records nothing');
-- A new version: the old one is stale, and the new grant is a new row (the no-op is version-sensitive).
insert into public.legal_documents (kind, version, title, body_md, published_at) values
  ('live_location_notice', 'live_location@v3', 'Live location', 'The fixture notice, v3.', now() - interval '1 minute');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('live_location', 'live_location@v2', 'grant')$$),
  pg_temp.invalid('text_version', 'stale_version'), 'once v3 is published, v2 is stale');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('live_location', 'live_location@v3', 'grant') -> 'recorded'$$),
  'true'::jsonb, 're-granting at the new version records a new row');
select is(pg_temp.audits('U-ACC', 'consent.grant'), 2::bigint, 'and a second consent.grant audit row');
-- A withdrawal closes the latest grant and records that grant's version, whatever version it names, so a
-- consent given under an older text can always be withdrawn (Law 81 Art. 94(7)).
select is(pg_temp.run_as('U-INV', $$select public.record_consent('live_location', 'live_location@v3', 'withdraw') -> 'recorded'$$),
  'true'::jsonb, 'U-INV withdraws the v2 grant after v3 is published');
select is((select c.text_version from public.consents as c where c.user_id = pg_temp.uid('U-INV')
    and c.purpose = 'live_location' and c.action = 'withdraw'), 'live_location@v2', 'the withdrawal records v2');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('live_location', 'live_location@v3', 'withdraw') -> 'recorded'$$),
  'true'::jsonb, 'U-ACC withdraws');
select is(pg_temp.run_as('U-ACC', $$select public.record_consent('live_location', 'live_location@v3', 'withdraw') -> 'recorded'$$),
  'false'::jsonb, 'withdrawing again records nothing');
select is((select string_agg(c.action::text || ' ' || c.text_version, ',' order by c.id) from public.consents as c
    where c.user_id = pg_temp.uid('U-ACC') and c.purpose = 'live_location'),
  'grant live_location@v2,grant live_location@v3,withdraw live_location@v3',
  'the history: two grants and the withdrawal (append-only, DM-12)');
select is(pg_temp.audits('U-ACC', 'consent.grant')::text || '/' || pg_temp.audits('U-ACC', 'consent.withdraw')::text,
  '2/1', 'two consent.grant and one consent.withdraw audit rows');
select is(pg_temp.run_as('U-BAN', $$select public.record_consent('location_pin', 'location_pin@v1', 'withdraw') -> 'recorded'$$),
  'false'::jsonb, 'withdrawing a consent never given records nothing');

-- 08 §14.2 (added Sat 28 Nov 2026, B24; round 2): limits.consents_per_day, 20 grants a Beirut day. Every grant
-- call that passes the input checks counts, a no-op repeat included; a refused call does not; a withdrawal is
-- never limited (each recorded one needs an earlier recorded grant), so withdrawing stays as easy as giving.
select is((select (s.value #>> '{}')::int from public.app_settings as s where s.key = 'limits.consents_per_day'),
  20, 'limits.consents_per_day is 20 (08 §14.2)');
-- p_n calls of record_consent as one persona: 'ok', or the first call that raised and its message.
create function pg_temp.consent_calls(p_code text, p_n int, p_purpose text, p_version text, p_action text)
returns text
language plpgsql as $$
declare
  v jsonb;
begin
  for i in 1..p_n loop
    v := pg_temp.run_as(p_code, format('select public.record_consent(%L, %L, %L)', p_purpose, p_version, p_action));
    if v ? 'state' then
      return i || ': ' || (v ->> 'message');
    end if;
  end loop;
  return 'ok';
end;
$$;
create function pg_temp.refused_calls(p_code text, p_n int) returns int
language plpgsql as $$
declare
  v_refused int := 0;
begin
  for i in 1..p_n loop
    if pg_temp.run_as(p_code, $q$select public.record_consent('live_location', 'live_location@v99', 'grant')$q$)
        ->> 'message' = 'invalid_input' then
      v_refused := v_refused + 1;
    end if;
  end loop;
  return v_refused;
end;
$$;
select is(pg_temp.refused_calls('U-PIN', 25), 25, 'U-PIN makes 25 refused grants');
select is(pg_temp.run_as('U-PIN', $$select public.record_consent('notifications', 'notifications@v1', 'grant') -> 'recorded'$$),
  'true'::jsonb, 'refused calls do not count: a valid grant is still recorded after them');
select is(pg_temp.consent_calls('U-REQ', 20, 'notifications', 'notifications@v1', 'grant'), 'ok',
  'U-REQ grants once and repeats the grant 19 times (no-ops)');
select is(pg_temp.consents('U-REQ', 'notifications'), 1::bigint, 'the repeats record nothing');
select is(pg_temp.run_as('U-REQ', $$select public.record_consent('location_pin', 'location_pin@v1', 'grant')$$) ->> 'message',
  'rate_limited', 'the no-op repeats count: the 21st grant call is rate_limited');
select is(pg_temp.consents('U-REQ', 'location_pin'), 0::bigint, 'and records nothing');
select is(pg_temp.run_as('U-REQ', $$select public.record_consent('notifications', 'notifications@v1', 'withdraw') -> 'recorded'$$),
  'true'::jsonb, 'after the limit, the withdrawal of a live grant is still recorded');
select is((select c.action::text from public.consents as c where c.user_id = pg_temp.uid('U-REQ')
    and c.purpose = 'notifications' order by c.id desc limit 1), 'withdraw', 'and the consent is withdrawn now');

select * from finish();
rollback;
