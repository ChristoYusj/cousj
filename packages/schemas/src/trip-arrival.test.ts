import { describe, expect, it } from 'vitest';
import {
  parseArrivalConfirmed,
  parseArrivalReport,
  parseContestOpened,
  parseContestWithdrawn,
  parseTripInterrupted,
} from './trip-arrival.ts';

const TRIP = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const BOOKING = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const OTHER = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
const DISPUTE = '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f';

// The answers as 20261216007000_b38_no_shows.sql and 20261216008000_b38_arrival.sql build them.
describe('parseArrivalReport (report_arrival)', () => {
  it('reads the seats completed and disputed, the trip status and the late status', () => {
    expect(
      parseArrivalReport({
        completed_booking_ids: [BOOKING],
        disputed_booking_ids: [OTHER],
        trip_status: 'in_progress',
        late_status: null,
      }),
    ).toEqual({
      completedBookingIds: [BOOKING],
      disputedBookingIds: [OTHER],
      tripStatus: 'in_progress',
      lateStatus: null,
    });
  });

  it('reads the late statuses B38c will send', () => {
    for (const lateStatus of ['on_time', 'half', 'full', 'not_measured'] as const) {
      expect(
        parseArrivalReport({
          completed_booking_ids: [],
          disputed_booking_ids: [],
          trip_status: 'arrived',
          late_status: lateStatus,
        })?.lateStatus,
      ).toBe(lateStatus);
    }
  });

  it('is null for a malformed answer, and keeps nothing of it', () => {
    const good = {
      completed_booking_ids: [BOOKING],
      disputed_booking_ids: [],
      trip_status: 'arrived',
      late_status: null,
    };
    expect(parseArrivalReport(null)).toBeNull();
    expect(parseArrivalReport({ ...good, trip_status: 'flying' })).toBeNull();
    expect(parseArrivalReport({ ...good, late_status: 'early' })).toBeNull();
    expect(parseArrivalReport({ ...good, completed_booking_ids: ['x'] })).toBeNull();
    expect(parseArrivalReport({ ...good, disputed_booking_ids: undefined })).toBeNull();
    // A seat is either completed or disputed, never both.
    expect(parseArrivalReport({ ...good, disputed_booking_ids: [BOOKING] })).toBeNull();
    // At most 8 seats ride one trip (report_arrival refuses more).
    const nine = Array.from(
      { length: 9 },
      (_, i) => `00000000-0000-4000-8000-00000000000${String(i)}`,
    );
    expect(parseArrivalReport({ ...good, completed_booking_ids: nine })).toBeNull();
  });
});

describe('parseArrivalConfirmed (confirm_arrival)', () => {
  it('reads the booking, its status, the trip status and the release time', () => {
    expect(
      parseArrivalConfirmed({
        booking_id: BOOKING,
        status: 'completed',
        trip_status: 'arrived',
        release_at: null,
      }),
    ).toEqual({ bookingId: BOOKING, status: 'completed', tripStatus: 'arrived', releaseAt: null });
    expect(
      parseArrivalConfirmed({
        booking_id: BOOKING,
        status: 'completed',
        trip_status: 'arrived',
        release_at: '2026-12-18T06:00:00+00:00',
      })?.releaseAt,
    ).toBe('2026-12-18T06:00:00+00:00');
  });

  it('is null when malformed', () => {
    const good = {
      booking_id: BOOKING,
      status: 'completed',
      trip_status: 'arrived',
      release_at: null,
    };
    expect(parseArrivalConfirmed(undefined)).toBeNull();
    expect(parseArrivalConfirmed({ ...good, status: 'gone' })).toBeNull();
    expect(parseArrivalConfirmed({ ...good, booking_id: 'x' })).toBeNull();
    expect(parseArrivalConfirmed({ ...good, release_at: 'tomorrow' })).toBeNull();
    expect(parseArrivalConfirmed({ ...good, release_at: undefined })).toBeNull();
  });
});

describe('parseTripInterrupted (interrupt_trip)', () => {
  it('reads the trip, its status and the seats cancelled or sent to staff', () => {
    expect(
      parseTripInterrupted({
        trip_id: TRIP,
        status: 'cancelled',
        cancelled_booking_ids: [BOOKING],
        disputed_booking_ids: [OTHER],
      }),
    ).toEqual({
      tripId: TRIP,
      status: 'cancelled',
      cancelledBookingIds: [BOOKING],
      disputedBookingIds: [OTHER],
    });
  });

  it('is null when malformed', () => {
    const good = {
      trip_id: TRIP,
      status: 'cancelled',
      cancelled_booking_ids: [],
      disputed_booking_ids: [],
    };
    expect(parseTripInterrupted({ ...good, status: 'x' })).toBeNull();
    expect(parseTripInterrupted({ ...good, trip_id: 3 })).toBeNull();
    expect(parseTripInterrupted({ ...good, cancelled_booking_ids: null })).toBeNull();
    expect(parseTripInterrupted([])).toBeNull();
  });
});

describe('parseContestOpened (open_contest)', () => {
  it('reads the dispute, the booking and the disputed status', () => {
    expect(
      parseContestOpened({ dispute_id: DISPUTE, booking_id: BOOKING, status: 'disputed' }),
    ).toEqual({ disputeId: DISPUTE, bookingId: BOOKING, status: 'disputed' });
  });

  it('is null when malformed', () => {
    expect(
      parseContestOpened({ dispute_id: DISPUTE, booking_id: BOOKING, status: 'open' }),
    ).toBeNull();
    expect(parseContestOpened({ dispute_id: DISPUTE, status: 'disputed' })).toBeNull();
    expect(parseContestOpened('disputed')).toBeNull();
  });
});

describe('parseContestWithdrawn (withdraw_contest)', () => {
  it('reads the dispute and the booking status it went back to, or null', () => {
    expect(
      parseContestWithdrawn({
        dispute_id: DISPUTE,
        status: 'withdrawn',
        booking_status: 'no_show',
      }),
    ).toEqual({ disputeId: DISPUTE, status: 'withdrawn', bookingStatus: 'no_show' });
    expect(
      parseContestWithdrawn({ dispute_id: DISPUTE, status: 'withdrawn', booking_status: null })
        ?.bookingStatus,
    ).toBeNull();
  });

  it('is null when malformed', () => {
    expect(
      parseContestWithdrawn({ dispute_id: DISPUTE, status: 'decided', booking_status: null }),
    ).toBeNull();
    expect(
      parseContestWithdrawn({ dispute_id: DISPUTE, status: 'withdrawn', booking_status: 'x' }),
    ).toBeNull();
    expect(parseContestWithdrawn({ status: 'withdrawn', booking_status: null })).toBeNull();
  });
});
