-- B24 part a (design 03 §1.2, §1.7, §4.1; 02 §5.2, §6.1.5, §6.1.7, §6.1.8; 08 §5.10, §13.4, §20.8): the
-- first-run writes. confirm_age_18 and accept_legal_document record the 18+ attestation and the charter and
-- privacy-notice consents, and private.complete_onboarding stamps profile_private.onboarded_at once all three
-- exist (no faculty, campus or role: S0-19, S0-20; Q84 c). attest_driver records the licence-and-insurance
-- statement; record_consent the four optional consents. The student's answers of Sat 28 Nov 2026 (Q84): a
-- suspended or banned member may still confirm 18+ and accept the texts (a); the texts start at version 1 (d).
-- Consents are audited (03 §1.7; 08 §13.4 consent.grant, consent.withdraw). No table or column is added. Left
-- for part b: get_legal_document and get_my_account_state.

-- 02 §6.1.8: the current version of a legal text is its newest published row (a draft or a text published
-- later is not current); null when none is published, so every check against it fails closed.
create function private.legal_version(p_kind public.legal_document_kind) returns text
language sql stable security definer set search_path = ''
as $$
  select d.version from public.legal_documents as d
  where d.kind = p_kind and d.published_at is not null and d.published_at <= now()
  order by d.published_at desc, d.created_at desc
  limit 1
$$;

-- 08 §20.8: the current wording of each attestation, the version the app shows (Q84 d: version 1). A new
-- wording is a forward migration that replaces this function.
create function private.attestation_version(p_kind public.attestation_kind) returns text
language sql immutable security definer set search_path = ''
as $$
  select case p_kind
    when 'age_18_plus' then 'age_18_plus@v1'
    when 'driver_licence_insurance' then 'driver_licence_insurance@v1'
  end
$$;

-- 08 §20.8: the current version of each optional consent's text (a new version re-asks). A purpose with its
-- own legal_documents kind reads the newest published row (live_location_notice, 02 §6.1.8: live_location@v2;
-- wallet_terms, X6), so it is null, and every grant fails closed, until that text is published; the two short
-- texts of 08 §20.8 are constants here, replaced by a forward migration when their wording changes.
create function private.consent_version(p_purpose public.consent_purpose) returns text
language sql stable security definer set search_path = ''
as $$
  select case p_purpose
    when 'location_pin' then 'location_pin@v1'
    when 'notifications' then 'notifications@v1'
    when 'live_location' then private.legal_version('live_location_notice')
    when 'wallet_terms' then private.legal_version('wallet_terms')
  end
$$;

-- 08 §14.2 (added Sat 28 Nov 2026, B24 review round 1): record_consent's daily limit, a new limits.* key.
insert into public.app_settings (key, value, value_schema, visibility, editable, setting_group, phase, description_key)
values ('limits.consents_per_day', '20', '{"type":"integer","minimum":1}', 'staff', true, 'limits', 'Core',
  'settings.limits.consents_per_day.help');

-- 03 §4.1, 02 §5.2: stamps onboarded_at once the member has a live 18+ attestation and, for the charter and
-- the privacy notice, a latest consent that grants the current version. An earlier stamp is kept (a
-- re-acceptance publish clears it, 02 §5.2). Returns whether the member is onboarded afterwards.
create function private.complete_onboarding(p_uid uuid) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_done boolean;
begin
  select pp.onboarded_at is not null into v_done
  from public.profile_private as pp where pp.user_id = p_uid for update;
  if v_done is null or v_done then
    return coalesce(v_done, false);
  end if;
  if not exists (
    select 1 from public.attestations as a
    where a.user_id = p_uid and a.kind = 'age_18_plus' and a.withdrawn_at is null
  ) then
    return false;
  end if;
  if exists (
    select 1 from (values ('charter'::public.legal_document_kind), ('privacy_notice')) as k (kind)
    where (
      select c.action = 'grant' and c.text_version = private.legal_version(k.kind)
      from public.consents as c
      where c.user_id = p_uid and c.purpose::text = k.kind::text
      order by c.created_at desc, c.id desc
      limit 1
    ) is not true
  ) then
    return false;
  end if;
  update public.profile_private as pp set onboarded_at = now() where pp.user_id = p_uid;
  return true;
end;
$$;

-- 08 §13.4: the trail now accepts the consent codes (the whole catalogue, forward-only, as b09 did).
create or replace function private.audit_catalogue() returns jsonb
language sql immutable set search_path = ''
as $$
  select '{
    "role.grant": {"fields": ["role"], "reason": true},
    "role.revoke": {"fields": ["role"], "reason": true},
    "role.bootstrap": {"fields": ["role"], "reason": true},
    "consent.grant": {"fields": ["purpose"], "reason": false},
    "consent.withdraw": {"fields": ["purpose"], "reason": false}
  }'::jsonb
$$;

-- 03 §4.1: "I am 18 or older". Signed in and not deleted (Q84 a: a suspended or banned member may confirm);
-- p_is_adult must be true; the current 18+ wording is recorded once (natural idempotency); no date of birth.
create function public.confirm_age_18(p_is_adult boolean) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_not_deleted(v_uid);
  if p_is_adult is not true then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'is_adult', 'rule', 'must_be_adult')::text, hint = 'errors.invalid_input';
  end if;
  insert into public.attestations (user_id, kind, text_version)
  values (v_uid, 'age_18_plus', private.attestation_version('age_18_plus'))
  on conflict (user_id, kind) where withdrawn_at is null do nothing;
  return jsonb_build_object('age_confirmed', true, 'onboarded', private.complete_onboarding(v_uid));
end;
$$;
revoke all on function public.confirm_age_18(boolean) from public, anon, service_role;
grant execute on function public.confirm_age_18(boolean) to authenticated;
comment on function public.confirm_age_18(boolean) is
  'B24, 03 §4.1: records the caller''s 18+ attestation (current wording, once) and completes the first run.';

-- 03 §4.1: accepts the charter or the privacy notice at its current published version. Signed in and not
-- deleted (Q84 a). A consents row and a consent.grant audit row, unless the latest consent already grants that
-- version (natural idempotency); then completes the first run.
create function public.accept_legal_document(p_kind text, p_version text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_kind public.legal_document_kind;
  v_id bigint;
begin
  perform private.assert_not_deleted(v_uid);
  if p_kind is null or p_kind not in ('charter', 'privacy_notice') then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'kind', 'rule', 'one_of')::text, hint = 'errors.invalid_input';
  end if;
  v_kind := p_kind::public.legal_document_kind;
  if p_version is null or p_version is distinct from private.legal_version(v_kind) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'version', 'rule', 'stale_version')::text, hint = 'errors.invalid_input';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  if (
    select c.action = 'grant' and c.text_version = p_version from public.consents as c
    where c.user_id = v_uid and c.purpose::text = p_kind
    order by c.created_at desc, c.id desc limit 1
  ) is not true then
    insert into public.consents (user_id, purpose, action, text_version, source)
    values (v_uid, p_kind::public.consent_purpose, 'grant', p_version, 'app')
    returning id into v_id;
    perform private.audit(v_uid, 'consent.grant', 'consent', v_id::text,
      jsonb_build_object('purpose', p_kind), null);
  end if;
  return jsonb_build_object('kind', p_kind, 'version', p_version,
    'onboarded', private.complete_onboarding(v_uid));
end;
$$;
revoke all on function public.accept_legal_document(text, text) from public, anon, service_role;
grant execute on function public.accept_legal_document(text, text) to authenticated;
comment on function public.accept_legal_document(text, text) is
  'B24, 03 §4.1: records the caller''s acceptance of the current charter or privacy notice; completes the first run.';

-- 03 §4.1: "I hold a valid driving licence and valid insurance" (08 §20.8). An active member; both true; the
-- current wording. Valid 12 months (02 §6.1.5). A live, unexpired row of that wording is a no-op; an expired
-- or older one is closed (withdrawn_at, kept as proof) and replaced. No document is stored.
create function public.attest_driver(p_has_licence boolean, p_has_insurance boolean, p_version text)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.attestations;
begin
  perform private.assert_active_member(v_uid);
  if p_has_licence is not true then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'has_licence', 'rule', 'must_be_true')::text, hint = 'errors.invalid_input';
  end if;
  if p_has_insurance is not true then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'has_insurance', 'rule', 'must_be_true')::text, hint = 'errors.invalid_input';
  end if;
  if p_version is null or p_version is distinct from private.attestation_version('driver_licence_insurance') then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'version', 'rule', 'stale_version')::text, hint = 'errors.invalid_input';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  select * into v from public.attestations as a
  where a.user_id = v_uid and a.kind = 'driver_licence_insurance' and a.withdrawn_at is null;
  if found and v.text_version = p_version and v.valid_until > now() then
    return jsonb_build_object('driver_attested', true, 'valid_until', v.valid_until);
  end if;
  if found then
    update public.attestations as a set withdrawn_at = now() where a.id = v.id;
  end if;
  insert into public.attestations (user_id, kind, text_version, valid_until)
  values (v_uid, 'driver_licence_insurance', p_version, now() + interval '12 months')
  returning * into v;
  return jsonb_build_object('driver_attested', true, 'valid_until', v.valid_until);
end;
$$;
revoke all on function public.attest_driver(boolean, boolean, text) from public, anon, service_role;
grant execute on function public.attest_driver(boolean, boolean, text) to authenticated;
comment on function public.attest_driver(boolean, boolean, text) is
  'B24, 03 §4.1: records the caller''s licence-and-insurance statement for 12 months; no document is stored.';

-- 03 §4.1: grants or withdraws one of the optional consents (02 consent_purpose without the charter and the
-- privacy notice, which go through accept_legal_document). Not deleted. A <key>@v<n> version (08 §20.8); a
-- grant names the purpose's current version (private.consent_version), so a new version re-asks. A withdrawal
-- is a new row (append-only, DM-12) that records the version of the grant it closes, whatever version it
-- names, so a consent given under an older text can always be withdrawn. A grant of the version already
-- granted, or a withdrawal of a consent not granted, records nothing. 20 grants a Beirut day (08 §14.2,
-- limits.consents_per_day): every grant call that passes the input checks counts, a no-op repeat included, a
-- refused one does not. A withdrawal is never limited, so withdrawing stays as easy as giving; each recorded
-- withdrawal needs an earlier recorded grant, so the rows stay bounded. Each recorded change is audited.
create function public.record_consent(p_purpose text, p_text_version text, p_action text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_last public.consents;
  v_id bigint;
begin
  perform private.assert_not_deleted(v_uid);
  if p_purpose is null or p_purpose not in ('location_pin', 'notifications', 'live_location', 'wallet_terms') then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'purpose', 'rule', 'one_of')::text, hint = 'errors.invalid_input';
  end if;
  if p_action is null or p_action not in ('grant', 'withdraw') then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'action', 'rule', 'one_of')::text, hint = 'errors.invalid_input';
  end if;
  if p_text_version is null or char_length(p_text_version) > 64 or p_text_version !~ '^[a-z0-9_]+@v[0-9]+$' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'text_version', 'rule', 'format')::text, hint = 'errors.invalid_input';
  end if;
  if p_action = 'grant'
    and p_text_version is distinct from private.consent_version(p_purpose::public.consent_purpose) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'text_version', 'rule', 'stale_version')::text, hint = 'errors.invalid_input';
  end if;
  if p_action = 'grant' then
    perform private.rl_hit('record_consent', v_uid::text,
      (private.setting('limits.consents_per_day') #>> '{}')::integer, interval '1 day');
  end if;
  perform pg_catalog.pg_advisory_xact_lock(private.lock_key('user', v_uid));
  select * into v_last from public.consents as c
  where c.user_id = v_uid and c.purpose::text = p_purpose
  order by c.created_at desc, c.id desc limit 1;
  if (p_action = 'grant' and v_last.action = 'grant' and v_last.text_version = p_text_version)
    or (p_action = 'withdraw' and v_last.action is distinct from 'grant') then
    return jsonb_build_object('purpose', p_purpose, 'action', p_action, 'recorded', false);
  end if;
  insert into public.consents (user_id, purpose, action, text_version, source)
  values (v_uid, p_purpose::public.consent_purpose, p_action::public.consent_action,
    case when p_action = 'withdraw' then v_last.text_version else p_text_version end, 'app')
  returning id into v_id;
  perform private.audit(v_uid, 'consent.' || p_action, 'consent', v_id::text,
    jsonb_build_object('purpose', p_purpose), null);
  return jsonb_build_object('purpose', p_purpose, 'action', p_action, 'recorded', true);
end;
$$;
revoke all on function public.record_consent(text, text, text) from public, anon, service_role;
grant execute on function public.record_consent(text, text, text) to authenticated;
comment on function public.record_consent(text, text, text) is
  'B24, 03 §4.1: appends the caller''s grant or withdrawal of an optional consent (no-op when unchanged).';

revoke all on function private.legal_version(public.legal_document_kind) from public, anon, authenticated, service_role;
revoke all on function private.attestation_version(public.attestation_kind) from public, anon, authenticated, service_role;
revoke all on function private.consent_version(public.consent_purpose) from public, anon, authenticated, service_role;
revoke all on function private.complete_onboarding(uuid) from public, anon, authenticated, service_role;
