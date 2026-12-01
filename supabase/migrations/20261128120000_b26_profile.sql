-- B26, the database part (design 02 §5.5, §6.1.1, §6.1.2, §7.1, §13, DM-5; 03 §1.2, DL-19, T-VER-6, T-VER-10; 05
-- M15, M35, M44, M64; 08 §6.3, §6.4, §9.1): the Verified milestone column `profiles.verified_at` and its reader
-- private.is_verified (02 §13.3: both ship here, with the first reads of the mark, so no stub), the caller's own
-- profile read and edits, the faculty list and the person card. The mark leaves the database only as the
-- boolean `verified`; the date is granted to no API role. The name is the IdP's and has no input here. Left for
-- later steps: the setter private.mark_verified with the first completions (B38), the ride-context branches of
-- private.in_ride_context (B31, B33, B35), the photo (X1), the car and the reliability and rating counts (X1,
-- X4), the context trip's weekly days on the person card (with the trips), and the staff-only date (06's
-- admin_get_user).

-- 02 §6.1.1, §5.5: the instant of the first completed ride or drive with a completed booking; never cleared,
-- never granted to a member (the column grant of B09 lists the member-visible columns only).
alter table public.profiles add column verified_at timestamptz;

-- 02 §5.5: the boolean every member-facing read returns as `verified`. Owner only, and no rls_* wrapper: a
-- callable helper would answer for any uuid.
create function private.is_verified(p_uid uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select p.verified_at is not null from public.profiles as p where p.id = p_uid), false)
$$;
revoke all on function private.is_verified(uuid) from public, anon, authenticated, service_role;

-- 05 M15, M44; 02 §7.1: the caller's own card. Its own USJ e-mail from the identity row (S0-124: never to anyone
-- else), `verified` (T-VER-6: also while suspended), the faculty the member added and its home campus (only
-- here, S0-124). Open to a member not deleted (03 §1.2 assert_not_deleted). Never the badge, a role, the status
-- (get_my_account_state's), an IdP id or verified_at.
create function public.get_my_profile() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.profiles;
begin
  perform private.assert_not_deleted(v_uid);
  select * into v from public.profiles as p where p.id = v_uid;
  return jsonb_build_object(
    'id', v.id,
    'first_name', v.first_name,
    'last_name', v.last_name,
    'email', (select l.email from private.identity_links as l where l.user_id = v_uid),
    'verified', private.is_verified(v_uid),
    'faculty', (select jsonb_build_object('code', f.code, 'name', f.name)
                from public.faculties as f where f.code = v.faculty_code),
    'home_campus_id', v.home_campus_id,
    'is_demo', v.is_demo
  );
end;
$$;
revoke all on function public.get_my_profile() from public, anon, service_role;
grant execute on function public.get_my_profile() to authenticated;
comment on function public.get_my_profile() is
  'B26, 05 M15 and M44: the caller''s own profile, its own e-mail and its Verified mark as a boolean.';

-- 05 M44, first run's About you (S0-141): the active faculties in their order. Reference data every member
-- already reads (faculties_select); a closed faculty is never offered.
create function public.list_faculties() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_not_deleted((select auth.uid()));
  return coalesce((
    select jsonb_agg(jsonb_build_object('code', f.code, 'name', f.name, 'kind', f.kind, 'campus_id', f.campus_id)
                     order by f.sort, f.name, f.code)
    from public.faculties as f where f.active
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.list_faculties() from public, anon, service_role;
grant execute on function public.list_faculties() to authenticated;
comment on function public.list_faculties() is 'B26, 05 M44: the active faculties, for the optional faculty picker.';

-- 05 M44; 02 §6.1.1, §13: an active member sets or clears its optional faculty and home campus (null clears).
-- A new value must be an active faculty or campus; the member's current one may be kept after it closes. The
-- same values again change nothing (natural idempotency). Returns the profile as get_my_profile reads it.
create function public.update_my_profile(p_faculty_code text, p_home_campus_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.profiles;
begin
  perform private.assert_active_member(v_uid);
  select * into v from public.profiles as p where p.id = v_uid for update;
  if p_faculty_code is not null and p_faculty_code is distinct from v.faculty_code
     and not exists (select 1 from public.faculties as f where f.code = p_faculty_code and f.active) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'faculty_code', 'rule', 'one_of')::text, hint = 'errors.invalid_input';
  end if;
  if p_home_campus_id is not null and p_home_campus_id is distinct from v.home_campus_id
     and not exists (select 1 from public.campuses as c where c.id = p_home_campus_id and c.active) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'home_campus_id', 'rule', 'one_of')::text, hint = 'errors.invalid_input';
  end if;
  update public.profiles as p set faculty_code = p_faculty_code, home_campus_id = p_home_campus_id
  where p.id = v_uid and (p.faculty_code, p.home_campus_id) is distinct from (p_faculty_code, p_home_campus_id);
  return public.get_my_profile();
end;
$$;
revoke all on function public.update_my_profile(text, uuid) from public, anon, service_role;
grant execute on function public.update_my_profile(text, uuid) to authenticated;
comment on function public.update_my_profile(text, uuid) is
  'B26, 05 M44: set or clear the caller''s optional faculty and home campus; the name stays the IdP''s.';

-- 05 M64; 02 §6.1.2; 08 §9.1: an active member's language and "Drivers may invite me". A null leaves that
-- preference as it was; the locale is one the column allows. Returns both preferences.
create function public.update_my_preferences(p_locale text, p_accept_invites boolean) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.profile_private;
begin
  perform private.assert_active_member(v_uid);
  if p_locale is not null and p_locale not in ('en', 'fr', 'ar') then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'locale', 'rule', 'one_of')::text, hint = 'errors.invalid_input';
  end if;
  update public.profile_private as pp
  set locale = coalesce(p_locale, pp.locale), accept_invites = coalesce(p_accept_invites, pp.accept_invites)
  where pp.user_id = v_uid
    and (pp.locale, pp.accept_invites) is distinct from
        (coalesce(p_locale, pp.locale), coalesce(p_accept_invites, pp.accept_invites));
  select * into v from public.profile_private as pp where pp.user_id = v_uid;
  return jsonb_build_object('locale', v.locale, 'accept_invites', v.accept_invites);
end;
$$;
revoke all on function public.update_my_preferences(text, boolean) from public, anon, service_role;
grant execute on function public.update_my_preferences(text, boolean) to authenticated;
comment on function public.update_my_preferences(text, boolean) is
  'B26, 05 M64: the caller''s language and whether drivers may invite it from its pins.';

-- 05 M35; 02 §7.1, DM-5; 08 §6.3, §6.4: another member's card, only inside the caller's ride context
-- (private.in_ride_context: until B31, B33 and B35, the caller itself), else not_found, the same answer for a
-- hidden member, a blocked one and an id that does not exist. The full name, `verified` as a boolean, the
-- faculty the member added (riders see it on this card only, S0-36) and the demo marker. Never the e-mail, the
-- home campus, the badge, a role, the status, an IdP id or anything about the mark but the boolean.
create function public.get_person_card(p_user_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.profiles;
begin
  perform private.assert_active_member(v_uid);
  if private.in_ride_context(v_uid, p_user_id) then
    select * into v from public.profiles as p where p.id = p_user_id;
  end if;
  if v.id is null then
    raise exception using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';
  end if;
  return jsonb_build_object(
    'id', v.id,
    'first_name', v.first_name,
    'last_name', v.last_name,
    'verified', private.is_verified(v.id),
    'faculty', (select jsonb_build_object('code', f.code, 'name', f.name)
                from public.faculties as f where f.code = v.faculty_code),
    'is_demo', v.is_demo
  );
end;
$$;
revoke all on function public.get_person_card(uuid) from public, anon, service_role;
grant execute on function public.get_person_card(uuid) to authenticated;
comment on function public.get_person_card(uuid) is
  'B26, 05 M35: another member''s person card inside the caller''s ride context, else not_found.';
