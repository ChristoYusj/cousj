-- B25, the inbox's database part (design 03 §1.2, §4.8; 05 M43, §7.2, §8, §10.2; 02 §6.6.1; BUILD-STEPS B25):
-- list_notifications, mark_notifications_read and get_unread_counts. register_push_token and
-- unregister_push_token are B13a's (20261113120000_b13a_push_outbox.sql), so this step adds no token RPC. Each
-- reads or marks the caller's own rows only and takes no member id (03 §1.1); a suspended or banned member may
-- still call them, a member being deleted may not (03 §1.2: assert_not_deleted, as B13a's notifications row of
-- security/rls-matrix.yaml reads own rows in any account state). Decided by Claude (technical, delegated; the
-- decisions log, Sat 28 Nov 2026): the keyset cursor, the page sizes, the 100-id cap and the counts' shape.

-- 05 M43 and §8: the caller's inbox, newest first, as {notifications: [{id, type, ctx, deep_link, created_at,
-- read_at}], has_more}. A page holds p_limit rows (1 to 50, 30 by default). p_before (an older page) and
-- p_after (the rows newer than the newest one the app holds, its gap-fill after notification.created or a
-- (re)subscribe) are ids of the caller's own rows, at most one of them; any other id is not_found, the same
-- answer for a missing row and another member's (03 §1.3). With p_after the page holds the newest of the newer
-- rows and has_more says that more are newer than the cursor, so the app reloads the first page. The order is
-- (created_at, id): created_at is its transaction's start, so a row whose transaction commits after a newer
-- row's can sort behind a cursor the app already holds; the first page, fetched when the inbox opens, shows it,
-- and get_unread_counts counts it. The ctx goes back whole: only the recipient reads it (03 §1.7), and
-- private.emit, its only writer, refuses a coordinate key in it.
create function public.list_notifications(p_before uuid default null, p_after uuid default null,
  p_limit integer default 30)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_cursor_at timestamptz;
  v_cursor_id uuid;
  v_rows jsonb;
  v_more boolean;
begin
  perform private.assert_not_deleted(v_uid);
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'limit', 'rule', 'range')::text, hint = 'errors.invalid_input';
  end if;
  if p_before is not null and p_after is not null then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'cursor', 'rule', 'one_of')::text, hint = 'errors.invalid_input';
  end if;
  if p_before is not null or p_after is not null then
    select n.created_at, n.id into v_cursor_at, v_cursor_id
    from public.notifications as n
    where n.id = coalesce(p_before, p_after) and n.user_id = v_uid;
    if not found then
      raise exception using errcode = 'PT404', message = 'not_found', hint = 'errors.not_found';
    end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'type', p.type, 'ctx', p.ctx, 'deep_link', p.deep_link,
        'created_at', p.created_at, 'read_at', p.read_at) order by p.created_at desc, p.id desc)
      filter (where p.rn <= p_limit), '[]'),
    count(*) > p_limit
  into v_rows, v_more
  from (
    select n.id, n.type, n.ctx, n.deep_link, n.created_at, n.read_at,
      row_number() over (order by n.created_at desc, n.id desc) as rn
    from public.notifications as n
    where n.user_id = v_uid
      and (p_before is null or (n.created_at, n.id) < (v_cursor_at, v_cursor_id))
      and (p_after is null or (n.created_at, n.id) > (v_cursor_at, v_cursor_id))
    order by n.created_at desc, n.id desc
    limit p_limit + 1
  ) as p;
  return jsonb_build_object('notifications', v_rows, 'has_more', v_more);
end;
$$;
revoke all on function public.list_notifications(uuid, uuid, integer) from public, anon, service_role;
grant execute on function public.list_notifications(uuid, uuid, integer) to authenticated;
comment on function public.list_notifications(uuid, uuid, integer) is
  'B25, 05 M43: the caller''s own inbox, newest first, in keyset pages of 1 to 50 (p_before or p_after).';

-- 03 §4.8: read_at = now() on the caller's own unread rows among p_ids, or on all of them when p_ids is null
-- (the inbox opening, 05 M43; a push tap marks its one row, 05 §10.2). A row already read keeps its first read
-- time; another member's id, or a missing one, is passed over without a word. At most 100 ids, none null.
-- Returns {marked}.
create function public.mark_notifications_read(p_ids uuid[] default null) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
  v_marked integer;
begin
  perform private.assert_not_deleted(v_uid);
  if p_ids is not null and cardinality(p_ids) > 100 then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'ids', 'rule', 'length')::text, hint = 'errors.invalid_input';
  end if;
  if p_ids is not null and exists (select 1 from unnest(p_ids) as i (id) where i.id is null) then
    raise exception using errcode = 'PT400', message = 'invalid_input',
      detail = json_build_object('field', 'ids', 'rule', 'format')::text, hint = 'errors.invalid_input';
  end if;
  update public.notifications as n set read_at = now()
  where n.user_id = v_uid and n.read_at is null and (p_ids is null or n.id = any (p_ids));
  get diagnostics v_marked = row_count;
  return jsonb_build_object('marked', v_marked);
end;
$$;
revoke all on function public.mark_notifications_read(uuid[]) from public, anon, service_role;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;
comment on function public.mark_notifications_read(uuid[]) is
  'B25, 03 §4.8: marks the caller''s own unread notifications read (null = all; at most 100 ids).';

-- 05 §7.2 ['counts']: the bell's count, the caller's unread rows (02 §6.6.1's badge index), as
-- {notifications}. The Trips, Requests and Chats badges join it as keys with the steps that bring their tables.
create function public.get_unread_counts() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid constant uuid := (select auth.uid());
begin
  perform private.assert_not_deleted(v_uid);
  return jsonb_build_object('notifications',
    (select count(*) from public.notifications as n where n.user_id = v_uid and n.read_at is null));
end;
$$;
revoke all on function public.get_unread_counts() from public, anon, service_role;
grant execute on function public.get_unread_counts() to authenticated;
comment on function public.get_unread_counts() is
  'B25, 05 §7.2: the caller''s unread notifications, the bell''s count; the tabs'' counts come with their steps.';
