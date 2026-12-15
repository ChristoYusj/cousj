-- B43 part b (03 §4.10, §4.13; 05 M60; 08 §20.10; 02 §6.1.10; 01 §11): the data export's database side. The
-- member asks (request_data_export) and reads its state (get_data_export); the Edge Function export-my-data,
-- with the service key, builds the file from svc.export_account and closes it with svc.export_mark_ready (the
-- file is in the private exports bucket) or svc.export_mark_failed. The function itself and M60 come next.

create type public.export_status as enum ('requested', 'building', 'ready', 'expired', 'failed');

-- 02 §6.1.10. The file is {user_id}/{export_id}.zip in the exports bucket (01 §11); expires_at is 24 h after
-- ready_at; next_allowed_at is 24 h after the request (limits.exports_per_day). No client write (DM-1).
create table public.data_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  status public.export_status not null default 'requested',
  object_path text check (object_path is null or split_part(object_path, '/', 1) = user_id::text),
  requested_at timestamptz not null default now(),
  ready_at timestamptz,
  expires_at timestamptz,
  next_allowed_at timestamptz not null,
  error_code text check (error_code is null or error_code ~ '^[a-z][a-z_]{0,39}$'),
  constraint data_exports_ready_chk check (
    (status in ('ready', 'expired')) = (object_path is not null and ready_at is not null and expires_at is not null))
);
create index data_exports_user on public.data_exports (user_id, requested_at desc);
create index data_exports_expiry on public.data_exports (expires_at) where status = 'ready';
alter table public.data_exports enable row level security;
create policy data_exports_select on public.data_exports for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.data_exports from public, anon, authenticated, service_role;
grant select on public.data_exports to authenticated;

-- 01 §11: private, 20 MB, zip files only. Only export-my-data writes it, with the service key; storage.objects
-- gets no member policy (02 §7.3), so a member reads the file only through its 15-minute signed URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exports', 'exports', false, 20971520, array['application/zip'])
on conflict (id) do nothing;

-- 02 §9 (state machines): the export's edges added to the whole table so far (each step's migration replaces it).
create or replace function private.check_transition(p_table text, p_from text, p_to text) returns void
language plpgsql set search_path = ''
as $$
declare
  v_edges constant jsonb := '{
    "trips": {
      "scheduled": ["boarding", "in_progress", "lapsed", "cancelled"],
      "boarding": ["in_progress", "lapsed", "cancelled"],
      "in_progress": ["arrived", "cancelled"],
      "arrived": ["completed"]
    },
    "trip_stops": {
      "pending": ["done", "removed"]
    },
    "ride_requests": {
      "pending": ["accepted", "declined", "withdrawn", "expired", "cancelled"]
    },
    "bookings": {
      "confirmed": ["boarded", "completed", "no_show", "driver_no_show", "disputed", "cancelled_by_passenger",
        "cancelled_by_driver", "cancelled_by_system"],
      "boarded": ["completed", "disputed", "cancelled_by_driver", "cancelled_by_system"],
      "no_show": ["disputed"],
      "driver_no_show": ["disputed"],
      "completed": ["disputed"],
      "disputed": ["completed", "no_show", "driver_no_show", "cancelled_by_system"]
    },
    "data_exports": {
      "requested": ["building", "failed"],
      "building": ["ready", "failed"],
      "ready": ["expired"]
    }
  }'::jsonb;
  v_allowed text[];
begin
  if p_from is not distinct from p_to then
    return;
  end if;
  v_allowed := array(select jsonb_array_elements_text(coalesce(v_edges -> p_table -> p_from, '[]')));
  if p_to is null or not (p_to = any (v_allowed)) then
    raise exception using
      errcode = 'PT409',
      message = 'invalid_state',
      detail = json_build_object('table', p_table, 'state', p_from, 'to', p_to, 'allowed', v_allowed)::text,
      hint = 'errors.invalid_state';
  end if;
end;
$$;

create trigger data_exports_status before update of status on public.data_exports
  for each row execute function private.status_transition();

-- 08 §13.4, 06 §17: the whole catalogue so far (each step's migration replaces it), with export.requested.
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
    "booking.create": {"fields": ["trip_id"], "reason": false},
    "export.requested": {"fields": [], "reason": false}
  }'::jsonb
$$;

-- How long a build may take before the export counts as failed (the function builds it synchronously, well
-- within this; a crash or a lost connection leaves the row behind).
create function private.export_build_window() returns interval
language sql immutable parallel safe set search_path = ''
as $$ select interval '15 minutes' $$;

-- The state M60 shows (05 M60): preparing while asked or built, ready until it expires, then expired; failed,
-- or left unfinished past the build window.
create function private.export_view(e public.data_exports) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'export_id', e.id,
    'status', case
      when e.status = 'failed' then 'failed'
      when e.status in ('requested', 'building') and e.requested_at < now() - private.export_build_window()
        then 'failed'
      when e.status in ('requested', 'building') then 'preparing'
      when e.status = 'ready' and e.expires_at > now() then 'ready'
      else 'expired'
    end,
    'requested_at', e.requested_at,
    'ready_at', e.ready_at,
    'expires_at', e.expires_at)
$$;

-- When the member may ask the next export: null when now. An export counts for 24 h unless it failed (or was
-- left unfinished past the build window); with limits.exports_per_day of them in the last 24 h, the next may
-- be asked when the oldest of them stops counting.
create function private.export_next_allowed(p_uid uuid) returns timestamptz
language sql stable set search_path = ''
as $$
  select case when count(*) >= greatest(1, (private.setting('limits.exports_per_day') #>> '{}')::int)
    then min(e.next_allowed_at) end
  from public.data_exports as e
  where e.user_id = p_uid and e.next_allowed_at > now()
    and not (e.status = 'failed'
      or (e.status in ('requested', 'building') and e.requested_at < now() - private.export_build_window()))
$$;

-- 05 M60, 03 §4.10: ask for an export. Open to a suspended or banned member (their right of access; 03 §1.2),
-- closed to one being deleted. One a day (limits.exports_per_day, rate_limited with the seconds to wait); a
-- failed export does not count, and the attempts of a day are capped at the limit plus two, so a build that
-- keeps failing is not retried without end. Audited (08 §20.10). The member then calls export-my-data, which
-- builds this export.
create function public.request_data_export() returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_limit integer;
  v_next timestamptz;
  v public.data_exports;
begin
  perform private.assert_not_deleted(v_uid);
  perform pg_advisory_xact_lock(private.lock_key('data_export', v_uid));
  v_limit := greatest(1, (private.setting('limits.exports_per_day') #>> '{}')::int);
  -- An export left unfinished past the build window is failed, so it neither counts nor shows as preparing.
  update public.data_exports as e set status = 'failed', error_code = 'timeout'
  where e.user_id = v_uid and e.status in ('requested', 'building')
    and e.requested_at < now() - private.export_build_window();
  v_next := private.export_next_allowed(v_uid);
  if v_next is not null then
    raise exception using
      errcode = 'PT429',
      message = 'rate_limited',
      detail = json_build_object('limit', v_limit,
        'retry_after_s', greatest(1, ceil(extract(epoch from v_next - now())))::integer)::text,
      hint = 'errors.rate_limited';
  end if;
  perform private.rl_hit('data_export', v_uid::text, v_limit + 2, interval '1 day');
  insert into public.data_exports (user_id, next_allowed_at)
  values (v_uid, now() + interval '24 hours')
  returning * into v;
  perform private.audit(v_uid, 'export.requested', 'data_export', v.id::text);
  return jsonb_build_object(
    'export_id', v.id,
    'status', 'preparing',
    'requested_at', v.requested_at,
    'next_allowed_at', private.export_next_allowed(v_uid));
end;
$$;
revoke all on function public.request_data_export() from public, anon, service_role;
grant execute on function public.request_data_export() to authenticated;
comment on function public.request_data_export() is
  'B43, 05 M60: asks for the caller''s data export; one a day, a failed one not counted; audited.';

-- 05 M60: the caller's export, the one named or else the latest, with when the next may be asked. Another
-- member's export is not_found, as one that does not exist. Same account states as request_data_export.
create function public.get_data_export(p_export_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v public.data_exports;
begin
  perform private.assert_not_deleted(v_uid);
  select * into v from public.data_exports as e
  where e.user_id = v_uid and (p_export_id is null or e.id = p_export_id)
  order by e.requested_at desc, e.id desc
  limit 1;
  if p_export_id is not null and v.id is null then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'export_id')::text, hint = 'errors.not_found';
  end if;
  return jsonb_build_object(
    'export', case when v.id is null then null else private.export_view(v) end,
    'next_allowed_at', private.export_next_allowed(v_uid));
end;
$$;
revoke all on function public.get_data_export(uuid) from public, anon, service_role;
grant execute on function public.get_data_export(uuid) to authenticated;
comment on function public.get_data_export(uuid) is
  'B43, 05 M60: the caller''s export (the one named, or the latest) and when the next may be asked.';

-- 08 §20.10, 03 §4.10: what the export holds, the member's own rows with the columns the inventory shows the
-- member (docs/data-inventory.yaml, visible_to self): never the role badge or its source, the identity
-- provider's ids, push tokens, who granted a role, or another member's personal data (a passenger's pickup on
-- the member's trip, the driver of the member's booking). Trips as the driver; requests and bookings as the
-- passenger, each with its trip's campus, direction and time; the notifications of the last 90 days; and who
-- accessed the account: each staff action on it with the time, the staff role, the action and the reason,
-- never the staff member (08 §20.10, critic pass). Coordinates are [longitude, latitude].
create function private.export_data(p_uid uuid) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'format', 'cousj-export/1',
    'generated_at', now(),
    'account', (
      select jsonb_build_object(
        'user_id', p.id,
        'first_name', p.first_name,
        'last_name', p.last_name,
        'email', (select l.email from private.identity_links as l where l.user_id = p.id
          order by l.last_sso_at desc nulls last limit 1),
        'faculty_code', p.faculty_code,
        'home_campus_code', (select c.code from public.campuses as c where c.id = p.home_campus_id),
        'verified_at', p.verified_at,
        'account_status', pp.account_status,
        'suspended_until', pp.suspended_until,
        'status_changed_at', pp.status_changed_at,
        'onboarded_at', pp.onboarded_at,
        'locale', pp.locale,
        'accept_invites', pp.accept_invites,
        'deletion_requested_at', pp.deletion_requested_at,
        'created_at', pp.created_at,
        'updated_at', pp.updated_at)
      from public.profiles as p join public.profile_private as pp on pp.user_id = p.id
      where p.id = p_uid),
    'roles', (
      select coalesce(jsonb_agg(jsonb_build_object('role', r.role, 'granted_at', r.granted_at)
        order by r.granted_at), '[]')
      from public.user_roles as r where r.user_id = p_uid),
    'attestations', (
      select coalesce(jsonb_agg(jsonb_build_object('kind', a.kind, 'text_version', a.text_version,
          'attested_at', a.attested_at, 'valid_until', a.valid_until, 'withdrawn_at', a.withdrawn_at)
        order by a.attested_at, a.id), '[]')
      from public.attestations as a where a.user_id = p_uid),
    'consents', (
      select coalesce(jsonb_agg(jsonb_build_object('purpose', c.purpose, 'action', c.action,
          'text_version', c.text_version, 'source', c.source, 'at', c.created_at)
        order by c.created_at, c.id), '[]')
      from public.consents as c where c.user_id = p_uid),
    'blocks', (
      select coalesce(jsonb_agg(jsonb_build_object('blocked_id', b.blocked_id, 'at', b.created_at)
        order by b.created_at), '[]')
      from public.blocks as b where b.blocker_id = p_uid),
    'trips', (
      select coalesce(jsonb_agg(jsonb_build_object(
          'trip_id', t.id,
          'occurrence_date', t.occurrence_date,
          'campus_code', c.code,
          'direction', t.direction,
          'start_label', t.home_label,
          'start_point', jsonb_build_array(
            extensions.st_x(t.home_pin::extensions.geometry), extensions.st_y(t.home_pin::extensions.geometry)),
          'departure_at', t.departure_at,
          'latest_arrival_at', t.latest_arrival_at,
          'planned_arrival_at', t.planned_arrival_at,
          'seats_total', t.seats_total,
          'seats_booked', t.seats_booked,
          'status', t.status,
          'route_distance_m', t.route_distance_m,
          'route_duration_s', t.route_duration_s,
          'notes', t.notes,
          'created_at', t.created_at,
          'updated_at', t.updated_at,
          'stops', (
            select coalesce(jsonb_agg(jsonb_build_object('seq', s.seq, 'kind', s.kind, 'label', s.label,
                'planned_eta_at', s.planned_eta_at, 'status', s.status) order by s.seq), '[]')
            from public.trip_stops as s
            where s.trip_id = t.id and (s.owner_id = p_uid or s.kind = 'destination')))
        order by t.departure_at, t.id), '[]')
      from public.trips as t join public.campuses as c on c.id = t.campus_id
      where t.driver_id = p_uid),
    'requests', (
      select coalesce(jsonb_agg(jsonb_build_object(
          'request_id', r.id,
          'kind', r.kind,
          'scope', r.scope,
          'trip', jsonb_build_object('campus_code', c.code, 'direction', t.direction, 'departure_at', t.departure_at),
          'pickup_label', r.pickup_label,
          'pickup_point', jsonb_build_array(
            extensions.st_x(r.pickup_point::extensions.geometry), extensions.st_y(r.pickup_point::extensions.geometry)),
          'note', r.note,
          'status', r.status,
          'closed_reason', r.closed_reason,
          'expires_at', r.expires_at,
          'decided_at', r.decided_at,
          'created_at', r.created_at)
        order by r.created_at, r.id), '[]')
      from public.ride_requests as r
      join public.trips as t on t.id = r.trip_id
      join public.campuses as c on c.id = t.campus_id
      where r.passenger_id = p_uid),
    'bookings', (
      select coalesce(jsonb_agg(jsonb_build_object(
          'booking_id', b.id,
          'status', b.status,
          'trip', jsonb_build_object('campus_code', c.code, 'direction', t.direction, 'departure_at', t.departure_at),
          'pickup_label', b.pickup_label,
          'window_start_at', b.window_start_at,
          'window_end_at', b.window_end_at,
          'confirmed_at', b.confirmed_at,
          'free_cancel_until', b.free_cancel_until,
          'cancelled_at', b.cancelled_at,
          'created_at', b.created_at)
        order by b.created_at, b.id), '[]')
      from public.bookings as b
      join public.trips as t on t.id = b.trip_id
      join public.campuses as c on c.id = t.campus_id
      where b.passenger_id = p_uid),
    'notifications', (
      select coalesce(jsonb_agg(jsonb_build_object('type', n.type, 'ctx', n.ctx, 'read_at', n.read_at,
          'at', n.created_at) order by n.created_at, n.id), '[]')
      from public.notifications as n
      where n.user_id = p_uid and n.created_at > now() - interval '90 days'),
    'staff_access', (
      select coalesce(jsonb_agg(jsonb_build_object('at', a.at, 'role', a.actor_kind, 'action', a.action,
          'reason', a.reason) order by a.at, a.id), '[]')
      from private.audit_log as a
      where a.entity = 'user' and a.entity_id = p_uid::text and a.actor_kind in ('moderator', 'admin')))
$$;
revoke all on function private.export_data(uuid) from public, anon, authenticated, service_role;

-- 03 §4.10, §4.13: export-my-data's read. It names an export the member asked for, never a member, so the
-- service cannot export an account nobody asked to export; it takes the export once (requested → building)
-- and returns the member's data. An account being deleted is not exported (account_inactive).
create function svc.export_account(p_export_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v public.data_exports;
begin
  select * into v from public.data_exports as e where e.id = p_export_id for update;
  if v.id is null then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'export_id')::text, hint = 'errors.not_found';
  end if;
  if v.status <> 'requested' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['requested'])::text,
      hint = 'errors.invalid_state';
  end if;
  perform private.assert_not_deleted(v.user_id);
  update public.data_exports as e set status = 'building' where e.id = v.id;
  return jsonb_build_object('export_id', v.id, 'user_id', v.user_id, 'data', private.export_data(v.user_id));
end;
$$;
revoke all on function svc.export_account(uuid) from public, anon, authenticated;
grant execute on function svc.export_account(uuid) to service_role;
comment on function svc.export_account(uuid) is
  'B43, 03 §4.10: export-my-data''s read; takes a requested export once and returns its member''s data.';

-- 03 §4.10: the file is stored. Only at {user_id}/{export_id}.zip (01 §11), only once; ready for 24 h, and the
-- member is told (export.ready, in the inbox and as a push for when the app was closed).
-- Refused (invalid_state) once the export has failed, a build past its window included: export-my-data then
-- deletes the file it stored, so no file outlives its row's state (review round 1).
create function svc.export_mark_ready(p_export_id uuid, p_object_path text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v public.data_exports;
begin
  select * into v from public.data_exports as e where e.id = p_export_id for update;
  if v.id is null then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'export_id')::text, hint = 'errors.not_found';
  end if;
  if v.status <> 'building' then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['building'])::text,
      hint = 'errors.invalid_state';
  end if;
  if p_object_path is distinct from v.user_id::text || '/' || v.id::text || '.zip' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'object_path', 'rule', 'export_path')::text, hint = 'errors.invalid_input';
  end if;
  update public.data_exports as e
  set status = 'ready', object_path = p_object_path, ready_at = now(), expires_at = now() + interval '24 hours'
  where e.id = v.id
  returning * into v;
  perform private.emit('export.ready', v.user_id, jsonb_build_object('export_id', v.id), 'export.ready:' || v.id);
  return jsonb_build_object('export_id', v.id, 'user_id', v.user_id, 'object_path', v.object_path,
    'expires_at', v.expires_at);
end;
$$;
revoke all on function svc.export_mark_ready(uuid, text) from public, anon, authenticated;
grant execute on function svc.export_mark_ready(uuid, text) to service_role;
comment on function svc.export_mark_ready(uuid, text) is
  'B43, 03 §4.10: the export''s file is stored at <member>/<export>.zip; ready for 24 h; export.ready sent.';

-- 03 §4.10: the build failed; the error is a code (never a message, which could hold data). A failed export
-- does not count against the member's day.
create function svc.export_mark_failed(p_export_id uuid, p_error_code text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v public.data_exports;
begin
  if p_error_code is null or p_error_code !~ '^[a-z][a-z_]{0,39}$' then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'error_code', 'rule', 'code')::text, hint = 'errors.invalid_input';
  end if;
  select * into v from public.data_exports as e where e.id = p_export_id for update;
  if v.id is null then
    raise exception using errcode = 'PT404', message = 'not_found',
      detail = json_build_object('field', 'export_id')::text, hint = 'errors.not_found';
  end if;
  if v.status not in ('requested', 'building') then
    raise exception using errcode = 'PT409', message = 'invalid_state',
      detail = json_build_object('state', v.status, 'allowed', array['requested', 'building'])::text,
      hint = 'errors.invalid_state';
  end if;
  update public.data_exports as e set status = 'failed', error_code = p_error_code where e.id = v.id;
  return jsonb_build_object('export_id', v.id, 'status', 'failed');
end;
$$;
revoke all on function svc.export_mark_failed(uuid, text) from public, anon, authenticated;
grant execute on function svc.export_mark_failed(uuid, text) to service_role;
comment on function svc.export_mark_failed(uuid, text) is
  'B43, 03 §4.10: the export''s build failed, with an error code; a failed export does not count.';
