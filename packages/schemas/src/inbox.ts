// The inbox's three answers (B25; 02 §6.6.1; 03 §4.8; 05 M43, §7.2, §8), built by 20261128110000_b25_inbox.sql:
// list_notifications' page, mark_notifications_read's count and get_unread_counts' counts. A malformed answer
// is null. The parsed row keeps no `deep_link`: the app routes a row with notificationRoute(type, ctx)
// (apps/mobile/src/lib/notification-route.ts), so the stored link is never read. `ctx` stays an object of
// unknown values: it is untrusted, and the screen checks what it reads of it.
import { z } from 'zod';

/** One inbox row, as the app uses it. Timestamps stay ISO 8601 strings. */
export interface InboxNotification {
  id: string;
  /** A catalogue type (03 §3.20), or one the app does not know yet: the inbox still shows its row. */
  type: string;
  ctx: Readonly<Record<string, unknown>>;
  createdAt: string;
  /** Null while the row is unread. */
  readAt: string | null;
}

/** One page of the inbox, newest first. */
export interface NotificationPage {
  notifications: readonly InboxNotification[];
  /**
   * More rows than the page. For a first or `before` page they are older than the page's last row. An `after`
   * page holds the newest rows above the cursor, so the rest lie between the cursor and the page: reload the first
   * page, since asking `after` the page's newest row finds none of them.
   */
  hasMore: boolean;
}

/** How many unread rows mark_notifications_read marked. */
export interface MarkedCount {
  marked: number;
}

/** The unread counts. The Trips, Requests and Chats badges join it with their steps (05 §7.2). */
export interface UnreadCounts {
  /** The bell's count: the caller's unread inbox rows. */
  notifications: number;
}

const timestamp = z.iso.datetime({ offset: true });
const count = z.int().min(0);

const row = z.object({
  id: z.uuid(),
  // The table's own check (notifications_type_chk, 20261113120000_b13a_push_outbox.sql).
  type: z
    .string()
    .max(64)
    .regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/),
  ctx: z.record(z.string(), z.unknown()),
  created_at: timestamp,
  read_at: timestamp.nullable(),
});

// 50 is the largest page list_notifications sends (p_limit 1 to 50).
const page = z.object({ notifications: z.array(row).max(50), has_more: z.boolean() });

export function parseNotificationPage(answer: unknown): NotificationPage | null {
  const parsed = page.safeParse(answer);
  if (!parsed.success) return null;
  return {
    notifications: parsed.data.notifications.map((n) => ({
      id: n.id,
      type: n.type,
      ctx: n.ctx,
      createdAt: n.created_at,
      readAt: n.read_at,
    })),
    hasMore: parsed.data.has_more,
  };
}

const marked = z.object({ marked: count });

export function parseMarkedCount(answer: unknown): MarkedCount | null {
  const parsed = marked.safeParse(answer);
  return parsed.success ? { marked: parsed.data.marked } : null;
}

// Keys a later step adds are not read here until that step parses them.
const counts = z.object({ notifications: count });

export function parseUnreadCounts(answer: unknown): UnreadCounts | null {
  const parsed = counts.safeParse(answer);
  return parsed.success ? { notifications: parsed.data.notifications } : null;
}
