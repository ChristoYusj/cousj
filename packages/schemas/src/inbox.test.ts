// The inbox's three answers (B25; 03 §4.8; 05 M43, §7.2, §8): list_notifications' page, mark_notifications_read's
// count and get_unread_counts' counts. Each is parsed before use: a malformed one is null. The parsed row keeps
// no `deep_link`: the app routes with notificationRoute(type, ctx), and `ctx` stays an object of unknown
// values that the screen checks.
import { describe, expect, it } from 'vitest';
import { parseMarkedCount, parseNotificationPage, parseUnreadCounts } from './inbox.ts';

// The rows private.emit stores (20261113120000_b13a_push_outbox.sql: a catalogue type, never a deep_link), as
// 20261128110000_b25_inbox.sql returns them, with PostgreSQL's jsonb timestamps. A ctx value is a string, number
// or boolean, never null (notifications_ctx_chk, private.params_ok), and holds the id 05 §11 routes the row by.
const unread = {
  id: '6f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f',
  type: 'request.created',
  ctx: {
    trip_id: '0b7e4c1a-2d3f-4a5b-8c6d-7e8f9a0b1c2d',
    request_id: '2c4e6a8b-1d3f-4b5c-9d7e-8f0a1b2c3d4e',
  },
  deep_link: null,
  created_at: '2026-12-02T07:15:00.123456+00:00',
  read_at: null,
};
const read = {
  id: 'a3b5c7d9-1e2f-4a6b-8c0d-2e4f6a8b0c1d',
  type: 'trip.cancelled',
  ctx: { trip_id: '0b7e4c1a-2d3f-4a5b-8c6d-7e8f9a0b1c2d' },
  deep_link: null,
  created_at: '2026-12-01T16:40:00+00:00',
  read_at: '2026-12-01T17:00:00+00:00',
};
const page = { notifications: [unread, read], has_more: true };

describe('parseNotificationPage', () => {
  it('reads a page, newest first, with its has_more', () => {
    expect(parseNotificationPage(page)).toEqual({
      notifications: [
        {
          id: '6f1c2a4e-8b3d-4f5a-9c7e-1d2b3a4c5e6f',
          type: 'request.created',
          ctx: {
            trip_id: '0b7e4c1a-2d3f-4a5b-8c6d-7e8f9a0b1c2d',
            request_id: '2c4e6a8b-1d3f-4b5c-9d7e-8f0a1b2c3d4e',
          },
          createdAt: '2026-12-02T07:15:00.123456+00:00',
          readAt: null,
        },
        {
          id: 'a3b5c7d9-1e2f-4a6b-8c0d-2e4f6a8b0c1d',
          type: 'trip.cancelled',
          ctx: { trip_id: '0b7e4c1a-2d3f-4a5b-8c6d-7e8f9a0b1c2d' },
          createdAt: '2026-12-01T16:40:00+00:00',
          readAt: '2026-12-01T17:00:00+00:00',
        },
      ],
      hasMore: true,
    });
  });

  it('reads an empty inbox', () => {
    expect(parseNotificationPage({ notifications: [], has_more: false })).toEqual({
      notifications: [],
      hasMore: false,
    });
  });

  it('keeps no deep link: the app routes from the type and the ctx', () => {
    // emit writes none, but the column is there: a row written another way can hold one (16-inbox.test.sql).
    const linked = { ...unread, deep_link: 'cousj://request/2c4e6a8b-1d3f-4b5c-9d7e-8f0a1b2c3d4e' };
    const parsed = parseNotificationPage({ notifications: [linked], has_more: false });
    expect(parsed?.notifications[0]).not.toHaveProperty('deep_link');
    expect(parsed?.notifications[0]).not.toHaveProperty('deepLink');
    expect(JSON.stringify(parsed)).not.toContain('cousj://');
  });

  it("keeps the ctx's values as they came, for the screen to check", () => {
    const ctx = { trip_id: 'not-a-uuid', seats: 2, nested: { a: [1] } };
    expect(
      parseNotificationPage({ notifications: [{ ...unread, ctx }], has_more: false })
        ?.notifications[0]?.ctx,
    ).toEqual(ctx);
  });

  it('reads a type it does not know, as long as it has the stored shape (the inbox shows every row)', () => {
    expect(
      parseNotificationPage({
        notifications: [{ ...unread, type: 'staff.note_v2' }],
        has_more: false,
      })?.notifications[0]?.type,
    ).toBe('staff.note_v2');
  });

  it('refuses a row that is not what the table stores', () => {
    const bad: unknown[] = [
      { ...unread, id: 'not-a-uuid' },
      { ...unread, id: null },
      { ...unread, type: '' },
      { ...unread, type: 'Request.Created' },
      { ...unread, type: 'request' },
      { ...unread, type: `a.${'b'.repeat(63)}` },
      { ...unread, ctx: null },
      { ...unread, ctx: [] },
      { ...unread, ctx: 'trip' },
      { ...unread, created_at: 'yesterday' },
      { ...unread, created_at: null },
      { ...unread, read_at: 12 },
      { ...unread, read_at: '2026-12-02 07:15' },
    ];
    for (const row of bad) {
      expect(parseNotificationPage({ notifications: [row], has_more: false })).toBeNull();
    }
    const partial: Record<string, unknown> = { ...unread };
    delete partial['read_at'];
    expect(parseNotificationPage({ notifications: [partial], has_more: false })).toBeNull();
  });

  it('refuses a page longer than 50 rows, the largest the server sends', () => {
    const rows = Array.from({ length: 51 }, () => read);
    expect(parseNotificationPage({ notifications: rows, has_more: true })).toBeNull();
    expect(
      parseNotificationPage({ notifications: rows.slice(0, 50), has_more: true })?.notifications,
    ).toHaveLength(50);
  });

  it('refuses a page whose list or has_more is missing or mistyped, and what is not an object', () => {
    expect(parseNotificationPage({ notifications: [unread] })).toBeNull();
    expect(parseNotificationPage({ has_more: false })).toBeNull();
    expect(parseNotificationPage({ notifications: null, has_more: false })).toBeNull();
    expect(parseNotificationPage({ notifications: [unread], has_more: 'no' })).toBeNull();
    for (const value of [null, undefined, [], 'page', 1, true]) {
      expect(parseNotificationPage(value)).toBeNull();
    }
  });
});

describe('parseMarkedCount', () => {
  it('reads how many rows were marked, zero included', () => {
    expect(parseMarkedCount({ marked: 3 })).toEqual({ marked: 3 });
    expect(parseMarkedCount({ marked: 0 })).toEqual({ marked: 0 });
  });

  it('refuses a count that is not a whole number of zero or more', () => {
    for (const marked of [-1, 1.5, '3', null, Number.NaN]) {
      expect(parseMarkedCount({ marked })).toBeNull();
    }
    for (const value of [{}, null, undefined, [], 3]) {
      expect(parseMarkedCount(value)).toBeNull();
    }
  });
});

describe('parseUnreadCounts', () => {
  it("reads the bell's count, zero included", () => {
    expect(parseUnreadCounts({ notifications: 4 })).toEqual({ notifications: 4 });
    expect(parseUnreadCounts({ notifications: 0 })).toEqual({ notifications: 0 });
  });

  it('ignores the keys later steps add (the Trips, Requests and Chats badges)', () => {
    expect(parseUnreadCounts({ notifications: 2, chats: 5, requests: 1 })).toEqual({
      notifications: 2,
    });
  });

  it('refuses a count that is missing or not a whole number of zero or more', () => {
    for (const notifications of [-1, 0.5, '4', null]) {
      expect(parseUnreadCounts({ notifications })).toBeNull();
    }
    for (const value of [{}, { chats: 1 }, null, undefined, [], 4]) {
      expect(parseUnreadCounts(value)).toBeNull();
    }
  });
});
