-- B39 follow-up (coordinator decision, Thu 17 Dec 2026, after the audit finding M1; design 08 §6.3, §6.4 (2); 03 §3.15;
-- BUILD-STEPS B39 part 2): a thread past conversations.purge_after is hidden from BOTH members, held (legal_hold) or
-- not, so a message report in it answers not_found, the same as for a message that does not exist. Until then
-- private.report_conversation_member never looked at the date: the reported member's counterpart could still file a
-- message report in a purged thread, and a held one stayed reportable for good, which told its members whether a
-- report held it. Fictitious personas; everything rolls back.
begin;
\set cousj_fixtures true
\ir ../fixtures/personas.sql
select plan(14);
set local search_path = "$user", public, extensions;

create function pg_temp.uid(p_code text) returns uuid
language sql stable as $$
  select p.user_id from tests.personas as p where p.code = p_code
$$;

-- create_report as a persona: {"ok": response} or {state, message, detail}. Kept unless p_keep is false.
create function pg_temp.report(p_code text, p_kind text, p_target text, p_category text default 'other',
  p_source text default 'profile', p_note text default null, p_incl boolean default false, p_key uuid default null,
  p_keep boolean default true) returns jsonb
language plpgsql as $$
declare
  v jsonb;
  v_state text;
  v_message text;
  v_detail text;
begin
  begin
    perform tests.authenticate_as(p_code);
    v := jsonb_build_object('ok', public.create_report(p_kind, p_target, p_category, p_source, p_note, p_incl, p_key));
    if not p_keep then
      raise exception using errcode = 'P0099', message = 'rollback', detail = v::text;
    end if;
  exception
    when sqlstate 'P0099' then
      get stacked diagnostics v_detail = pg_exception_detail;
      v := v_detail::jsonb;
    when others then
      get stacked diagnostics v_state = returned_sqlstate, v_message = message_text, v_detail = pg_exception_detail;
      v := jsonb_build_object('state', v_state, 'message', v_message, 'detail', v_detail);
  end;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- The outcome in one word: 'ok', or the error's message.
create function pg_temp.out(p jsonb) returns text
language sql immutable as $$
  select case when p ? 'ok' then 'ok' else p ->> 'message' end
$$;

-- A message of C1 (a3500000-...0001): U-DRV's first one, U-ACC's first one.
create function pg_temp.drv_msg() returns text
language sql stable as $$
  select m.id::text from public.messages as m
  where m.conversation_id = 'a3500000-0000-4000-8000-000000000001' and m.sender_id = pg_temp.uid('U-DRV')
  order by m.id limit 1
$$;
create function pg_temp.acc_msg() returns text
language sql stable as $$
  select m.id::text from public.messages as m
  where m.conversation_id = 'a3500000-0000-4000-8000-000000000001' and m.sender_id = pg_temp.uid('U-ACC')
  order by m.id limit 1
$$;

-- A message report as a persona, rolled back.
create function pg_temp.msg_report(p_code text, p_msg text) returns jsonb
language sql as $$
  select pg_temp.report(p_code, 'message', p_msg, 'inappropriate_message', 'chat', p_keep => false)
$$;

-- How many of a persona's list_my_reports rows carry the given report id.
create function pg_temp.mine(p_code text, p_id text) returns text
language plpgsql as $$
declare
  v text;
begin
  perform tests.authenticate_as(p_code);
  select count(*)::text into v from jsonb_array_elements(public.list_my_reports()) as e where e ->> 'id' = p_id;
  perform pg_catalog.set_config('role', 'postgres', true);
  perform pg_catalog.set_config('request.jwt.claims', '', true);
  return v;
end;
$$;

-- 1. Before the purge date: the helper is true for both members and both report the other's message (the control).
select ok(private.report_conversation_member(pg_temp.uid('U-DRV'), 'a3500000-0000-4000-8000-000000000001')
  and private.report_conversation_member(pg_temp.uid('U-ACC'), 'a3500000-0000-4000-8000-000000000001'),
  'before its purge date both members are members of C1 for a report');
create temp table kept as select pg_temp.report('U-ACC', 'message', pg_temp.drv_msg(), 'inappropriate_message', 'chat') as v;
select is(pg_temp.out((select v from kept)), 'ok', 'U-ACC reports U-DRV''s message in C1 (the report is kept)');
select is(pg_temp.out(pg_temp.msg_report('U-DRV', pg_temp.acc_msg())), 'ok', 'and U-DRV reports U-ACC''s message');

-- 2. Past purge_after, not held: the thread is gone for both, so is the way to report in it.
-- (The report kept in section 1 held the thread: release it, so this section is the not-held case.)
update public.conversations set legal_hold = false, read_only_at = now() - interval '2 days',
  purge_after = now() - interval '1 day' where id = 'a3500000-0000-4000-8000-000000000001';
select ok(not private.report_conversation_member(pg_temp.uid('U-DRV'), 'a3500000-0000-4000-8000-000000000001')
  and not private.report_conversation_member(pg_temp.uid('U-ACC'), 'a3500000-0000-4000-8000-000000000001'),
  'past purge_after neither member is a member of C1 for a report');
select is(pg_temp.out(pg_temp.msg_report('U-ACC', pg_temp.drv_msg())), 'not_found',
  'U-ACC cannot report U-DRV''s message in the purged thread');
select is(pg_temp.out(pg_temp.msg_report('U-DRV', pg_temp.acc_msg())), 'not_found',
  'nor can U-DRV report U-ACC''s');
-- The answer is the one for a message that does not exist: same state, message and detail.
select is(pg_temp.msg_report('U-ACC', pg_temp.drv_msg()), pg_temp.msg_report('U-ACC', '999999999'),
  'and the answer is the same as for a message that does not exist');

-- 3. The date itself counts as purged (the chat RPCs use `purge_after <= now()`), whatever the thread's flags.
update public.conversations set purge_after = now() where id = 'a3500000-0000-4000-8000-000000000001';
select is(pg_temp.out(pg_temp.msg_report('U-ACC', pg_temp.drv_msg())), 'not_found',
  'purge_after = now() is purged: not_found');

-- 4. Held (a report set legal_hold) and past the date: still hidden, and the answer is the same as for a deleted one,
-- so a member cannot tell a held thread from a purged one.
update public.conversations set legal_hold = true, purge_after = now() - interval '1 day'
where id = 'a3500000-0000-4000-8000-000000000001';
select is(pg_temp.out(pg_temp.msg_report('U-ACC', pg_temp.drv_msg())), 'not_found', 'a held thread past its date: not_found (U-ACC)');
select is(pg_temp.out(pg_temp.msg_report('U-DRV', pg_temp.acc_msg())), 'not_found', 'and for U-DRV');
select is(pg_temp.msg_report('U-ACC', pg_temp.drv_msg()), pg_temp.msg_report('U-ACC', '999999999'),
  'the answer for a held purged thread is the same as for a message that does not exist');

-- 5. A suspended member may report (decided 17 Dec), but not in a purged thread.
update public.profile_private set account_status = 'suspended', suspended_until = now() + interval '7 days'
  where user_id = pg_temp.uid('U-ACC');
select is(pg_temp.out(pg_temp.msg_report('U-ACC', pg_temp.drv_msg())), 'not_found',
  'a suspended member cannot report in a purged thread either');
update public.profile_private set account_status = 'active', suspended_until = null where user_id = pg_temp.uid('U-ACC');

-- 6. Other threads are untouched (C2, a3500000-...0002, U-DRV and U-CXL, is not purged), and the report filed before
-- the purge stays in its reporter's list.
select is(pg_temp.out(pg_temp.report('U-DRV', 'message',
    (select m.id::text from public.messages as m where m.conversation_id = 'a3500000-0000-4000-8000-000000000002'
       and m.sender_id = pg_temp.uid('U-CXL') order by m.id limit 1), 'inappropriate_message', 'chat', p_keep => false)), 'ok',
  'a thread that is not purged is still reportable');
select is(pg_temp.mine('U-ACC', (select v #>> '{ok,report_id}' from kept)), '1', 'U-ACC still lists the report it filed before the purge');

select * from finish();
rollback;
