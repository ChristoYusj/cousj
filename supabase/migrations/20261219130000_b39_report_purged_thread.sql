-- B39 follow-up to the audit finding M1 (coordinator decision, Thu 17 Dec 2026; design 02 §5.3, §5.4; 03 §3.15;
-- 08 §6.3, §6.4 (2); BUILD-STEPS B39 part 2): a thread past conversations.purge_after is hidden from BOTH members, held
-- (legal_hold) or not. private.report_conversation_member, the membership test of a message report in create_report,
-- never looked at the date, so a member could still file a message report in a purged thread, and a held one stayed
-- reportable for good, which told its members whether a report held it. A report in a purged thread now answers
-- not_found, the same answer as for a message that does not exist. Re-created word for word from
-- 20261217070000_b39_followups.sql but for the added `c.purge_after > now()` term (equal counts as purged, as in the chat
-- RPCs); the same signature, the same grants. create_report is not touched: it already treats a false answer as not_found.
create or replace function private.report_conversation_member(p_viewer uuid, p_conv uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(private.can_report(p_viewer) and exists (
    select 1 from public.conversations as c
    where c.id = p_conv and c.purge_after > now() and (c.driver_id = p_viewer or c.passenger_id = p_viewer)), false)
$$;
revoke all on function private.report_conversation_member(uuid, uuid) from public, anon, authenticated, service_role;
