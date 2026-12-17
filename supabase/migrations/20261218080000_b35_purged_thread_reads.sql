-- B35/B39 follow-up, audit finding M1 (design 02 §5.3 branch (2), §5.4, §6.5.1, §7.2 :1931; 03 §3.15; 08 §6.3, §6.4;
-- BUILD-STEPS B39 part 2, decided Tue 15 Dec 2026): a thread past conversations.purge_after is hidden from BOTH members,
-- held (legal_hold) or not. private.conversation_member (behind conversations_select, messages_select and the
-- conversation: Realtime topic) and branch (2) of private.in_ride_context (behind profiles_select and get_person_card)
-- ignored the date, though list_conversations, list_messages and mark_conversation_read test it: a held thread, whose row
-- the purge job never deletes, stayed readable by a direct select and kept the other member's person card open, which
-- tells the other member that a report exists. Both are re-created word for word (conversation_member from
-- 20261216018000_b35_send_message.sql, in_ride_context from 20261216031000_b31_suspended_context.sql) but for the added
-- `purge_after > now()` term, the same signatures and the same grants. The rows stay (staff read evidence through the
-- admin_* RPCs, 06; the purge job is B43).

-- 02 §5.4, :397, :1098: the viewer is one of the two, the other is not in the viewer's block set (either way), and the
-- thread is not purged (purge_after still ahead, 08 §6.3). A null counterpart (a deleted account) blocks nobody, so the
-- remaining member keeps the thread. A suspended viewer stays a member (03 §3.15); a banned or deleting one has nothing
-- social (02 DM-8, 08 §6.7).
create or replace function private.conversation_member(p_viewer uuid, p_conv uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(p_viewer is not null and not exists (
    select 1 from public.profile_private as pp
    where pp.user_id = p_viewer and pp.account_status in ('banned', 'deleting')) and exists (
    select 1 from public.conversations as c
    where c.id = p_conv
      and c.purge_after > now()
      and ((c.driver_id = p_viewer and (c.passenger_id is null or not private.is_blocked_between(p_viewer, c.passenger_id)))
        or (c.passenger_id = p_viewer and (c.driver_id is null or not private.is_blocked_between(p_viewer, c.driver_id))))),
    false)
$$;
revoke all on function private.conversation_member(uuid, uuid) from public, anon, authenticated, service_role;

-- 02 §5.3: the "no directory" rule, branch (2) a conversation between the two members that is not purged yet (08 §6.3):
-- purge_after still ahead. A viewer that is not an active member, a block either way, or a banned, deleting or suspended
-- subject ends every branch but "self".
create or replace function private.in_ride_context(p_viewer uuid, p_subject uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when p_viewer is null or p_subject is null then false
    when p_subject = p_viewer then true
    when not private.is_active_member(p_viewer) then false
    when private.is_blocked_between(p_viewer, p_subject) then false
    when exists (select 1 from public.profile_private as t
                 where t.user_id = p_subject
                   and (t.account_status in ('banned', 'deleting')
                     or (t.account_status = 'suspended' and t.suspended_until > now()))) then false
    else exists (
      select 1 from public.ride_requests as r
      where r.status = 'pending'
        and ((r.driver_id = p_viewer and r.passenger_id = p_subject)
          or (r.passenger_id = p_viewer and r.driver_id = p_subject)))
      -- (2) a conversation between them that is not purged yet
      or exists (
        select 1 from public.conversations as c
        where c.purge_after > now()
          and ((c.driver_id = p_viewer and c.passenger_id = p_subject)
            or (c.passenger_id = p_viewer and c.driver_id = p_subject)))
  end
$$;
revoke all on function private.in_ride_context(uuid, uuid) from public, anon, authenticated, service_role;
