// The inbox's three calls (B25; 03 §4.8; 05 M43, §7.2, §8): list_notifications for one page, newest first;
// mark_notifications_read for some rows, or every unread one; get_unread_counts for the bell. Each answer is
// parsed with @cousj/schemas and settled as the first run's reads settle theirs (first-run-reads.ts): the
// parsed answer, the server's parsed error (invalid_input, not_found, account_inactive; 03 §1.3) or a fault on
// the way (timeout, network, edge_blocked), never both; a malformed answer is `unknown` and keeps nothing the
// server sent. The caller owns the time limit and passes its abort signal. The push-token calls are in push-tokens.ts.
import {
  parseMarkedCount,
  parseNotificationPage,
  parseUnreadCounts,
  type MarkedCount,
  type NotificationPage,
  type UnreadCounts,
} from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/**
 * Which page: none for the newest; `before` an id the app holds for the older rows; `after` the newest id it
 * holds for the newer ones (the gap-fill, 05 §8). At most one cursor. `limit` 1 to 50, the server's 30 if left out.
 */
export type NotificationPageQuery =
  | { before?: string; after?: never; limit?: number }
  | { after?: string; before?: never; limit?: number };

/** The part of a client listNotifications uses; a SupabaseClient typed with the generated Database has it. */
export interface NotificationListClient {
  rpc(
    name: 'list_notifications',
    args: { p_before?: string; p_after?: string; p_limit?: number },
  ): {
    abortSignal(signal: AbortSignal): Pending;
  };
}

/** The part of a client markNotificationsRead uses; a SupabaseClient typed with the generated Database has it. */
export interface MarkNotificationsReadClient {
  rpc(
    name: 'mark_notifications_read',
    args: { p_ids?: string[] },
  ): {
    abortSignal(signal: AbortSignal): Pending;
  };
}

/** The part of a client getUnreadCounts uses; a SupabaseClient typed with the generated Database has it. */
export interface UnreadCountsClient {
  rpc(name: 'get_unread_counts'): { abortSignal(signal: AbortSignal): Pending };
}

/** One page of the caller's inbox; not_found when a cursor is not one of the caller's rows. */
export async function listNotifications(
  client: NotificationListClient,
  { before, after, limit }: NotificationPageQuery,
  signal: AbortSignal,
): Promise<RpcResult<NotificationPage>> {
  // Only the arguments given are sent, so the server's defaults apply to the others.
  const args = {
    ...(before === undefined ? {} : { p_before: before }),
    ...(after === undefined ? {} : { p_after: after }),
    ...(limit === undefined ? {} : { p_limit: limit }),
  };
  return settle(
    await client.rpc('list_notifications', args).abortSignal(signal),
    signal,
    parseNotificationPage,
  );
}

/** Marks the caller's unread rows among `ids` read, or every unread row when `ids` is null (the inbox opening). */
export async function markNotificationsRead(
  client: MarkNotificationsReadClient,
  ids: readonly string[] | null,
  signal: AbortSignal,
): Promise<RpcResult<MarkedCount>> {
  const args = ids === null ? {} : { p_ids: [...ids] };
  return settle(
    await client.rpc('mark_notifications_read', args).abortSignal(signal),
    signal,
    parseMarkedCount,
  );
}

/** The caller's unread counts: today the bell's. */
export async function getUnreadCounts(
  client: UnreadCountsClient,
  signal: AbortSignal,
): Promise<RpcResult<UnreadCounts>> {
  return settle(
    await client.rpc('get_unread_counts').abortSignal(signal),
    signal,
    parseUnreadCounts,
  );
}
