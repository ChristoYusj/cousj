-- B11 part a, P1-DB-2 and P1-DB-3 (design 02 §13.3; BUILD-STEPS B11, issue #87): the member tables of
-- 02 §6.1 (attestations, consents, legal_documents), blocks with its helpers (02 §6.7.1, §5.3; moved forward
-- from B39 by the critic pass, BUILD-STEPS §0), and the places of 02 §6.2 (campuses, places), with the two
-- campus columns B09 left for this step (faculties.campus_id, profiles.home_campus_id). RLS on every table,
-- exactly one select policy each (02 §6.14), column grants per 02 §6, no client write (DM-1). The 9 campus
-- rows are reference data in supabase/seed.sql (02 §14.1). Left for B11b: private.idempotency_keys,
-- private.rate_limit_counters, the 03 §1 helpers and the app_settings rows; for B11c: the inventory check,
-- the ERD, db:types and the boot runner.

-- 02 §6.2.1: the destinations. Any number may be active; a new row starts closed.
create table public.campuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique constraint campuses_code_chk check (code ~ '^[A-Z]{2,6}(-[A-Z]{2,4})?$'),
  name text not null constraint campuses_name_chk check (private.is_clean_text(name, 120)),
  short_name text not null constraint campuses_short_name_chk check (private.is_clean_text(short_name, 40)),
  aliases text[] not null default '{}' constraint campuses_aliases_chk check (cardinality(aliases) <= 5),
  address text not null constraint campuses_address_chk check (private.is_clean_text(address, 200)),
  location extensions.geography(point, 4326) not null,
  geofence extensions.geography(polygon, 4326),
  timezone text not null default 'Asia/Beirut' constraint campuses_timezone_chk check (timezone = 'Asia/Beirut'),
  active boolean not null default false,
  sort smallint not null default 0
);
create index campuses_location_idx on public.campuses using gist (location);
create index campuses_geofence_idx on public.campuses using gist (geofence);
alter table public.campuses enable row level security;
create policy campuses_select on public.campuses for select to authenticated using (true);
grant select on public.campuses to authenticated;

-- 02 §6.2.2: optional named places (gates, exits, landmarks). Never a home.
create table public.places (
  id uuid primary key default gen_random_uuid(),
  name text not null constraint places_name_chk check (private.is_clean_text(name, 120)),
  kind public.place_kind not null,
  location extensions.geography(point, 4326) not null,
  locality text not null constraint places_locality_chk check (private.is_clean_text(locality, 120)),
  district text not null constraint places_district_chk check (
    district in ('Beirut', 'Metn', 'Kesrouan', 'Baabda', 'Koura', 'Tripoli', 'Saida', 'Zahle', 'Other')),
  campus_id uuid references public.campuses (id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint places_campus_gate_chk check ((kind = 'campus_gate') = (campus_id is not null))
);
create index places_location_idx on public.places using gist (location) where active;
create index places_search_key_idx on public.places using gin (private.search_key(name, locality) extensions.gin_trgm_ops);
alter table public.places enable row level security;
create policy places_select on public.places for select to authenticated using (active);
create trigger places_touch before update on public.places
  for each row execute function private.touch_updated_at();
grant select on public.places to authenticated;

-- B09 left these for the campuses table (02 §6.1.9, §6.1.1). faculties' table grant covers its new column;
-- home_campus_id stays outside the profiles column grant (only get_my_profile returns it, S0-124).
alter table public.faculties add column campus_id uuid references public.campuses (id) on delete set null;
alter table public.profiles add column home_campus_id uuid references public.campuses (id) on delete set null;

-- 02 §6.1.5: the member's own declarations; no document is stored.
create table public.attestations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.attestation_kind not null,
  text_version text not null,
  attested_at timestamptz not null default now(),
  valid_until timestamptz,
  withdrawn_at timestamptz
);
create unique index attestations_user_id_kind_idx on public.attestations (user_id, kind) where withdrawn_at is null;
alter table public.attestations enable row level security;
create policy attestations_select on public.attestations for select to authenticated using (
  user_id = (select auth.uid()));
grant select on public.attestations to authenticated;

-- 02 §6.1.7: proof of every consent given and withdrawn (append-only, DM-12; no foreign key, so the proof
-- outlives the account until the retention job).
create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  purpose public.consent_purpose not null,
  action public.consent_action not null,
  text_version text not null,
  source text not null default 'app' constraint consents_source_chk check (source in ('app', 'console', 'system')),
  created_at timestamptz not null default now()
);
create index consents_user_id_purpose_created_at_idx on public.consents (user_id, purpose, created_at desc);
alter table public.consents enable row level security;
create policy consents_select on public.consents for select to authenticated using (
  user_id = (select auth.uid()));
create trigger consents_append_only before update or delete on public.consents
  for each row execute function private.forbid_update_delete();
create trigger consents_no_truncate before truncate on public.consents
  for each statement execute function private.forbid_update_delete();
grant select on public.consents to authenticated;

-- 02 §6.1.8: the versioned texts; members read the published ones (nothing is anon-readable).
create table public.legal_documents (
  id uuid primary key default gen_random_uuid(),
  kind public.legal_document_kind not null,
  version text not null constraint legal_documents_version_chk check (version ~ '^[a-z0-9_]+@v[0-9]+$'),
  title text not null constraint legal_documents_title_chk check (private.is_clean_text(title, 120)),
  body_md text not null constraint legal_documents_body_md_chk check (char_length(body_md) <= 100000),
  requires_reacceptance boolean not null default false,
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint legal_documents_kind_version_key unique (kind, version)
);
create index legal_documents_kind_published_at_idx on public.legal_documents (kind, published_at desc)
  where published_at is not null;
alter table public.legal_documents enable row level security;
create policy legal_documents_select on public.legal_documents for select to authenticated using (
  published_at is not null and published_at <= now());
grant select on public.legal_documents to authenticated;

-- 02 §6.7.1: blocked members never see each other (DM-7). Only the blocker reads the row.
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self_chk check (blocker_id <> blocked_id)
);
create index blocks_blocked_id_blocker_id_idx on public.blocks (blocked_id, blocker_id);
alter table public.blocks enable row level security;
create policy blocks_select on public.blocks for select to authenticated using (
  blocker_id = (select auth.uid()));
grant select on public.blocks to authenticated;

-- 02 §5.3: everyone the member blocked or was blocked by, in one array. Policies use
-- not (x = any ((select private.rls_block_set())::uuid[])) (the cast makes it an array, not a subquery): an
-- empty array gives true, even for a null x, so a nullable x needs its own `x is not null`.
create function private.block_set(p_uid uuid) returns uuid[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(s.x), '{}') from (
    select b.blocked_id as x from public.blocks as b where b.blocker_id = p_uid
    union
    select b.blocker_id from public.blocks as b where b.blocked_id = p_uid) as s
$$;

-- 03 §1.2: a block exists in either direction.
create function private.is_blocked_between(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.blocks as b
    where (b.blocker_id = p_a and b.blocked_id = p_b) or (b.blocker_id = p_b and b.blocked_id = p_a))
$$;

-- 02 §5.1: the RLS wrapper; the viewer is always the caller.
create function private.rls_block_set() returns uuid[]
language sql stable security definer set search_path = ''
as $$
  select private.block_set((select auth.uid()))
$$;

revoke all on function private.block_set(uuid) from public, anon, authenticated, service_role;
revoke all on function private.is_blocked_between(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function private.rls_block_set() from public, anon, service_role;
grant execute on function private.rls_block_set() to authenticated;
