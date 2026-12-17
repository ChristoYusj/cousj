import { describe, expect, it } from 'vitest';
import { parseReportDetail } from './admin-reports.ts';

const ID = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const TARGET = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const REPORTER = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
const AT = '2026-12-16T06:12:00.123456+00:00';

// The answers as 20261217225000_b40_report_reads.sql builds them.
const row = {
  id: ID,
  target_kind: 'member',
  category: 'harassment',
  source: 'chat',
  status: 'escalated',
  escalated: true,
  created_at: AT,
  target: { user_id: TARGET, display_name: 'Maya Khoury' },
  reporter: { user_id: REPORTER, display_name: 'Karim Saad' },
  assigned_to: null,
  open_on_target: 2,
};

const detail = {
  ...row,
  note: 'He kept messaging me.',
  resolution_reason: null,
  updated_at: AT,
  closed_at: null,
  has_conversation: true,
  trip_id: '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f',
  evidence: {
    schema: 1,
    captured_at: AT,
    target: { user_id: TARGET, display_name: 'Maya Khoury', faculty: null },
    trip: {
      trip_id: '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f',
      direction: 'to_campus',
      departure_at: AT,
      status: 'completed',
      notes: null,
      stops: [
        { seq: 1, label: 'Driver departure', lat: 33.9, lng: 35.5 },
        { seq: 2, label: 'CST Mar Roukoz' },
      ],
    },
    // messages.id is a bigint, so the snapshot (jsonb_build_object in create_report) holds it as a JSON number.
    messages: [{ id: 42, sender: 'target', sent_at: AT, body: '<b>hello</b>' }],
    request_note: null,
    photo_path: 'reports/abc.jpg',
    rating: null,
  },
  target_history: {
    account_status: 'active',
    reports_received_12m: 3,
    blocking_cancellations: 1,
    sanctions: [
      { action: 'warn', suspend_days: null, starts_at: AT, ends_at: null, lifted: false },
    ],
  },
  related: [{ id: REPORTER, category: 'spam', status: 'open', created_at: AT }],
};

describe('parseReportDetail (admin_get_report)', () => {
  it('reads the report, its evidence snapshot, the history and the related reports', () => {
    const report = parseReportDetail(detail);
    expect(report).toMatchObject({
      id: ID,
      note: 'He kept messaging me.',
      hasConversation: true,
      assignedTo: null,
      targetHistory: { accountStatus: 'active', reportsReceived12m: 3, blockingCancellations: 1 },
      related: [{ id: REPORTER, category: 'spam', status: 'open', createdAt: AT }],
    });
    expect(report?.targetHistory.sanctions).toEqual([
      { action: 'warn', suspendDays: null, startsAt: AT, endsAt: null, lifted: false },
    ]);
    expect(report?.evidence?.messages).toEqual([
      { id: '42', sender: 'target', sentAt: AT, body: '<b>hello</b>' },
    ]);
    expect(report?.evidence?.trip?.stops).toEqual([
      { seq: 1, label: 'Driver departure' },
      { seq: 2, label: 'CST Mar Roukoz' },
    ]);
  });

  it('never carries a coordinate or the photo path, whatever the snapshot holds', () => {
    expect(JSON.stringify(parseReportDetail(detail))).not.toMatch(
      /33\.9|35\.5|"lat"|"lng"|abc\.jpg/,
    );
  });

  it('shows a report whose snapshot is not schema 1 without the snapshot', () => {
    const report = parseReportDetail({ ...detail, evidence: { schema: 2, anything: true } });
    expect(report?.id).toBe(ID);
    expect(report?.evidence).toBeNull();
    expect(parseReportDetail({ ...detail, evidence: null })?.evidence).toBeNull();
  });

  it('refuses a detail with an unknown status or one that is not an object', () => {
    expect(parseReportDetail({ ...detail, status: 'closed' })).toBeNull();
    expect(parseReportDetail({ ...detail, target_history: null })).toBeNull();
    expect(parseReportDetail('x')).toBeNull();
  });
});
