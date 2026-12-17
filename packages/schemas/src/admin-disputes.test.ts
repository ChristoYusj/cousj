// admin_list_disputes() and admin_get_dispute() answers (B42; 06 §9.4, §10). The console shows what is parsed,
// so a malformed answer is null (a fault, never a half-drawn page), and the detail keeps only the three
// evidence buckets and no coordinate (02 DM-10, 06 §2), whatever the server sent.
import { describe, expect, it } from 'vitest';
import {
  decodeDisputeCursor,
  encodeDisputeCursor,
  parseDisputeDetail,
  parseDisputeList,
} from './admin-disputes.ts';

const ID = '00000000-0000-4000-8000-0000000000d1';
const USER_A = '00000000-0000-4000-8000-0000000000a1';
const USER_B = '00000000-0000-4000-8000-0000000000b1';
const AT = '2026-12-17T08:00:00+00:00';

const row = {
  id: ID,
  subject: 'passenger_no_show',
  status: 'open',
  decision: null,
  opened_at: AT,
  window_ends_at: '2026-12-18T08:00:00+00:00',
  overdue: false,
  opened_role: 'passenger',
  reason_code: 'i_was_there',
  contester: { id: USER_A, display_name: 'Maya Khoury' },
  other_party: { id: USER_B, display_name: 'Karim Haddad' },
  trip_id: '00000000-0000-4000-8000-0000000000c1',
  trip_date: '2026-12-17T06:30:00+00:00',
};

const history = { opened: 2, received: 0, decided_for: 1, decided_against: 0 };

const detail = {
  ...row,
  decision_detail: {},
  note: 'I was at the gate.',
  resolved_at: null,
  resolved_by: null,
  resolution_reason: null,
  contester_history: history,
  other_party_history: null,
  trip: {
    id: row.trip_id,
    direction: 'to_campus',
    status: 'completed',
    departure_at: row.trip_date,
    latest_arrival_at: null,
    campus_code: 'MSH',
  },
  booking: {
    id: '00000000-0000-4000-8000-0000000000e1',
    status: 'disputed',
    window_start_at: row.trip_date,
    window_end_at: '2026-12-17T06:40:00+00:00',
    confirmed_at: AT,
  },
  reliability_event: {
    kind: 'no_show',
    role: 'passenger',
    status: 'disputed',
    created_at: AT,
    contest_until: '2026-12-18T08:00:00+00:00',
  },
  at_pickup_before_absent: true,
  timeline: [
    { kind: 'accepted', source: 'system', at: AT },
    {
      kind: 'at_pickup',
      source: 'driver',
      at: AT,
      flags: ['far'],
      evidence: { dist_bucket: '<=150m', acc_bucket: 'low', dwell_s: 42, lat: 33.88, lng: 35.5 },
    },
  ],
  related: [
    {
      id: ID,
      subject: 'conflicting_no_show',
      status: 'open',
      decision: null,
      opened_role: 'driver',
    },
  ],
};

describe('parseDisputeList', () => {
  it('reads the rows and turns the next cursor into one opaque string', () => {
    const cursor = { opened_at: AT, id: ID };
    const page = parseDisputeList({ rows: [row], next_cursor: cursor });
    expect(page?.rows[0]).toMatchObject({
      id: ID,
      subject: 'passenger_no_show',
      openedAt: AT,
      overdue: false,
      contester: { id: USER_A, displayName: 'Maya Khoury' },
      tripDate: row.trip_date,
    });
    expect(page?.nextCursor).toBe(encodeDisputeCursor(cursor));
    expect(decodeDisputeCursor(page?.nextCursor ?? '')).toEqual(cursor);
  });

  it('has no next cursor on the last page and keeps a deleted member as null', () => {
    const page = parseDisputeList({ rows: [{ ...row, contester: null }], next_cursor: null });
    expect(page?.nextCursor).toBeNull();
    expect(page?.rows[0]?.contester).toBeNull();
  });

  it.each([
    ['not an object', 'rows'],
    ['rows missing', { next_cursor: null }],
    ['a row without its id', { rows: [{ ...row, id: 'x' }], next_cursor: null }],
    [
      'an offset-less time',
      { rows: [{ ...row, opened_at: '2026-12-17T08:00:00' }], next_cursor: null },
    ],
    ['a cursor of the wrong shape', { rows: [], next_cursor: { id: ID } }],
  ])('is null for %s', (_name, answer) => {
    expect(parseDisputeList(answer)).toBeNull();
  });
});

describe('decodeDisputeCursor', () => {
  it.each(['', 'not json', '{"id":"x"}', '[]', 'null'])('is null for %j', (text) => {
    expect(decodeDisputeCursor(text)).toBeNull();
  });
});

describe('parseDisputeDetail', () => {
  it('reads the contest, its parties, the mark, the timeline and the related contests', () => {
    const value = parseDisputeDetail(detail);
    expect(value).toMatchObject({
      id: ID,
      note: 'I was at the gate.',
      atPickupBeforeAbsent: true,
      contesterHistory: { opened: 2, decidedFor: 1 },
      otherPartyHistory: null,
      trip: { campusCode: 'MSH', direction: 'to_campus' },
      booking: { status: 'disputed' },
      reliabilityEvent: { kind: 'no_show', role: 'passenger' },
      related: [{ id: ID, subject: 'conflicting_no_show', openedRole: 'driver' }],
    });
    expect(value?.timeline).toHaveLength(2);
    expect(value?.timeline[1]).toMatchObject({
      kind: 'at_pickup',
      source: 'driver',
      flags: ['far'],
    });
  });

  it('keeps the three evidence buckets and drops every other key, a coordinate included', () => {
    const value = parseDisputeDetail(detail);
    expect(value?.timeline[1]?.evidence).toEqual({
      distBucket: '<=150m',
      accBucket: 'low',
      dwellS: 42,
    });
    expect(JSON.stringify(value)).not.toMatch(/33\.88|35\.5|"lat"|"lng"/);
  });

  it('reads a decided contest and a system contest with no booking or mark', () => {
    const value = parseDisputeDetail({
      ...detail,
      status: 'decided',
      decision: 'void',
      resolved_at: AT,
      resolved_by: { id: USER_B, display_name: 'Lina Fakhoury' },
      resolution_reason: 'The driver left early.',
      contester: null,
      booking: null,
      reliability_event: null,
      at_pickup_before_absent: null,
      trip: { ...detail.trip, latest_arrival_at: AT },
    });
    expect(value).toMatchObject({
      status: 'decided',
      decision: 'void',
      resolvedBy: { displayName: 'Lina Fakhoury' },
      resolutionReason: 'The driver left early.',
      contester: null,
      booking: null,
      reliabilityEvent: null,
      atPickupBeforeAbsent: null,
    });
  });

  it.each([
    ['a timeline that is not a list', { ...detail, timeline: {} }],
    ['an event without a source', { ...detail, timeline: [{ kind: 'accepted', at: AT }] }],
    ['a trip without a campus', { ...detail, trip: { ...detail.trip, campus_code: undefined } }],
    [
      'a history with a text count',
      { ...detail, contester_history: { ...history, opened: 'two' } },
    ],
    ['nothing', null],
  ])('is null for %s', (_name, answer) => {
    expect(parseDisputeDetail(answer)).toBeNull();
  });
});
