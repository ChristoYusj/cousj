// admin_overview() answer (B46 part 2; 06 §9.2, §8.1). The console draws what is parsed here, so a malformed
// answer is null (a fault, never a half-drawn Overview), and a key the page does not name is dropped.
import { describe, expect, it } from 'vitest';
import { parseAdminOverview } from './admin-overview.ts';

const CAMPUS = '00000000-0000-4000-8000-0000000000c1';
const AT = '2026-12-17T08:00:00+00:00';

const answer = {
  campus_id: null,
  reports: {
    open_unassigned: 3,
    assigned_to_me: 1,
    escalated: 2,
    queue_total: 6,
    oldest_open_at: AT,
    overdue: 1,
  },
  contests: { open: 4, overdue: 2 },
  campuses: [
    {
      campus_id: CAMPUS,
      code: 'MSL',
      short_name: 'Mar Mikhael',
      trips_next_7d: 5,
      booked_seats: 9,
      open_pins: 0,
    },
  ],
};

describe('parseAdminOverview', () => {
  it('parses a whole answer, keys as the server names them', () => {
    expect(parseAdminOverview(answer)).toEqual(answer);
  });

  it('accepts a quiet queue: no oldest report, no campus', () => {
    const quiet = {
      ...answer,
      reports: { ...answer.reports, queue_total: 0, oldest_open_at: null, overdue: 0 },
      campuses: [],
    };
    expect(parseAdminOverview(quiet)?.reports.oldest_open_at).toBeNull();
    expect(parseAdminOverview(quiet)?.campuses).toEqual([]);
  });

  it('keeps the filter campus when one was asked for', () => {
    expect(parseAdminOverview({ ...answer, campus_id: CAMPUS })?.campus_id).toBe(CAMPUS);
  });

  it('drops a key it does not name, so nothing unexpected reaches the page', () => {
    const parsed = parseAdminOverview({
      ...answer,
      contests: { ...answer.contests, reporter_email: 'x@x.test' },
    });
    expect(parsed?.contests).toEqual({ open: 4, overdue: 2 });
  });

  it.each([
    ['null', null],
    ['text', 'overview'],
    ['no reports', { ...answer, reports: undefined }],
    ['a negative count', { ...answer, contests: { open: -1, overdue: 0 } }],
    ['a fractional count', { ...answer, contests: { open: 1.5, overdue: 0 } }],
    ['a count as text', { ...answer, contests: { open: '4', overdue: 0 } }],
    [
      'an instant without an offset',
      { ...answer, reports: { ...answer.reports, oldest_open_at: '2026-12-17T08:00:00' } },
    ],
    [
      'a campus id that is not a uuid',
      { ...answer, campuses: [{ ...answer.campuses[0], campus_id: 'MSL' }] },
    ],
  ])('answers null for %s', (_name, value) => {
    expect(parseAdminOverview(value)).toBeNull();
  });
});
