-- B40 part 1a, the moderation tables (design 02 §4 moderation_action_kind, §6.7.3, §6.1.11, §12.1 MA1 and MA2, DM-12;
-- 08 §6.7, §13.3; index S0-38): public.moderation_actions (append-only, its CHECKs, the target's own read without the
-- reason or the moderator) and private.banned_subjects (system only). Who reads which row is the generated matrix
-- (supabase/tests/rls/public.moderation_actions, private.banned_subjects). Fictitious people only; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(40);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- Runs one statement as the owner in a subtransaction that is always rolled back: 'ok', or the SQLSTATE.
create function pg_temp.state(p_sql text) returns text
language plpgsql as $$
declare
  v_state text;
begin
  begin
    execute p_sql;
    raise exception using errcode = 'P0U01', message = 'undo';
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
  end;
  return case when v_state = 'P0U01' then 'ok' else v_state end;
end;
$$;

-- One insert into moderation_actions with the columns that vary; the rest are valid defaults for a warn.
create function pg_temp.ins(p_cols text, p_vals text) returns text
language sql as $$
  select pg_temp.state(format(
    'insert into public.moderation_actions (moderator_id, action, reason, target_user_id%s) '
    || 'select %L, ''warn'', ''A reason of ten characters or more.'', %L%s',
    case when p_cols = '' then '' else ', ' || p_cols end,
    pg_temp.uid('MOD'), pg_temp.uid('U-DRV'),
    case when p_vals = '' then '' else ', ' || p_vals end))
$$;

-- 1. The enum (02 §4)
select is(enum_range(null::public.moderation_action_kind)::text[],
  array['warn', 'suspend', 'ban', 'lift', 'remove_content', 'security_cancel'],
  'moderation_action_kind has the six actions of 02 §4, in order');

-- 2. RLS is on for both tables, and the member policy is the one of 02 §6.7.3
select is((select c.relrowsecurity from pg_class as c where c.oid = 'public.moderation_actions'::regclass), true,
  'moderation_actions has row level security');
select is((select c.relrowsecurity from pg_class as c where c.oid = 'private.banned_subjects'::regclass), true,
  'banned_subjects has row level security');
select is((select count(*) from pg_policies where schemaname = 'private' and tablename = 'banned_subjects'), 0::bigint,
  'banned_subjects has no policy (system only, 02 §6.1.11)');
select is((select array_agg(policyname::text) from pg_policies
           where schemaname = 'public' and tablename = 'moderation_actions'),
  array['moderation_actions_select'], 'moderation_actions has one policy, a select');

-- 3. The fixtures MA1 and MA2 are in place
select is((select count(*) from public.moderation_actions), 2::bigint, 'the fixtures plant MA1 and MA2');
select is((select ends_at - starts_at from public.moderation_actions where id = 'a4000000-0000-4000-8000-000000000001'),
  interval '7 days', 'MA1 is a 7-day suspension');
select is((select a.target_user_id from public.moderation_actions as a where a.id = 'a4000000-0000-4000-8000-000000000002'),
  pg_temp.uid('U-BAN'), 'MA2 is the ban of U-BAN');
select is((select count(*) from private.banned_subjects
           where action_id = 'a4000000-0000-4000-8000-000000000002'), 1::bigint,
  'the ban of U-BAN has its banned_subjects row');

-- 4. The target reads their own action, without the reason or the moderator (02 §6.7.3 Grants)
select tests.authenticate_as('U-SUS');
select is((select count(*) from public.moderation_actions), 1::bigint, 'a suspended member reads the one action against them');
select is((select user_message from public.moderation_actions), 'Your account is paused for 7 days after rude messages.',
  'and the message they are told');
select throws_ok('select reason from public.moderation_actions', '42501', null, 'the internal reason is not granted');
select throws_ok('select moderator_id from public.moderation_actions', '42501', null, 'the moderator is not granted');
select throws_ok('select report_ids from public.moderation_actions', '42501', null, 'the report ids are not granted');
select throws_ok('select count(*) from private.banned_subjects', '42501', null, 'a member reads no banned_subjects row');
select set_config('role', 'postgres', true);
select set_config('request.jwt.claims', '', true);

-- 5. Append-only (02 DM-12): the owner cannot change or remove a row either
select is(pg_temp.state($$update public.moderation_actions set user_message = 'x' where id = 'a4000000-0000-4000-8000-000000000001'$$),
  'PT403', 'an update is refused (forbidden)');
select is(pg_temp.state($$delete from public.moderation_actions where id = 'a4000000-0000-4000-8000-000000000001'$$),
  'PT403', 'a delete is refused');
select is(pg_temp.state('truncate public.moderation_actions'), 'PT403', 'a truncate is refused');
select is(pg_temp.state($$select set_config('cousj.retention_job', 'on', true); delete from public.moderation_actions where id = 'a4000000-0000-4000-8000-000000000001'$$),
  'ok', 'only the retention job may delete (02 DM-12)');

-- 6. The CHECKs of 02 §6.7.3
select is(pg_temp.ins('', ''), 'ok', 'a plain warn is accepted');
select is(pg_temp.ins('suspend_days', '7'), '23514', 'a warn carries no suspend_days');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, target_user_id, suspend_days, ends_at) '
  || 'values (%L, ''suspend'', ''A reason of ten characters or more.'', %L, 30, now() + interval ''30 days'')',
  pg_temp.uid('MOD'), pg_temp.uid('U-DRV'))), 'ok', 'a 30-day suspension is accepted');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, target_user_id, suspend_days, ends_at) '
  || 'values (%L, ''suspend'', ''A reason of ten characters or more.'', %L, 14, now() + interval ''14 days'')',
  pg_temp.uid('MOD'), pg_temp.uid('U-DRV'))), '23514', 'a suspension is 7 or 30 days, never 14');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, target_user_id) '
  || 'values (%L, ''suspend'', ''A reason of ten characters or more.'', %L)',
  pg_temp.uid('MOD'), pg_temp.uid('U-DRV'))), '23514', 'a suspension has its days and its end');
select is(pg_temp.ins('ends_at', 'now() + interval ''1 day'''), '23514', 'only a suspension has an end');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, target_user_id, suspend_days, starts_at, ends_at) '
  || 'values (%L, ''suspend'', ''A reason of ten characters or more.'', %L, 7, now(), now() - interval ''1 day'')',
  pg_temp.uid('MOD'), pg_temp.uid('U-DRV'))), '23514', 'a suspension ends after it starts');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, target_user_id) '
  || 'values (%L, ''lift'', ''A reason of ten characters or more.'', %L)',
  pg_temp.uid('MOD'), pg_temp.uid('U-SUS'))), '23514', 'a lift names the action it lifts');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, target_user_id, lifts_action_id) '
  || 'values (%L, ''lift'', ''A reason of ten characters or more.'', %L, ''a4000000-0000-4000-8000-000000000001'')',
  pg_temp.uid('MOD'), pg_temp.uid('U-SUS'))), 'ok', 'a lift is a new row naming the action it lifts');
select is(pg_temp.ins('lifts_action_id', '''a4000000-0000-4000-8000-000000000001'''), '23514', 'only a lift names an action');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, target_user_id) '
  || 'values (%L, ''warn'', ''short'', %L)', pg_temp.uid('MOD'), pg_temp.uid('U-DRV'))), '23514',
  'a reason is at least 10 characters (06 R-3)');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, target_user_id) '
  || 'values (%L, ''warn'', %L, %L)', pg_temp.uid('MOD'), repeat('x', 501), pg_temp.uid('U-DRV'))), '23514',
  'a reason is at most 500 characters');
select is(pg_temp.ins('user_message', quote_literal(repeat('x', 301))), '23514', 'a message to the member is at most 300 characters');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, target_user_id, content_kind, content_ref) '
  || 'values (%L, ''remove_content'', ''A reason of ten characters or more.'', %L, ''message'', ''42'')',
  pg_temp.uid('MOD'), pg_temp.uid('U-DRV'))), 'ok', 'remove_content names the kind and the reference of what it removed');
select is(pg_temp.ins('content_kind', '''avatar'''), '23514', 'a content kind is a profile photo or a message');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, trip_id) '
  || 'values (%L, ''security_cancel'', ''A reason of ten characters or more.'', gen_random_uuid())',
  pg_temp.uid('MOD'))), 'ok', 'a security_cancel names a trip and may have no target (02 §6.7.3)');
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason) '
  || 'values (%L, ''warn'', ''A reason of ten characters or more.'')', pg_temp.uid('MOD'))), '23514',
  'any other action names its target');

-- 7. Idempotent retries (02 §6.7.3 keys) and banned_subjects
select is(pg_temp.state(format(
  'insert into public.moderation_actions (moderator_id, action, reason, target_user_id, client_request_id) '
  || 'select %L, ''warn'', ''A reason of ten characters or more.'', %L, ''c0000000-0000-4000-8000-000000000001'' '
  || 'from generate_series(1, 2)', pg_temp.uid('MOD'), pg_temp.uid('U-DRV'))), '23505',
  'the same moderator cannot reuse a client request id');
select is(pg_temp.state(format(
  'insert into private.banned_subjects (subject_hash, action_id) values (pg_catalog.sha256(''fixture:omar.zein''::bytea), %L)',
  gen_random_uuid())), '23505', 'a subject hash is banned once');

-- 8. No sanction touches the Verified mark (index S0-38, design 03 T-VER-6): one row of every kind changes no profile
create temp table verified_before as select p.id, p.verified_at from public.profiles as p;
insert into public.moderation_actions (moderator_id, action, reason, target_user_id, suspend_days, ends_at, lifts_action_id,
  content_kind, content_ref, trip_id)
select pg_temp.uid('ADM'), v.action::public.moderation_action_kind, 'A reason of ten characters or more.',
  case when v.action <> 'security_cancel' then pg_temp.uid('U-DRV') end, v.days, v.ends,
  case when v.action = 'lift' then 'a4000000-0000-4000-8000-000000000001'::uuid end, v.ck, v.cr,
  case when v.action = 'security_cancel' then gen_random_uuid() end
from (values
  ('warn', null::smallint, null::timestamptz, null::text, null::text),
  ('suspend', 30::smallint, now() + interval '30 days', null, null),
  ('ban', null, null, null, null),
  ('lift', null, null, null, null),
  ('remove_content', null, null, 'message', '7'),
  ('security_cancel', null, null, null, null)
) as v (action, days, ends, ck, cr);
select is((select count(*) from public.moderation_actions where moderator_id = pg_temp.uid('ADM')), 7::bigint,
  'a warn, a suspension, a ban, a lift, a content removal and a security cancellation are all stored (plus MA2)');
select is((select count(*) from public.profiles as p join verified_before as b on b.id = p.id
           where p.verified_at is distinct from b.verified_at), 0::bigint,
  'and not one profile''s verified_at changed (no sanction removes the mark)');

select * from finish();
rollback;
