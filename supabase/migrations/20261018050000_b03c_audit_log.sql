-- B03c, the end of P1-DB-1 (design 02 §13.2): private.audit_log (02 §6.13.5, 08 §13.4), append-only and
-- hash-chained; private.audit() (03 §1.7); private.verify_audit_chain(); private.job_runs (02 §6.13.4).

-- 08 §13.4 and 06 §5.6: the trail never stores a coordinate, an e-mail, a phone number, a message body
-- or a token (review round 1: the reason and a job's error too, not only the diff). A text is refused
-- when it holds anything shaped like an e-mail (any x@y), a JWT, a coordinate (1 to 3 integer digits and
-- 3 or more decimals, not inside a version such as 1.2.30) or a phone number (8 to 15 digits in a run of
-- at most 20 digits, spaces, dots, dashes and brackets, standing alone, so neither an ISO date nor a
-- part of a UUID is one).
create function private.no_personal_data(t text) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  v_text text;
  v_run text;
begin
  if t is null then
    return true;
  end if;
  -- UUIDs and ISO dates and times are cut out first (review round 2), so no scan below reads their
  -- digits or fractional seconds as a phone or a coordinate, and no date can swallow a phone after it.
  v_text := regexp_replace(t, '[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}', ' ', 'g');
  v_text := regexp_replace(
    v_text,
    '[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]+)?)?(Z|[+-][0-9]{2}(:?[0-9]{2})?)?)?',
    ' ',
    'g'
  );
  if v_text ~ '[^@[:space:]]@[^@[:space:]]'
    or v_text ~ 'eyJ[A-Za-z0-9_-]+\.'
    or v_text ~ '(^|[^0-9.])-?[0-9]{1,3}\.[0-9]{3,}([^0-9.]|$)' then
    return false;
  end if;
  -- Any run of 8 to 15 digits (with spaces, dots, dashes or brackets) is a phone, letters next to it or
  -- not: it fails safe, so a long bare number in a free text is refused too.
  for v_run in select m[1] from regexp_matches(v_text, '(\+?[0-9][0-9 ().-]{6,18}[0-9])', 'g') as m loop
    if length(regexp_replace(v_run, '[^0-9]', '', 'g')) between 8 and 15 then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

-- A diff: keys named like a location, a contact detail, a body or a secret (also as a word of a longer
-- key, such as home_lat or message_body) are refused, and so is any value the rule above refuses,
-- through nested objects and arrays; a number with 1 to 3 integer digits and 3 or more decimals is a
-- coordinate. Each action's allowed keys are in private.audit_catalogue() (below).
create function private.diff_ok(d jsonb) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  v_key text;
  v_value jsonb;
begin
  case jsonb_typeof(d)
    when 'object' then
      for v_key, v_value in select f.key, f.value from jsonb_each(d) as f loop
        if v_key ~* '(^|_)(lat|lng|lon|latitude|longitude|coords?|coordinates?|location|geom|geography|pin|email|e_mail|phone|body|message|text|token|jwt|password|secret)(_|$)' then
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
      return private.no_personal_data(d #>> '{}');
    when 'number' then
      if (d #>> '{}') ~ '^-?[0-9]{1,3}\.[0-9]{3,}$' then
        return false;
      end if;
    else
      null;
  end case;
  return true;
end;
$$;

-- 08 §13.4: the action catalogue: every action the trail accepts, the diff fields it may carry, and
-- whether a reason is required, as {action: {"fields": [...], "reason": true|false}}. Empty until the RPCs
-- that write each action exist: each step's migration replaces this function with the whole catalogue
-- (forward-only, like private.check_transition), and T-AUD-03 checks each action against its RPC.
create function private.audit_catalogue() returns jsonb
language sql immutable set search_path = ''
as $$
  select '{}'::jsonb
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
  reason text check (char_length(reason) <= 500 and private.no_personal_data(reason)),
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
  -- After the lock, only READ COMMITTED sees the row the previous writer committed; a stricter
  -- isolation would link to a stale head and fork the chain (review round 1), so it is refused.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using
      errcode = 'PT409',
      message = 'invalid_state',
      detail = json_build_object('isolation', current_setting('transaction_isolation'), 'allowed', json_build_array('read committed'))::text,
      hint = 'errors.invalid_state';
  end if;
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
  v_entry constant jsonb := private.audit_catalogue() -> p_action;
  v_headers constant text := current_setting('request.headers', true);
  v_request_id text;
  v_key text;
  v_id bigint;
begin
  -- 08 §13.4: a catalogued action, only its fields, and its reason when required (review round 1).
  if v_entry is null then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'action', 'rule', 'catalogue')::text,
      hint = 'errors.invalid_input';
  end if;
  -- A reason needs a visible character: tabs and new lines alone are blank (review round 2).
  if coalesce((v_entry ->> 'reason')::boolean, false) and coalesce(p_reason, '') !~ '[^[:space:]]' then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'reason', 'rule', 'required')::text,
      hint = 'errors.invalid_input';
  end if;
  if p_diff is not null and jsonb_typeof(p_diff) <> 'object' then
    raise exception using
      errcode = 'PT400',
      message = 'invalid_input',
      detail = json_build_object('field', 'diff', 'rule', 'object')::text,
      hint = 'errors.invalid_input';
  end if;
  for v_key in select jsonb_object_keys(coalesce(p_diff, '{}')) loop
    if not coalesce((v_entry -> 'fields') ? v_key, false) then
      raise exception using
        errcode = 'PT400',
        message = 'invalid_input',
        detail = json_build_object('field', 'diff', 'rule', 'catalogue', 'key', v_key)::text,
        hint = 'errors.invalid_input';
    end if;
  end loop;
  -- PostgREST's request id, kept only when it is a plain identifier (it comes from the client).
  begin
    v_request_id := case when coalesce(v_headers, '') = '' then null else v_headers::json ->> 'x-request-id' end;
  exception when others then
    v_request_id := null;
  end;
  if v_request_id !~ '^[A-Za-z0-9._-]{1,64}$' or not private.no_personal_data(v_request_id) then
    v_request_id := null;
  end if;
  insert into private.audit_log (actor_id, actor_kind, action, entity, entity_id, diff, reason, request_id)
  values (
    p_actor,
    case when p_actor is null then 'system' else 'member' end::public.actor_kind,
    p_action,
    p_entity,
    p_entity_id,
    coalesce(p_diff, '{}'),
    p_reason,
    v_request_id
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
  error text check (char_length(error) <= 1000 and private.no_personal_data(error))
);
create index job_runs_job_started on private.job_runs (job, started_at desc);
alter table private.job_runs enable row level security; -- no policy: admins read through the console's RPCs
revoke all on private.job_runs from public, anon, authenticated, service_role;
