-- B23 part b1 (design 02 §6.2.3, §14.1; 03 §3.2; 06 §9.8; BUILD-STEPS B23): the holiday calendar repeating trips
-- skip. public.holidays holds the national and USJ days (campus_id null, every campus) and the closures of one
-- campus; members read every row, nobody writes from a client (the console's admin_upsert_holiday and
-- admin_delete_holiday come with B44, the two-year retention with the reference retention job). The 2026-27
-- rows are reference data in supabase/seed.sql (02 §14.1). private.is_holiday is the read the series job and
-- cancel_trip's late rule share.

create type public.holiday_kind as enum ('public', 'usj', 'closure');

create table public.holidays (
  id uuid primary key default gen_random_uuid(),
  local_date date not null,
  campus_id uuid references public.campuses (id) on delete cascade,
  name text not null constraint holidays_name_chk check (private.is_clean_text(name, 120)),
  kind public.holiday_kind not null,
  confirmed boolean not null default true,
  source_url text,
  note text constraint holidays_note_chk check (note is null or private.is_clean_text(note, 300)),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint holidays_date_campus_key unique nulls not distinct (local_date, campus_id)
);
alter table public.holidays enable row level security;
create policy holidays_select on public.holidays for select to authenticated using (true);
create trigger holidays_touch before update on public.holidays
  for each row execute function private.touch_updated_at();
grant select on public.holidays to authenticated;

-- 03 §3.2: a row for that date of that campus or of every campus; a closure of one campus is no holiday at another
-- (T-CAMP-3). Never null: a null date is no holiday. A lunar day still to be confirmed counts. p_date is the Beirut
-- local date: a caller converts an instant first ((t at time zone 'Asia/Beirut')::date), never t::date. Owner
-- only: definer RPCs and jobs call it.
create function private.is_holiday(p_date date, p_campus_id uuid) returns boolean
language sql stable set search_path = ''
as $$
  select exists (
    select 1 from public.holidays as h
    where h.local_date = p_date and (h.campus_id is null or h.campus_id = p_campus_id))
$$;
revoke all on function private.is_holiday(date, uuid) from public, anon, authenticated, service_role;
