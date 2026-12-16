-- B31, issue #203 (design 03 §3.17, DL-19 (j); 02 §5.3; 08 §6.3, §6.4): a member whose suspension is running is out
-- of every ride context as a subject too, as private.person already reads it (B31 part 1c, round 1). The subject
-- guard of private.in_ride_context now drops a suspended subject (suspended_until still ahead) beside a banned or
-- deleting one, so profiles_select and get_person_card stop giving the other party of a pending request or a
-- conversation the suspended member's name, both ways. A suspension that has ended reads active (03 §1.2), as
-- private.is_active_member reads it. Re-created from 20261216016000_b35_conversations.sql word for word, but for the
-- subject guard and this header.

-- 02 §5.3: the "no directory" rule, B31's definition with branch (2), a conversation between the two members that
-- is not purged yet (08 §6.3). B33 part 1b adds branch (3), the bookings. A viewer that is not an active member, a
-- block either way, or a banned, deleting or suspended subject ends every branch but "self".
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
        where (c.driver_id = p_viewer and c.passenger_id = p_subject)
           or (c.passenger_id = p_viewer and c.driver_id = p_subject))
  end
$$;
revoke all on function private.in_ride_context(uuid, uuid) from public, anon, authenticated, service_role;
