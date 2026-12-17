import { describe, expect, it } from 'vitest';
import {
  REPORT_CATEGORIES,
  REPORT_SOURCES,
  REPORT_STATUSES,
  REPORT_TARGET_KINDS,
  parseBlockEffects,
  parseBlockedUsers,
  parseMyReports,
  parseReportCreated,
  parseUserBlocked,
  parseUserUnblocked,
} from './safety.ts';

const REPORT = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const OTHER = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';

// The answers as 20261216200000_b39_reports.sql and 20261216220000_b39_block.sql build them.
describe('the enums', () => {
  it('match 02 §4 as the migrations create them (charter by 20261217022000)', () => {
    expect(REPORT_CATEGORIES).toEqual([
      'harassment',
      'inappropriate_message',
      'unsafe_driving',
      'asked_for_cash_or_fare',
      'fake_identity',
      'discrimination',
      'spam',
      'low_rating_followup',
      'payment',
      'charter',
      'other',
    ]);
    expect(REPORT_SOURCES).toEqual(['profile', 'chat', 'trip', 'rating', 'urgence']);
    expect(REPORT_STATUSES).toEqual(['open', 'in_review', 'escalated', 'actioned', 'dismissed']);
    // `rating` is refused by create_report as not_available, so a call never offers it.
    expect(REPORT_TARGET_KINDS).toEqual(['member', 'trip', 'message']);
  });
});

describe('parseReportCreated (create_report)', () => {
  it('reads the report id, new or the identical open one', () => {
    expect(parseReportCreated({ report_id: REPORT })).toEqual({ reportId: REPORT });
  });

  it('is null when malformed', () => {
    expect(parseReportCreated({ report_id: 'x' })).toBeNull();
    expect(parseReportCreated({ id: REPORT })).toBeNull();
    expect(parseReportCreated(null)).toBeNull();
    expect(parseReportCreated([])).toBeNull();
  });
});

describe('parseMyReports (list_my_reports)', () => {
  const row = {
    id: REPORT,
    target_kind: 'member',
    category: 'harassment',
    source: 'chat',
    status: 'open',
    created_at: '2026-12-17T10:00:00.123456+00:00',
    closed_at: null,
  };

  it('reads each row, newest first as sent, and keeps no target or outcome', () => {
    const second = {
      ...row,
      id: OTHER,
      target_kind: 'rating',
      category: 'charter',
      source: 'rating',
      status: 'dismissed',
      closed_at: '2026-12-18T08:00:00+00:00',
      target_user_id: OTHER,
    };
    expect(parseMyReports([row, second])).toEqual([
      {
        id: REPORT,
        targetKind: 'member',
        category: 'harassment',
        source: 'chat',
        status: 'open',
        createdAt: '2026-12-17T10:00:00.123456+00:00',
        closedAt: null,
      },
      {
        id: OTHER,
        targetKind: 'rating',
        category: 'charter',
        source: 'rating',
        status: 'dismissed',
        createdAt: '2026-12-17T10:00:00.123456+00:00',
        closedAt: '2026-12-18T08:00:00+00:00',
      },
    ]);
  });

  it('reads an empty list', () => {
    expect(parseMyReports([])).toEqual([]);
  });

  it('is null when the answer or any row is malformed', () => {
    expect(parseMyReports(null)).toBeNull();
    expect(parseMyReports({})).toBeNull();
    expect(parseMyReports([row, { ...row, category: 'x' }])).toBeNull();
    expect(parseMyReports([{ ...row, status: 'x' }])).toBeNull();
    expect(parseMyReports([{ ...row, source: 'x' }])).toBeNull();
    expect(parseMyReports([{ ...row, target_kind: 'x' }])).toBeNull();
    expect(parseMyReports([{ ...row, created_at: 'yesterday' }])).toBeNull();
    expect(parseMyReports([{ ...row, closed_at: undefined }])).toBeNull();
  });
});

describe('parseUserBlocked (block_user)', () => {
  it('reads the counts of bookings and requests the block ended', () => {
    expect(
      parseUserBlocked({ blocked: true, cancelled_bookings: 2, cancelled_requests: 1 }),
    ).toEqual({ blocked: true, cancelledBookings: 2, cancelledRequests: 1 });
  });

  it('reads a repeat block (zero counts)', () => {
    expect(
      parseUserBlocked({ blocked: true, cancelled_bookings: 0, cancelled_requests: 0 }),
    ).toEqual({ blocked: true, cancelledBookings: 0, cancelledRequests: 0 });
  });

  it('is null when malformed', () => {
    const good = { blocked: true, cancelled_bookings: 0, cancelled_requests: 0 };
    expect(parseUserBlocked({ ...good, blocked: false })).toBeNull();
    expect(parseUserBlocked({ ...good, cancelled_bookings: -1 })).toBeNull();
    expect(parseUserBlocked({ ...good, cancelled_requests: 1.5 })).toBeNull();
    expect(parseUserBlocked({ blocked: true })).toBeNull();
    expect(parseUserBlocked(null)).toBeNull();
  });
});

describe('parseUserUnblocked (unblock_user)', () => {
  it('reads the unblocked answer', () => {
    expect(parseUserUnblocked({ unblocked: true })).toEqual({ unblocked: true });
  });

  it('is null when malformed', () => {
    expect(parseUserUnblocked({ unblocked: false })).toBeNull();
    expect(parseUserUnblocked({})).toBeNull();
    expect(parseUserUnblocked('true')).toBeNull();
  });
});

describe('parseBlockEffects (get_block_effects)', () => {
  const booking = {
    trip_id: REPORT,
    departure_at: '2026-12-18T06:30:00+00:00',
    direction: 'to_campus',
    campus_short_name: 'CST',
  };

  it('reads the shared bookings a block would cancel, by departure as sent', () => {
    expect(
      parseBlockEffects({
        bookings: [booking, { ...booking, trip_id: OTHER, direction: 'from_campus' }],
      }),
    ).toEqual([
      {
        tripId: REPORT,
        departureAt: '2026-12-18T06:30:00+00:00',
        direction: 'to_campus',
        campusShortName: 'CST',
      },
      {
        tripId: OTHER,
        departureAt: '2026-12-18T06:30:00+00:00',
        direction: 'from_campus',
        campusShortName: 'CST',
      },
    ]);
  });

  it('reads none', () => {
    expect(parseBlockEffects({ bookings: [] })).toEqual([]);
  });

  it('is null when malformed', () => {
    expect(parseBlockEffects({ bookings: [{ ...booking, direction: 'x' }] })).toBeNull();
    expect(parseBlockEffects({ bookings: [{ ...booking, departure_at: 'soon' }] })).toBeNull();
    expect(parseBlockEffects({ bookings: [{ ...booking, trip_id: 3 }] })).toBeNull();
    expect(parseBlockEffects({ bookings: null })).toBeNull();
    expect(parseBlockEffects([])).toBeNull();
  });
});

describe('parseBlockedUsers (list_blocked_users)', () => {
  const row = {
    user_id: REPORT,
    display_name: 'Maya Khoury',
    blocked_at: '2026-12-17T10:00:00.5+00:00',
  };

  it('reads the full name and nothing else, newest first as sent', () => {
    expect(parseBlockedUsers([row, { ...row, user_id: OTHER, role: 'driver' }])).toEqual([
      { userId: REPORT, displayName: 'Maya Khoury', blockedAt: '2026-12-17T10:00:00.5+00:00' },
      { userId: OTHER, displayName: 'Maya Khoury', blockedAt: '2026-12-17T10:00:00.5+00:00' },
    ]);
    expect(parseBlockedUsers([])).toEqual([]);
  });

  it('is null when malformed', () => {
    expect(parseBlockedUsers([{ ...row, display_name: 3 }])).toBeNull();
    expect(parseBlockedUsers([{ ...row, blocked_at: 'x' }])).toBeNull();
    expect(parseBlockedUsers([{ ...row, user_id: 'x' }])).toBeNull();
    expect(parseBlockedUsers({})).toBeNull();
  });
});
