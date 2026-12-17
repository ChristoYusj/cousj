-- B40 part 1a (design 02 §4, §6.7.3, §6.1.11, DM-12; 03 §3.17; 08 §6.7, §13.3; index S0-38): the moderation tables.
-- public.moderation_actions is every staff decision, append-only: a lift is a new row, and the member reads the actions
-- against them without the reason or the moderator. private.banned_subjects keeps a ban after account deletion (system
-- only). Part 1b adds the two report reads. Nothing here touches profiles.verified_at: no sanction removes the Verified
-- mark (S0-38).

-- 02 §4.
create type public.moderation_action_kind as enum ('warn', 'suspend', 'ban', 'lift', 'remove_content', 'security_cancel');

-- 02 §6.7.3. No foreign key: the table is append-only, so a deleted member's uuid stays in it pointing to nobody
-- (02 §3, account deletion).
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid,
  moderator_id uuid not null,
  action public.moderation_action_kind not null,
  suspend_days smallint,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  lifts_action_id uuid,
  content_kind text,
  content_ref text,
  trip_id uuid,
  report_ids uuid[] not null default '{}',
  reason text not null,
  user_message text,
  client_request_id uuid,
  created_at timestamptz not null default now(),
  -- A suspension is 7 or 30 days and has its end; no other action has either (02: null for warn and ban).
  constraint moderation_actions_suspend_days_chk check ((action = 'suspend') = (suspend_days is not null)
    and suspend_days in (7, 30)),
  constraint moderation_actions_ends_at_chk check ((action = 'suspend') = (ends_at is not null) and ends_at > starts_at),
  constraint moderation_actions_lift_chk check ((action = 'lift') = (lifts_action_id is not null)),
  constraint moderation_actions_content_kind_chk check (content_kind in ('profile_photo', 'message')),
  constraint moderation_actions_content_chk check ((action = 'remove_content') = (content_kind is not null)
    and (content_kind is null) = (content_ref is null)),
  constraint moderation_actions_trip_chk check ((action = 'security_cancel') = (trip_id is not null)),
  -- The target is null only for the security cancellation of a trip (02 §6.7.3).
  constraint moderation_actions_target_chk check (target_user_id is not null or action = 'security_cancel'),
  -- 06 R-3: an internal reason of 10 to 500 characters with something visible in it.
  constraint moderation_actions_reason_chk check (private.is_clean_text(reason, 500) and char_length(reason) >= 10
    and reason ~ '[^[:space:]]'),
  constraint moderation_actions_user_message_chk check (private.is_clean_text(user_message, 300))
);
comment on column public.moderation_actions.target_user_id is
  'no FK (append-only, 02 §6 deletion); null only for the security_cancel of a trip';
comment on column public.moderation_actions.moderator_id is 'no FK (append-only); never shown to the target (06 R-3)';
comment on column public.moderation_actions.report_ids is
  'the reports this decision closes; no FK, since a report can be purged before its action';
create index moderation_actions_target_user_id_created_at_idx on public.moderation_actions (target_user_id, created_at desc);
create unique index moderation_actions_moderator_request_key on public.moderation_actions (moderator_id, client_request_id)
  where client_request_id is not null;

-- Append-only (02 DM-12), as arrival_events and audit_log; only the retention job deletes (B43).
create trigger moderation_actions_append_only before update or delete on public.moderation_actions
  for each row execute function private.forbid_update_delete();
create trigger moderation_actions_no_truncate before truncate on public.moderation_actions
  for each statement execute function private.forbid_update_delete();

-- 02 §6.7.3 RLS and Grants, verbatim: the actions against me, without the reason, the moderator, the report ids, the
-- content reference, the trip or the retry key. No DML from a client: every write is an admin_* RPC (part 2).
alter table public.moderation_actions enable row level security;
create policy moderation_actions_select on public.moderation_actions for select to authenticated using (
  target_user_id = (select auth.uid()));
revoke all on table public.moderation_actions from public, anon, authenticated, service_role;
grant select (id, target_user_id, action, suspend_days, starts_at, ends_at, lifts_action_id, content_kind, user_message,
  created_at) on public.moderation_actions to authenticated;

-- 02 §6.1.11: a ban survives account deletion for as long as it stands (08 §13.3). The hash is a keyed HMAC-SHA256 of
-- tid || ':' || oid; the key is in Vault. System only: RLS enabled, no policy, no grant. Retention: deleted when the
-- ban is lifted (part 2).
create table private.banned_subjects (
  subject_hash bytea primary key constraint banned_subjects_hash_chk check (octet_length(subject_hash) = 32),
  action_id uuid not null,
  banned_at timestamptz not null default now()
);
comment on column private.banned_subjects.action_id is 'the moderation_actions row of the ban (no FK)';
alter table private.banned_subjects enable row level security;
revoke all on table private.banned_subjects from public, anon, authenticated, service_role;
