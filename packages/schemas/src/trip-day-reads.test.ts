import { describe, expect, it } from 'vitest';
import { parseNavigationStops, parseTripWrapUp } from './trip-day-reads.ts';

const TRIP = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const B1 = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const B2 = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
const RIDER = '4d5e6f7a-8b9c-4d0e-9f1a-3b4c5d6e7f8a';
const AT = '2026-12-18T06:10:00.000Z';

// The answers as 20261217050000_b38_trip_day_reads.sql builds them.
const stop = (extra: Record<string, unknown> = {}) => ({
  seq: 1,
  kind: 'pickup',
  label: 'Place Sassine',
  lat: 33.8886,
  lng: 35.4955,
  ...extra,
});
const stops = (extra: Record<string, unknown> = {}) => ({
  trip_id: TRIP,
  direction: 'to_campus',
  stops: [
    stop(),
    stop({ seq: 2, kind: 'dropoff', label: 'Mar Mikhael' }),
    stop({ seq: null, kind: 'campus', label: 'CSH' }),
  ],
  ...extra,
});

describe('parseNavigationStops (get_navigation_stops)', () => {
  it('reads the stops in the order the server sent them', () => {
    expect(parseNavigationStops(stops())).toEqual({
      tripId: TRIP,
      direction: 'to_campus',
      stops: [
        { seq: 1, kind: 'pickup', label: 'Place Sassine', lat: 33.8886, lng: 35.4955 },
        { seq: 2, kind: 'dropoff', label: 'Mar Mikhael', lat: 33.8886, lng: 35.4955 },
        { seq: null, kind: 'campus', label: 'CSH', lat: 33.8886, lng: 35.4955 },
      ],
    });
  });

  it('reads the driver’s own end of a trip from the campus', () => {
    const answer = stops({
      direction: 'from_campus',
      stops: [stop({ seq: 3, kind: 'destination', label: 'Home' })],
    });
    expect(parseNavigationStops(answer)?.stops[0]?.kind).toBe('destination');
  });

  it('reads a trip with no stop left', () => {
    expect(parseNavigationStops(stops({ stops: [] }))?.stops).toEqual([]);
  });

  it('feeds navigate.ts: a stop has the lat, lng and label a NavStop needs', () => {
    const first = parseNavigationStops(stops())?.stops[0];
    expect(first).toMatchObject({ lat: 33.8886, lng: 35.4955, label: 'Place Sassine' });
  });

  it('is null for a malformed answer, and keeps nothing of it', () => {
    expect(parseNavigationStops(null)).toBeNull();
    expect(parseNavigationStops({})).toBeNull();
    expect(parseNavigationStops(stops({ trip_id: 'nope' }))).toBeNull();
    expect(parseNavigationStops(stops({ direction: 'sideways' }))).toBeNull();
    expect(parseNavigationStops(stops({ stops: [stop({ kind: 'origin' })] }))).toBeNull();
    expect(parseNavigationStops(stops({ stops: [stop({ lat: 91 })] }))).toBeNull();
    expect(parseNavigationStops(stops({ stops: [stop({ lng: -181 })] }))).toBeNull();
    expect(parseNavigationStops(stops({ stops: [stop({ lat: null })] }))).toBeNull();
    expect(parseNavigationStops(stops({ stops: [stop({ label: '' })] }))).toBeNull();
    // A campus point has no sequence; the other kinds have one.
    expect(parseNavigationStops(stops({ stops: [stop({ kind: 'campus' })] }))).toBeNull();
    expect(parseNavigationStops(stops({ stops: [stop({ seq: null })] }))).toBeNull();
    expect(
      parseNavigationStops(stops({ stops: Array.from({ length: 21 }, () => stop()) })),
    ).toBeNull();
  });
});

const seat = (extra: Record<string, unknown> = {}) => ({
  booking_id: B1,
  status: 'completed',
  arrival: { at: AT, source: 'driver_tap' },
  late: null,
  no_show: null,
  ...extra,
});
const wrapUp = (extra: Record<string, unknown> = {}) => ({
  trip_id: TRIP,
  trip_status: 'arrived',
  arrived_at: AT,
  bookings: [seat()],
  ...extra,
});
const rider = { id: RIDER, first_name: 'Maya', last_name: 'Khoury', verified: true };

describe('parseTripWrapUp (get_trip_wrap_up)', () => {
  it('reads a passenger’s own seat (no rider key)', () => {
    expect(parseTripWrapUp(wrapUp())).toEqual({
      tripId: TRIP,
      tripStatus: 'arrived',
      arrivedAt: AT,
      bookings: [
        {
          bookingId: B1,
          status: 'completed',
          arrival: { at: AT, source: 'driver_tap' },
          late: null,
          noShow: null,
          rider: null,
        },
      ],
    });
  });

  it('reads the driver’s seats with their riders', () => {
    const answer = wrapUp({
      bookings: [seat({ rider }), seat({ booking_id: B2, rider: { ...rider, verified: false } })],
    });
    const read = parseTripWrapUp(answer);
    expect(read?.bookings[0]?.rider).toEqual({
      id: RIDER,
      firstName: 'Maya',
      lastName: 'Khoury',
      verified: true,
    });
    expect(read?.bookings[1]?.rider?.verified).toBe(false);
  });

  it('reads a seat still on the road: no arrival, a trip not yet arrived', () => {
    const read = parseTripWrapUp(
      wrapUp({
        trip_status: 'in_progress',
        arrived_at: null,
        bookings: [seat({ status: 'boarded', arrival: null })],
      }),
    );
    expect(read?.arrivedAt).toBeNull();
    expect(read?.bookings[0]?.arrival).toBeNull();
  });

  it('reads every arrival source the server records', () => {
    for (const source of ['driver_tap', 'passenger_tap', 'cron'] as const) {
      const read = parseTripWrapUp(wrapUp({ bookings: [seat({ arrival: { at: AT, source } })] }));
      expect(read?.bookings[0]?.arrival?.source).toBe(source);
    }
  });

  it('reads a no-show mark, by either role, in any of its states', () => {
    const mark = {
      by: 'passenger',
      at: AT,
      contest_until: '2026-12-19T06:10:00.000Z',
      status: 'pending',
    };
    const read = parseTripWrapUp(
      wrapUp({ bookings: [seat({ status: 'no_show', arrival: null, no_show: mark })] }),
    );
    expect(read?.bookings[0]?.noShow).toEqual({
      by: 'passenger',
      at: AT,
      contestUntil: '2026-12-19T06:10:00.000Z',
      status: 'pending',
    });
    for (const status of ['pending', 'confirmed', 'disputed', 'voided'] as const) {
      const driverMark = { ...mark, by: 'driver', contest_until: null, status };
      const marked = parseTripWrapUp(wrapUp({ bookings: [seat({ no_show: driverMark })] }));
      expect(marked?.bookings[0]?.noShow?.status).toBe(status);
      expect(marked?.bookings[0]?.noShow?.contestUntil).toBeNull();
    }
  });

  it('keeps `late` null today and passes an object B38c sends, without naming its keys', () => {
    expect(parseTripWrapUp(wrapUp())?.bookings[0]?.late).toBeNull();
    const withLate = parseTripWrapUp(wrapUp({ bookings: [seat({ late: { anything: 1 } })] }));
    expect(withLate).not.toBeNull();
    expect(withLate?.bookings[0]?.late).toEqual({ anything: 1 });
    expect(parseTripWrapUp(wrapUp({ bookings: [seat({ late: 'late' })] }))).toBeNull();
  });

  it('reads a trip with no seat', () => {
    expect(parseTripWrapUp(wrapUp({ bookings: [] }))?.bookings).toEqual([]);
  });

  it('is null for a malformed answer, and keeps nothing of it', () => {
    expect(parseTripWrapUp(null)).toBeNull();
    expect(parseTripWrapUp({})).toBeNull();
    expect(parseTripWrapUp(wrapUp({ trip_id: 'x' }))).toBeNull();
    // Before the trip runs the server answers invalid_state, never a read.
    expect(parseTripWrapUp(wrapUp({ trip_status: 'scheduled' }))).toBeNull();
    expect(parseTripWrapUp(wrapUp({ arrived_at: 'yesterday' }))).toBeNull();
    expect(parseTripWrapUp(wrapUp({ bookings: [seat({ status: 'flying' })] }))).toBeNull();
    expect(parseTripWrapUp(wrapUp({ bookings: [seat({ booking_id: 'x' })] }))).toBeNull();
    expect(
      parseTripWrapUp(wrapUp({ bookings: [seat({ arrival: { at: AT, source: 'telepathy' } })] })),
    ).toBeNull();
    expect(
      parseTripWrapUp(wrapUp({ bookings: [seat({ arrival: { source: 'cron' } })] })),
    ).toBeNull();
    expect(
      parseTripWrapUp(
        wrapUp({
          bookings: [
            seat({ no_show: { by: 'admin', at: AT, contest_until: null, status: 'pending' } }),
          ],
        }),
      ),
    ).toBeNull();
    expect(parseTripWrapUp(wrapUp({ bookings: [seat({ rider: { id: RIDER } })] }))).toBeNull();
    // A seat appears once, and a trip carries 8 seats at most.
    expect(parseTripWrapUp(wrapUp({ bookings: [seat(), seat()] }))).toBeNull();
    const nine = Array.from({ length: 9 }, (_, i) =>
      seat({ booking_id: `00000000-0000-4000-8000-00000000000${String(i)}` }),
    );
    expect(parseTripWrapUp(wrapUp({ bookings: nine }))).toBeNull();
  });

  it('reads the offset form Postgres sends, and keeps only an arrival’s two keys', () => {
    const read = parseTripWrapUp(
      wrapUp({
        arrived_at: '2026-12-18T08:10:00.123456+02:00',
        bookings: [
          seat({ arrival: { at: '2026-12-18T06:10:00+00:00', source: 'cron', extra: 1 } }),
        ],
      }),
    );
    expect(read?.arrivedAt).toBe('2026-12-18T08:10:00.123456+02:00');
    expect(read?.bookings[0]?.arrival).toEqual({ at: '2026-12-18T06:10:00+00:00', source: 'cron' });
  });

  it('refuses a no-show mark whose instant is not an instant', () => {
    const mark = { by: 'driver', at: 'soon', contest_until: null, status: 'pending' };
    expect(parseTripWrapUp(wrapUp({ bookings: [seat({ no_show: mark })] }))).toBeNull();
  });
});

describe('parseNavigationStops (bounds)', () => {
  it('refuses a coordinate past either bound, and a sequence that is not a whole number from 0', () => {
    expect(parseNavigationStops(stops({ stops: [stop({ lat: -91 })] }))).toBeNull();
    expect(parseNavigationStops(stops({ stops: [stop({ lng: 181 })] }))).toBeNull();
    expect(parseNavigationStops(stops({ stops: [stop({ seq: -1 })] }))).toBeNull();
    expect(parseNavigationStops(stops({ stops: [stop({ seq: 1.5 })] }))).toBeNull();
    expect(
      parseNavigationStops(stops({ stops: [stop({ lat: -90, lng: 180, seq: 0 })] })),
    ).not.toBeNull();
  });
});
