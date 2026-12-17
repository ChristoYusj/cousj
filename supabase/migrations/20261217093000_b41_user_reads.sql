-- B41 part 1, the database reads of the console's users page (design 06 §9.5, §6.5; AC-16, AC-20; 08 §23):
-- admin_search_users and admin_get_user, both moderator or admin with MFA (private.require_staff).
-- admin_search_users(p_mode, p_query): 'email' is a full address, compared in lower case, 0 or 1 row; 'name' is a
--   fragment of at least 3 characters, a case- and accent-insensitive substring of the full name, at most 20
--   rows by similarity and more_results when a 21st matches. No empty query, no wildcard (the fragment is
--   escaped), no listing, no export. 30 calls in 10 minutes per staff member, then rate_limited (06 §6.5). Each
--   call is audited as user.search with {mode, query_length, result_ids}, never the query text (06 §6.1).
--   A row: user_id, display_name, account_status, staff_roles, member_since (YYYY-MM, Beirut); no member role,
--   no faculty (AC-20, S0-19, S0-20).
-- admin_get_user(p_user_id): the member detail, audited as user.view. The e-mail key exists for an admin only;
--   verified (boolean) and the staff-only verified_on (the date the mark was earned, from profiles.verified_at)
--   exist in this DTO and in no member read (S0-35, S0-38); no badge and no badge_source (AC-20); no location of
--   any kind. Left out of this part: sanctions (B40's moderation_actions), late arrivals (B38c's kind), vehicle
--   (X1), ratings (X4); the page and the ledger button come with the console parts.
-- audit_catalogue is replaced whole: main's list when this lands plus user.search and user.view.

create or replace function private.audit_catalogue() returns jsonb
language sql immutable set search_path = ''
as $$
  select '{
    "role.grant": {"fields": ["role"], "reason": true},
    "role.revoke": {"fields": ["role"], "reason": true},
    "role.bootstrap": {"fields": ["role"], "reason": true},
    "consent.grant": {"fields": ["purpose"], "reason": false},
    "consent.withdraw": {"fields": ["purpose"], "reason": false},
    "trip.publish": {"fields": ["campus_id", "direction"], "reason": false},
    "trip.edit": {"fields": ["edit_seq", "changed"], "reason": false},
    "booking.create": {"fields": ["trip_id"], "reason": false},
    "report.create": {"fields": ["target_kind"], "reason": false},
    "block.system_cancel": {"fields": ["trip_id", "booking_id"], "reason": false},
    "console.access_denied": {"fields": ["cause"], "reason": false},
    "console.session_start": {"fields": [], "reason": false},
    "user.search": {"fields": ["mode", "query_length", "result_ids"], "reason": false},
    "user.view": {"fields": [], "reason": false}
  }'::jsonb
$$;

-- Calendar months back from an instant, counted in Beirut time and never in the session zone (CLAUDE.md: business
-- time is Asia/Beirut). A seam: the test fixes the instant and changes the session zone (review round 3).
create function private.months_before(p_at timestamptz, p_months integer) returns timestamptz
language sql immutable parallel safe set search_path = ''
as $$
  select ((p_at at time zone 'Asia/Beirut') - make_interval(months => p_months)) at time zone 'Asia/Beirut'
$$;
revoke all on function private.months_before(timestamptz, integer) from public, anon, authenticated, service_role;

create function public.admin_search_users(p_mode text, p_query text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_query text := regexp_replace(btrim(coalesce(p_query, ''), E' \t\r\n'), '\s+', ' ', 'g');
  v_key text;
  v_ids uuid[];
  v_rows jsonb;
  v_more boolean := false;
begin
  if p_mode is null or p_mode not in ('email', 'name') then
    raise exception using
      errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'mode', 'rule', 'enum')::text, hint = 'errors.invalid_input';
  end if;
  -- The minimum counts the characters that are searched: unaccent drops a combining mark, so 'a' plus two
  -- accents is 3 characters typed and 1 searched (review round 1).
  v_key := lower(extensions.unaccent('extensions.unaccent'::regdictionary, v_query));
  if p_mode = 'name' and char_length(btrim(v_key)) < 3 then
    raise exception using
      errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'query', 'rule', 'min_length')::text, hint = 'errors.invalid_input';
  end if;
  if (p_mode = 'email' and char_length(v_query) > 254) or (p_mode = 'name' and char_length(v_query) > 100) then
    raise exception using
      errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'query', 'rule', 'max_length')::text, hint = 'errors.invalid_input';
  end if;
  if p_mode = 'email' and v_query !~ '^[^@\s]+@[^@\s]+$' then
    raise exception using
      errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'query', 'rule', 'format')::text, hint = 'errors.invalid_input';
  end if;
  -- 06 §6.5: after the input checks, so a refused call (the raise rolls the hit back) costs nothing.
  perform private.rl_hit('admin_search_users', v_actor::text, 30, interval '10 minutes');

  if p_mode = 'email' then
    select coalesce(array_agg(x.user_id), '{}') into v_ids
    from (
      select l.user_id from private.identity_links as l
      where lower(l.email) = lower(v_query)
      order by l.user_id limit 20
    ) as x;
  else
    -- AC-16: a substring, never a pattern: the LIKE metacharacters of the fragment are escaped.
    select coalesce(array_agg(x.id order by x.sim desc, x.id), '{}') into v_ids
    from (
      select p.id, extensions.similarity(private.search_key(p.first_name, p.last_name), v_key) as sim
      from public.profiles as p
      where private.search_key(p.first_name, p.last_name)
        like '%' || replace(replace(replace(v_key, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
      order by sim desc, p.id limit 21
    ) as x;
    if cardinality(v_ids) > 20 then
      v_more := true;
      v_ids := v_ids[1:20];
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', p.id,
      'display_name', p.first_name || ' ' || p.last_name,
      'account_status', pp.account_status,
      'staff_roles', coalesce((select jsonb_agg(r.role order by r.role) from public.user_roles as r where r.user_id = p.id), '[]'::jsonb),
      'member_since', to_char(p.created_at at time zone 'Asia/Beirut', 'YYYY-MM')
    ) order by array_position(v_ids, p.id)), '[]'::jsonb) into v_rows
  from public.profiles as p
  join public.profile_private as pp on pp.user_id = p.id
  where p.id = any (v_ids);

  perform private.audit(v_actor, 'user.search', 'search', v_actor::text,
    jsonb_build_object('mode', p_mode, 'query_length', char_length(v_query), 'result_ids', to_jsonb(v_ids)));
  return jsonb_build_object('rows', v_rows, 'more_results', v_more);
end;
$$;
revoke all on function public.admin_search_users(text, text) from public, anon, service_role;
grant execute on function public.admin_search_users(text, text) to authenticated;
comment on function public.admin_search_users(text, text) is
  'Staff user search (06 §9.5, AC-16): an exact e-mail or a name fragment of 3+ characters, at most 20 rows, 30 calls in 10 minutes per staff member; moderator or admin with MFA; audited as user.search with the result ids.';

create function public.admin_get_user(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor constant uuid := private.require_staff('moderator');
  v_months integer;
  v_since timestamptz;
  v_dto jsonb;
begin
  if p_user_id is null then
    raise exception using
      errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'user_id', 'rule', 'required')::text, hint = 'errors.invalid_input';
  end if;
  v_months := (private.setting('reliability.window') #>> '{}')::integer;
  v_since := private.months_before(now(), v_months);

  select jsonb_build_object(
      'user_id', p.id,
      'display_name', p.first_name || ' ' || p.last_name,
      'faculty', f.name,
      'account_status', pp.account_status,
      'suspended_until', pp.suspended_until,
      'member_since', to_char(p.created_at at time zone 'Asia/Beirut', 'YYYY-MM-DD'),
      'last_sign_in', (select to_char(l.last_sso_at at time zone 'Asia/Beirut', 'YYYY-MM-DD')
                       from private.identity_links as l where l.user_id = p.id),
      'verified', p.verified_at is not null,
      'verified_on', to_char(p.verified_at at time zone 'Asia/Beirut', 'YYYY-MM-DD'),
      'attestations', jsonb_build_object(
        'age_18_plus', (select to_char(a.attested_at at time zone 'Asia/Beirut', 'YYYY-MM-DD')
                        from public.attestations as a
                        where a.user_id = p.id and a.kind = 'age_18_plus' and a.withdrawn_at is null),
        'driving', (select to_char(a.attested_at at time zone 'Asia/Beirut', 'YYYY-MM-DD')
                    from public.attestations as a
                    where a.user_id = p.id and a.kind = 'driver_licence_insurance' and a.withdrawn_at is null),
        'charter', (select jsonb_build_object('version', c.text_version,
                      'on', to_char(c.created_at at time zone 'Asia/Beirut', 'YYYY-MM-DD'))
                    from public.consents as c
                    where c.user_id = p.id and c.purpose = 'charter' and c.action = 'grant'
                    order by c.created_at desc, c.id desc limit 1)),
      'reports', jsonb_build_object(
        'received', (select count(*) from public.reports as r where r.target_user_id = p.id),
        'filed', (select count(*) from public.reports as r where r.reporter_id = p.id)),
      'reliability', jsonb_build_object(
        'window_months', v_months,
        'no_shows', (select count(*) from public.reliability_events as e
                     where e.user_id = p.id and e.kind = 'no_show' and e.status = 'confirmed' and e.created_at >= v_since),
        'late_cancellations', (select count(*) from public.reliability_events as e
                     where e.user_id = p.id and e.kind = 'late_cancel' and e.status = 'confirmed' and e.created_at >= v_since)),
      'blocks', jsonb_build_object(
        'system_cancellations', (select count(*) from private.audit_log as a
                                 where a.action = 'block.system_cancel' and a.actor_id = p.id)),
      'staff_roles', coalesce((select jsonb_agg(r.role order by r.role) from public.user_roles as r where r.user_id = p.id), '[]'::jsonb)
    ) || case when private.has_role(v_actor, 'admin')
      then jsonb_build_object('email', (select l.email from private.identity_links as l where l.user_id = p.id))
      else '{}'::jsonb end
  into v_dto
  from public.profiles as p
  join public.profile_private as pp on pp.user_id = p.id
  left join public.faculties as f on f.code = p.faculty_code
  where p.id = p_user_id;
  if v_dto is null then
    raise exception using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';
  end if;
  perform private.audit(v_actor, 'user.view', 'user', p_user_id::text);
  return v_dto;
end;
$$;
revoke all on function public.admin_get_user(uuid) from public, anon, service_role;
grant execute on function public.admin_get_user(uuid) to authenticated;
comment on function public.admin_get_user(uuid) is
  'Staff member detail (06 §9.5): moderator or admin with MFA; the e-mail key for an admin only; verified and the staff-only verified_on; no badge, no location; audited as user.view.';
