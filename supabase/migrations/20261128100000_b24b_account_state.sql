-- B24 part b (design 02 §7.1, §6.1.8, DM-2; 05 M01, M06, M09, M66, §6.1, §7.6; 08 §5.4 step 5, §5.10): the
-- two first-run reads. get_legal_document gives the current published text of a kind to a signed-in member,
-- never to anon (the student's answer Q84 b, Sat 28 Nov 2026); get_my_account_state gives the caller its own
-- account state, which the boot runner routes on. Both are open to a suspended or banned member (Q84 a; 02
-- §7.1) and closed to one being deleted (03 §1.2 assert_not_deleted). No table or column is added. Left for
-- later steps: the moderation reason code and action id (B40, moderation_actions) and the deletion blockers
-- summary (B43, get_deletion_blockers).

-- 05 M06, M66; 02 §6.1.8: the newest published version of a kind (a draft or a text published later is never
-- returned), or not_found. Every member may already read the published texts (legal_documents_select).
create function public.get_legal_document(p_kind text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.legal_documents;
begin
  perform private.assert_not_deleted(v_uid);
  if p_kind is null or p_kind not in ('charter', 'privacy_notice', 'live_location_notice', 'wallet_terms', 'licences') then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'kind', 'rule', 'one_of')::text, hint = 'errors.invalid_input';
  end if;
  select * into v from public.legal_documents as d
  where d.kind = p_kind::public.legal_document_kind and d.published_at is not null and d.published_at <= now()
  order by d.published_at desc, d.created_at desc
  limit 1;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';
  end if;
  return jsonb_build_object('kind', v.kind, 'version', v.version, 'title', v.title, 'body_md', v.body_md,
    'published_at', v.published_at);
end;
$$;
revoke all on function public.get_legal_document(text) from public, anon, service_role;
grant execute on function public.get_legal_document(text) to authenticated;
comment on function public.get_legal_document(text) is
  'B24, 05 M06 and M66: the current published text of a legal document kind, to a signed-in member only.';

-- 02 §7.1; 05 §6.1, §7.6, M09; 08 §5.4 step 5: the caller's own account state. `status` is the one
-- assert_active_member acts on (a suspension that has ended reads active), with `suspended_until` while it
-- runs; `onboarded` is the onboarded_at stamp (02 §5.2); `age_confirmed` a live 18+ attestation of any
-- wording (v1 never re-asks it, 08 §5.10); `documents_awaiting` the charter and the privacy notice whose current version the caller's latest consent
-- does not grant (version null when none is published, so the first run fails closed); `driver_attested` a
-- live, unexpired driver attestation of the current wording (05 M08 asks again otherwise); `roles` the caller's
-- own staff roles; then the caller's preferences and deletion request from profile_private. Never badge_source
-- or the badge, an IdP id, the e-mail or another member's row (02 §7.1).
create function public.get_my_account_state() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.profile_private;
  v_suspended boolean;
begin
  perform private.assert_not_deleted(v_uid);
  select * into v from public.profile_private as pp where pp.user_id = v_uid;
  v_suspended := v.account_status = 'suspended' and v.suspended_until > now();
  return jsonb_build_object(
    'status', case
      when v.account_status = 'banned' then 'banned'
      when v_suspended then 'suspended'
      else 'active'
    end,
    'suspended_until', case when v_suspended then v.suspended_until end,
    'status_changed_at', v.status_changed_at,
    'onboarded', v.onboarded_at is not null,
    'onboarded_at', v.onboarded_at,
    'age_confirmed', exists (
      select 1 from public.attestations as a
      where a.user_id = v_uid and a.kind = 'age_18_plus' and a.withdrawn_at is null),
    'documents_awaiting', coalesce((
      select jsonb_agg(jsonb_build_object('kind', k.kind, 'version', k.version) order by k.kind)
      from (
        select d.kind, private.legal_version(d.kind) as version
        from (values ('charter'::public.legal_document_kind), ('privacy_notice')) as d (kind)
      ) as k
      where (
        select c.action = 'grant' and c.text_version = k.version
        from public.consents as c
        where c.user_id = v_uid and c.purpose::text = k.kind::text
        order by c.created_at desc, c.id desc
        limit 1
      ) is not true
    ), '[]'::jsonb),
    'driver_attested', exists (
      select 1 from public.attestations as a
      where a.user_id = v_uid and a.kind = 'driver_licence_insurance' and a.withdrawn_at is null
        and a.text_version = private.attestation_version('driver_licence_insurance')
        and (a.valid_until is null or a.valid_until > now())),
    'roles', coalesce((
      select jsonb_agg(r.role order by r.role) from public.user_roles as r where r.user_id = v_uid
    ), '[]'::jsonb),
    'locale', v.locale,
    'accept_invites', v.accept_invites,
    'deletion_requested_at', v.deletion_requested_at
  );
end;
$$;
revoke all on function public.get_my_account_state() from public, anon, service_role;
grant execute on function public.get_my_account_state() to authenticated;
comment on function public.get_my_account_state() is
  'B24, 02 §7.1, 05 §6.1: the caller''s own account state for the boot runner (also while suspended or banned).';
