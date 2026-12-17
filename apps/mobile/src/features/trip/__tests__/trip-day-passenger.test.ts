// The booked passenger's trip day (05 M36 "Passenger actions", §4.3 Pickup range and Ride status; 03 §4.7): the
// pickup range is the centre ± 2 min in whole minutes, « Driver didn't come » opens at the server's instant,
// « I've arrived » from the departure while the trip runs, the status line from T−60 until the trip ends.
import { passengerDay, type PassengerDayTrip } from '../trip-day-passenger';

const T = (hhmm: string) => `2026-12-18T${hhmm}:00+02:00`;
const at = (hhmm: string) => new Date(T(hhmm));

function trip(
  over: Partial<PassengerDayTrip> = {},
  seat: Partial<PassengerDayTrip['myBooking']> = {},
): PassengerDayTrip {
  return {
    status: 'boarding',
    direction: 'to_campus',
    departureAt: T('07:25'),
    latestArrivalAt: T('08:30'),
    myBooking: {
      id: '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c',
      status: 'confirmed',
      pickupLabel: 'Jdeideh bridge',
      plannedEtaAt: T('07:41'),
      promisedAt: T('07:41'),
      atPickupAt: null,
      boardedAt: null,
      driverReportOpensAt: T('07:56'),
      ...seat,
    },
    ...over,
  };
}

describe('the pickup range and the promise (05 §4.3, S0-58)', () => {
  it('is the centre ± 2 minutes, whole minutes, before my pickup on a trip to the campus', () => {
    const day = passengerDay(trip(), at('07:00'));
    expect(day.pickup).toEqual({ from: at('07:39'), to: at('07:43') });
    expect(day.arrivesBy).toEqual(at('08:30'));
    expect(day.leaves).toBeNull();
  });

  it('takes the later of the estimate and the promised pickup as its centre', () => {
    const day = passengerDay(
      trip({}, { plannedEtaAt: T('07:41'), promisedAt: T('07:47') }),
      at('07:00'),
    );
    expect(day.pickup).toEqual({ from: at('07:45'), to: at('07:49') });
    expect(
      passengerDay(trip({}, { plannedEtaAt: T('07:50'), promisedAt: null }), at('07:00')).pickup,
    ).toEqual({
      from: at('07:48'),
      to: at('07:52'),
    });
  });

  it('rounds each end to the nearest whole minute', () => {
    const day = passengerDay(
      trip({}, { plannedEtaAt: '2026-12-18T07:41:40+02:00', promisedAt: null }),
      at('07:00'),
    );
    expect(day.pickup).toEqual({ from: at('07:40'), to: at('07:44') });
  });

  it('has no range when no time is known, after my pickup, or from a campus', () => {
    expect(
      passengerDay(trip({}, { plannedEtaAt: null, promisedAt: null }), at('07:00')).pickup,
    ).toBeNull();
    const boarded = passengerDay(
      trip({}, { status: 'boarded', boardedAt: T('07:42') }),
      at('07:45'),
    );
    expect(boarded.pickup).toBeNull();
    expect(boarded.arrivesBy).toEqual(at('08:30'));
    const from = passengerDay(
      trip({ direction: 'from_campus', latestArrivalAt: null }),
      at('07:00'),
    );
    expect(from.pickup).toBeNull();
    expect(from.arrivesBy).toBeNull();
    expect(from.leaves).toEqual(at('07:25'));
  });
});

describe('the ride status line (05 §4.3 Ride status)', () => {
  it('is none before T−60, pending from T−60 until Start trip, live once under way', () => {
    expect(passengerDay(trip({ status: 'scheduled' }), at('06:24')).status).toBe('none');
    expect(passengerDay(trip({ status: 'scheduled' }), at('06:25')).status).toBe('pending');
    expect(passengerDay(trip({ status: 'boarding' }), at('07:10')).status).toBe('pending');
    expect(passengerDay(trip({ status: 'in_progress' }), at('07:30')).status).toBe('live');
  });

  it('is over once the trip has arrived, completed, been cancelled or lapsed', () => {
    for (const status of ['arrived', 'completed', 'cancelled', 'lapsed'] as const) {
      expect(passengerDay(trip({ status }), at('08:00')).status).toBe('over');
    }
  });
});

describe('the quick replies (05 §13.4)', () => {
  it('show from T−60 until the ride is over', () => {
    expect(passengerDay(trip({ status: 'scheduled' }), at('06:24')).quickReplies).toBe(false);
    expect(passengerDay(trip({ status: 'scheduled' }), at('06:25')).quickReplies).toBe(true);
    expect(passengerDay(trip({ status: 'in_progress' }), at('08:00')).quickReplies).toBe(true);
    expect(passengerDay(trip({ status: 'arrived' }), at('08:30')).quickReplies).toBe(false);
    expect(passengerDay(trip({ status: 'cancelled' }), at('07:00')).quickReplies).toBe(false);
  });
});

describe("I'm on board (mark_boarded)", () => {
  it('is ready while the seat waits and the trip is boarding or running, done once boarded', () => {
    expect(passengerDay(trip({ status: 'scheduled' }), at('07:00')).boarded).toBe('none');
    expect(passengerDay(trip({ status: 'boarding' }), at('07:30')).boarded).toBe('ready');
    expect(passengerDay(trip({ status: 'in_progress' }), at('07:30')).boarded).toBe('ready');
    expect(
      passengerDay(trip({}, { status: 'boarded', boardedAt: T('07:42') }), at('07:45')).boarded,
    ).toBe('done');
    expect(passengerDay(trip({ status: 'arrived' }), at('08:30')).boarded).toBe('none');
  });
});

describe("Driver didn't come (report_driver_no_show)", () => {
  it("waits for the server's instant, then is ready, never before it", () => {
    const running = trip({ status: 'in_progress' });
    expect(passengerDay(running, at('07:55')).driverNoShow).toBe('waiting');
    expect(passengerDay(running, at('07:56')).driverNoShow).toBe('ready');
    expect(passengerDay(running, at('07:55')).driverNoShowOpensAt).toEqual(at('07:56'));
  });

  it('is offered only to a seat still waiting, and done once reported', () => {
    expect(
      passengerDay(
        trip({ status: 'in_progress' }, { status: 'boarded', boardedAt: T('07:42') }),
        at('08:00'),
      ).driverNoShow,
    ).toBe('none');
    expect(
      passengerDay(trip({ status: 'in_progress' }, { status: 'driver_no_show' }), at('08:00'))
        .driverNoShow,
    ).toBe('done');
    expect(
      passengerDay(trip({ status: 'in_progress' }, { driverReportOpensAt: null }), at('08:00'))
        .driverNoShow,
    ).toBe('none');
    expect(passengerDay(trip({ status: 'cancelled' }), at('08:00')).driverNoShow).toBe('none');
  });
});

describe("I've arrived (confirm_arrival) and the pinned bar", () => {
  it('is ready from the departure while the trip runs, and the bar offers it', () => {
    const running = trip({ status: 'in_progress' }, { status: 'boarded', boardedAt: T('07:42') });
    expect(passengerDay(running, at('07:24')).arrived).toBe('waiting');
    expect(passengerDay(running, at('07:24')).bar).toBe('message');
    expect(passengerDay(running, at('07:25')).arrived).toBe('ready');
    expect(passengerDay(running, at('07:25')).bar).toBe('arrived');
  });

  it('keeps Message the driver before the trip starts, and closes once it is over', () => {
    expect(passengerDay(trip({ status: 'boarding' }), at('07:30')).arrived).toBe('none');
    expect(passengerDay(trip({ status: 'boarding' }), at('07:30')).bar).toBe('message');
    expect(passengerDay(trip({ status: 'arrived' }, { status: 'boarded' }), at('08:30')).bar).toBe(
      'over',
    );
  });

  it('is done once my seat is completed', () => {
    const day = passengerDay(trip({ status: 'arrived' }, { status: 'completed' }), at('08:30'));
    expect(day.arrived).toBe('done');
    expect(day.bar).toBe('over');
  });
});
