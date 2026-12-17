-- B43 part a (05 M59; 08 §20.8, §20.9; 03 §4.1): list_my_consents, the caller's own consents as the Consents
-- page shows them. No table or column is added; record_consent (B24) already records grants and withdrawals.

-- 05 M59: one entry per purpose, in the page's order (the charter, the privacy notice, location for pins, live
-- location, notifications; the wallet terms last, only while features.wallet is on, X6). Each entry gives the
-- latest row of that purpose (append-only, so the latest row is the state: 'granted', 'withdrawn', or 'none'
-- when there is no row), its text version and time, the purpose's current version (the newest published text
-- for the charter, the privacy notice, the live-location notice and the wallet terms; the constant for the two
-- short texts, private.consent_version), and up_to_date, true only when the latest row grants the current
-- version (08 §20.8: a new version re-asks). Only the caller's rows; open to a suspended or banned member as
-- the rest of the privacy centre is (05 §3.1), closed to one being deleted (03 §1.2).
create function public.list_my_consents() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_wallet constant boolean := coalesce((private.setting('features.wallet') #>> '{}')::boolean, false);
begin
  perform private.assert_not_deleted(v_uid);
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'purpose', p.purpose,
        'state', case l.action when 'grant' then 'granted' when 'withdraw' then 'withdrawn' else 'none' end,
        'version', l.text_version,
        'at', l.created_at,
        'current_version', p.current_version,
        'up_to_date', coalesce(l.action = 'grant' and l.text_version = p.current_version, false)
      ) order by p.ord), '[]'::jsonb)
    from (
      select x.purpose, x.ord, case x.purpose
          when 'charter' then private.legal_version('charter')
          when 'privacy_notice' then private.legal_version('privacy_notice')
          else private.consent_version(x.purpose)
        end as current_version
      from (values ('charter'::public.consent_purpose, 1), ('privacy_notice', 2), ('location_pin', 3),
        ('live_location', 4), ('notifications', 5), ('wallet_terms', 6)) as x (purpose, ord)
      where x.purpose <> 'wallet_terms' or v_wallet
    ) as p
    left join lateral (
      select c.action, c.text_version, c.created_at from public.consents as c
      where c.user_id = v_uid and c.purpose = p.purpose
      order by c.created_at desc, c.id desc
      limit 1
    ) as l on true
  );
end;
$$;
revoke all on function public.list_my_consents() from public, anon, service_role;
grant execute on function public.list_my_consents() to authenticated;
comment on function public.list_my_consents() is
  'B43, 05 M59: the caller''s own consents, each purpose''s latest state and version beside its current version.';
