-- B03c, the end of P1-DB-1 (design 02 §13.2): private.audit_log (02 §6.13.5, 08 §13.4), append-only and
-- hash-chained; private.audit() (03 §1.7); private.verify_audit_chain(); private.job_runs (02 §6.13.4).

-- 08 §13.4 and 06 §5.6: a diff never carries a coordinate, an e-mail, a phone number, a message body or a
-- token. Keys and values are refused by shape, through nested objects and arrays. A phone is 8 to 15
-- digits in at most 20 characters (so a UUID or an ISO date is not one); a number with 1 to 3 integer
-- digits and 4 or more decimals is a coordinate.
create function private.diff_ok(d jsonb) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  v_key text;
  v_value jsonb;
  v_text text;
begin
  case jsonb_typeof(d)
    when 'object' then
      for v_key, v_value in select f.key, f.value from jsonb_each(d) as f loop
        if v_key ~* '^(lat|lng|lon|latitude|longitude|coordinates?|location|geom|geography|pin|email|e_mail|phone|phone_number|body|message|text|token|access_token|refresh_token|jwt|password|secret)$' then
          return false;
        end if;
        if not private.diff_ok(v_value) then
          return false;
        end if;
      end loop;
    when 'array' then
      for v_value in select jsonb_array_elements(d) loop
        if not private.diff_ok(v_value) then
          return false;
        end if;
      end loop;
    when 'string' then
      v_text := d #>> '{}';
      if v_text ~* '[^@[:space:]]+@[^@[:space:]]+\.[a-z]{2,}'
        or (v_text ~ '^\+?[0-9 ()-]{8,20}$' and v_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}'
            and length(regexp_replace(v_text, '[^0-9]', '', 'g')) between 8 and 15)
        or v_text ~ '^-?[0-9]{1,3}\.[0-9]{4,}([[:space:]]*,[[:space:]]*-?[0-9]{1,3}\.[0-9]{4,})?$'
        or v_text ~ '^eyJ[A-Za-z0-9_-]+\.' then
        return false;
      end if;
    when 'number' then
      if (d #>> '{}') ~ '^-?[0-9]{1,3}\.[0-9]{4,}$' then
        return false;
      end if;
    else
      null;
  end case;
  return true;
end;
$$;

create table private.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid, -- no foreign key (02 §6.13.5): the trail outlives the account
  actor_kind public.actor_kind not null,
  action text not null check (action ~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'),
  entity text not null,
  entity_id text not null,
  diff jsonb not null default '{}' check (jsonb_typeof(diff) = 'object' and private.diff_ok(diff)),
  reason text check (char_length(reason) <= 500),
  request_id text,
  prev_hash bytea not null,
  row_hash bytea not null
);
create index audit_log_entity on private.audit_log (entity, entity_id, at desc);
create index audit_log_actor on private.audit_log (actor_id, at desc);
create index audit_log_at on private.audit_log (at);
alter table private.audit_log enable row level security; -- no policy: admins read through admin_list_audit
revoke all on private.audit_log from public, anon, authenticated, service_role;

-- The hashed form of a row: a JSON array with the time as epoch microseconds, so it never depends on
-- the session time zone.
create function private.audit_canonical(a private.audit_log) returns text
language sql stable set search_path = ''
as $$
  select jsonb_build_array(
    a.id, (extract(epoch from a.at) * 1000000)::bigint, a.actor_id, a.actor_kind, a.action, a.entity,
    a.entity_id, a.diff, a.reason, a.request_id)::text
$$;

-- 08 §10.3 and §13.4: row_hash = sha256(prev_hash ‖ canonical row), set before insert under a
-- transaction lock. The id is drawn after the lock, so id order is the chain order; the first row links
-- to 32 zero bytes (or, after the retention job, to its checkpoint).
create function private.audit_log_chain() returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_prev bytea;
begin
  perform pg_advisory_xact_lock(hashtext('private.audit_log'));
  new.id := nextval(pg_get_serial_sequence('private.audit_log', 'id'));
  select a.row_hash into v_prev from private.audit_log as a order by a.id desc limit 1;
  new.prev_hash := coalesce(v_prev, decode(repeat('00', 32), 'hex'));
  new.row_hash := sha256(new.prev_hash || convert_to(private.audit_canonical(new), 'UTF8'));
  return new;
end;
$$;

create trigger audit_log_chain before insert on private.audit_log
  for each row execute function private.audit_log_chain();
create trigger audit_log_append_only before update or delete on private.audit_log
  for each row execute function private.forbid_update_delete();
create trigger audit_log_no_truncate before truncate on private.audit_log
  for each statement execute function private.forbid_update_delete();

-- 03 §1.7: every moderation, admin, money, role, consent, export and deletion action writes one row,
-- from inside the RPC's own transaction. A null actor is the system; any other actor is a member until
-- the roles exist (B09 reads user_roles here). The request id comes from PostgREST when present.
create function private.audit(
  p_actor uuid,
  p_action text,
  p_entity text,
  p_entity_id text,
  p_diff jsonb default '{}',
  p_reason text default null
) returns bigint
language plpgsql set search_path = ''
as $$
declare
  v_headers constant text := current_setting('request.headers', true);
  v_id bigint;
begin
  insert into private.audit_log (actor_id, actor_kind, action, entity, entity_id, diff, reason, request_id)
  values (
    p_actor,
    case when p_actor is null then 'system' else 'member' end::public.actor_kind,
    p_action,
    p_entity,
    p_entity_id,
    coalesce(p_diff, '{}'),
    p_reason,
    case when coalesce(v_headers, '') = '' then null else v_headers::json ->> 'x-request-id' end
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- 08 §13.4 T-AUD-02: every row whose hash does not match its content (`row_hash`) or whose link does not
-- match the row before it (`prev_hash`). Empty when the chain is intact.
create function private.verify_audit_chain() returns table (id bigint, problem text)
language sql stable set search_path = ''
as $$
  with chain as (
    select
      a.id,
      a.prev_hash,
      a.row_hash,
      sha256(a.prev_hash || convert_to(private.audit_canonical(a), 'UTF8')) as expected,
      lag(a.row_hash) over (order by a.id) as previous
    from private.audit_log as a
  )
  select c.id, case when c.row_hash <> c.expected then 'row_hash' else 'prev_hash' end
  from chain as c
  where c.row_hash <> c.expected or (c.previous is not null and c.prev_hash <> c.previous)
  order by c.id
$$;

-- 02 §6.13.4: one row per job run (section 03 §6); 90 days.
create table private.job_runs (
  id bigint generated always as identity primary key,
  job text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  rows integer,
  error text check (char_length(error) <= 1000)
);
create index job_runs_job_started on private.job_runs (job, started_at desc);
alter table private.job_runs enable row level security; -- no policy: admins read through the console's RPCs
revoke all on private.job_runs from public, anon, authenticated, service_role;
