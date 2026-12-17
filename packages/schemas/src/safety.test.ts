import { describe, expect, it } from 'vitest';
import {
  REPORT_TARGET_KINDS,
  parseMyReports,
  parseReportCreated,
  parseUserBlocked,
  parseUserUnblocked,
} from './safety.ts';

const REPORT = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const OTHER = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';

// The answers as 20261216200000_b39_reports.sql and 20261216220000_b39_block.sql build them.
describe('REPORT_TARGET_KINDS', () => {
  it('is what create_report takes: `rating` is refused as not_available', () => {
    expect(REPORT_TARGET_KINDS).toEqual(['member', 'trip', 'message']);
  });
});

describe('parseReportCreated (create_report)', () => {
  it('reads the report id, new or the identical open one', () => {
    expect(parseReportCreated({ report_id: REPORT })).toEqual({ reportId: REPORT });
  });

  it('is null when malformed', () => {
    expect(parseReportCreated({ report_id: 'x' })).toBeNull();
    expect(parseReportCreated(null)).toBeNull();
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

  it('is null when malformed', () => {
    const good = { blocked: true, cancelled_bookings: 0, cancelled_requests: 0 };
    expect(parseUserBlocked({ ...good, blocked: false })).toBeNull();
    expect(parseUserBlocked({ ...good, cancelled_bookings: -1 })).toBeNull();
    expect(parseUserBlocked({ ...good, cancelled_requests: 1.5 })).toBeNull();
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
  });
});
