import { describe, expect, it } from 'vitest';
import {
  parseAtPickup,
  parseBoarded,
  parseNoShowOutcome,
  parsePickupCode,
  parsePickupCodeAnswer,
  parseTripStarted,
} from './trip-day.ts';

const TRIP = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const BOOKING = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const DISPUTE = '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f';
const AT = '2026-12-16T05:20:00+00:00';

describe('parseTripStarted (start_trip)', () => {
  it('reads the trip, its status and when it started', () => {
    expect(parseTripStarted({ trip_id: TRIP, status: 'in_progress', started_at: AT })).toEqual({
      tripId: TRIP,
      status: 'in_progress',
      startedAt: AT,
    });
  });
  it('refuses any other status, a missing start and a malformed id', () => {
    expect(parseTripStarted({ trip_id: TRIP, status: 'boarding', started_at: AT })).toBeNull();
    expect(parseTripStarted({ trip_id: TRIP, status: 'in_progress', started_at: null })).toBeNull();
    expect(parseTripStarted({ trip_id: 'x', status: 'in_progress', started_at: AT })).toBeNull();
    expect(parseTripStarted(null)).toBeNull();
  });
});

describe('parseAtPickup and parseBoarded', () => {
  it('read the booking, its status and the instant', () => {
    expect(parseAtPickup({ booking_id: BOOKING, status: 'confirmed', at_pickup_at: AT })).toEqual({
      bookingId: BOOKING,
      status: 'confirmed',
      atPickupAt: AT,
    });
    expect(parseBoarded({ booking_id: BOOKING, status: 'boarded', boarded_at: AT })).toEqual({
      bookingId: BOOKING,
      status: 'boarded',
      boardedAt: AT,
    });
  });
  it('keep a replay whose instant is not set, and refuse an unknown status', () => {
    expect(
      parseAtPickup({ booking_id: BOOKING, status: 'boarded', at_pickup_at: null })?.atPickupAt,
    ).toBeNull();
    expect(parseBoarded({ booking_id: BOOKING, status: 'flying', boarded_at: AT })).toBeNull();
    expect(parseBoarded({ booking_id: BOOKING, status: 'boarded' })).toBeNull();
  });
});

describe('parsePickupCode (get_pickup_code)', () => {
  it('reads an open code with its four digits and the tries left', () => {
    expect(
      parsePickupCode({ booking_id: BOOKING, code: '0427', code_state: 'open', tries_left: 5 }),
    ).toEqual({ bookingId: BOOKING, code: '0427', codeState: 'open', triesLeft: 5 });
  });
  it('reads a used or a locked code as no code', () => {
    for (const codeState of ['used', 'locked'] as const) {
      expect(
        parsePickupCode({ booking_id: BOOKING, code: null, code_state: codeState, tries_left: 0 })
          ?.code,
      ).toBeNull();
    }
  });
  it('refuses a code that is not four digits, one shown outside open, and an open one without it', () => {
    const base = { booking_id: BOOKING, tries_left: 5 };
    expect(parsePickupCode({ ...base, code: '42', code_state: 'open' })).toBeNull();
    expect(parsePickupCode({ ...base, code: 'abcd', code_state: 'open' })).toBeNull();
    expect(parsePickupCode({ ...base, code: '0427', code_state: 'locked' })).toBeNull();
    expect(parsePickupCode({ ...base, code: null, code_state: 'open' })).toBeNull();
    expect(
      parsePickupCode({ ...base, code: '0427', code_state: 'open', tries_left: 6 }),
    ).toBeNull();
    expect(
      parsePickupCode({ ...base, code: '0427', code_state: 'open', tries_left: -1 }),
    ).toBeNull();
  });
});

describe('parsePickupCodeAnswer (submit_pickup_code)', () => {
  const matched = {
    booking_id: BOOKING,
    status: 'boarded',
    matched: true,
    tries_left: 5,
    pickup_code_at: AT,
    boarded_at: AT,
  };
  it('reads a match', () => {
    expect(parsePickupCodeAnswer(matched)).toEqual({
      bookingId: BOOKING,
      status: 'boarded',
      matched: true,
      triesLeft: 5,
      pickupCodeAt: AT,
      boardedAt: AT,
    });
  });
  it('reads a wrong code as an answer, with the tries left', () => {
    expect(
      parsePickupCodeAnswer({
        ...matched,
        status: 'confirmed',
        matched: false,
        tries_left: 3,
        pickup_code_at: null,
        boarded_at: null,
      }),
    ).toEqual({
      bookingId: BOOKING,
      status: 'confirmed',
      matched: false,
      triesLeft: 3,
      pickupCodeAt: null,
      boardedAt: null,
    });
  });
  it('refuses a match with no instant, a miss that carries one, and a bad count', () => {
    expect(parsePickupCodeAnswer({ ...matched, pickup_code_at: null })).toBeNull();
    expect(parsePickupCodeAnswer({ ...matched, matched: false })).toBeNull();
    expect(parsePickupCodeAnswer({ ...matched, tries_left: 9 })).toBeNull();
    expect(parsePickupCodeAnswer({ ...matched, matched: 'yes' })).toBeNull();
  });
});

describe('parseNoShowOutcome (mark_absent, report_driver_no_show)', () => {
  it('reads a mark', () => {
    expect(
      parseNoShowOutcome({ booking_id: BOOKING, status: 'no_show', outcome: 'no_show' }),
    ).toEqual({ bookingId: BOOKING, status: 'no_show', outcome: 'no_show', disputeId: null });
    expect(
      parseNoShowOutcome({
        booking_id: BOOKING,
        status: 'driver_no_show',
        outcome: 'driver_no_show',
      })?.outcome,
    ).toBe('driver_no_show');
  });
  it('reads two opposing claims as a dispute with its id', () => {
    expect(
      parseNoShowOutcome({
        booking_id: BOOKING,
        status: 'disputed',
        outcome: 'disputed',
        dispute_id: DISPUTE,
      }),
    ).toEqual({ bookingId: BOOKING, status: 'disputed', outcome: 'disputed', disputeId: DISPUTE });
  });
  it('reads the replay of a dispute, which has no id, and refuses an id on a plain mark', () => {
    expect(
      parseNoShowOutcome({ booking_id: BOOKING, status: 'disputed', outcome: 'disputed' })
        ?.disputeId,
    ).toBeNull();
    expect(
      parseNoShowOutcome({
        booking_id: BOOKING,
        status: 'no_show',
        outcome: 'no_show',
        dispute_id: DISPUTE,
      }),
    ).toBeNull();
  });
  it('refuses an unknown outcome', () => {
    expect(
      parseNoShowOutcome({ booking_id: BOOKING, status: 'no_show', outcome: 'maybe' }),
    ).toBeNull();
  });
});
