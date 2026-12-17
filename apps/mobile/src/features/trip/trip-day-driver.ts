// The driver's trip day as M36 reads it (05 M36 as amended by S0-113; 03 §4.7): from get_trip's stops and seats, the
// next stop with its two buttons, the stops after it, the campus and what the bar offers. Pure: the clock is the
// caller's `now`, and the instants the buttons open at are the server's (`hereOpensAt`, `absentOpensAt`), never
// computed here, so the server stays the one to refuse a tap that is too early (`too_early`).
import type { DriverTrip, TripStop } from '@cousj/api-client';

type DriverTripSeat = DriverTrip['seats'][number];

/** A stop of the day as a row. `n` is the pickup's number among the trip's pickups (1 first); null for others. */
export interface DayStop {
  seq: number;
  kind: TripStop['kind'];
  label: string;
  at: Date | null;
  n: number | null;
}

/**
 * A button's state: `waiting` (not open yet), `ready`, `done` (« I'm here » was signalled) or `none` (no seat to
 * act on: a stop to drop off, a seat that is no longer waiting).
 */
export type DayButton = 'waiting' | 'ready' | 'done' | 'none';

export interface NextStop {
  stop: DayStop;
  /** The seat the two buttons act on; null when there is none. */
  bookingId: string | null;
  here: DayButton;
  absent: DayButton;
  /** When « Absent » opens, for its "Absent · 07:46" label. */
  absentOpensAt: Date | null;
}

/**
 * What the ActionBar offers: Start trip (`start`), the same with no live seat to start for (`start_blocked`),
 * Navigate (`navigate`, with Arrived beside it) or nothing (`over`).
 */
export type DayBar = 'start' | 'start_blocked' | 'navigate' | 'over';

export interface DriverDay {
  next: NextStop | null;
  /** The stops after the next one, in route order. */
  later: DayStop[];
  /** The trip's campus (its end to a campus, its start from one). */
  campus: DayStop | null;
  bar: DayBar;
  /** Arrived is open: from the departure time. */
  arrived: boolean;
}

const LIVE: ReadonlySet<DriverTripSeat['status']> = new Set(['confirmed', 'boarded']);
const OPEN: ReadonlySet<DriverTrip['status']> = new Set(['boarding', 'in_progress']);
const BEFORE_START: ReadonlySet<DriverTrip['status']> = new Set(['scheduled', 'boarding']);

function row(stop: TripStop, n: number | null): DayStop {
  return {
    seq: stop.seq,
    kind: stop.kind,
    label: stop.label,
    at: stop.etaAt === null ? null : new Date(stop.etaAt),
    n,
  };
}

/** A seat that still needs the driver at its pickup: not reached yet, or the passenger says the driver missed it. */
const needsDriver = (seat: DriverTripSeat): boolean =>
  (seat.status === 'confirmed' && seat.atPickupAt === null) || seat.status === 'driver_no_show';

export function driverDay(trip: DriverTrip, now: Date): DriverDay {
  const ordered = [...trip.stops].sort((a, b) => a.seq - b.seq);
  let pickups = 0;
  const people = ordered
    .filter((s) => s.kind === 'pickup' || s.kind === 'dropoff')
    .map((s) => ({ stop: s, row: row(s, s.kind === 'pickup' ? (pickups += 1) : null) }))
    .filter(({ stop }) => stop.status === 'pending');
  // No call marks a pickup stop done before the arrival, so progress comes from the seats: a stop is left behind
  // once none of its seats needs the driver (reached, on board, absent, cancelled). With no seat data (an older
  // server) the stop's own status is all there is.
  const seatsAt = (seq: number) => trip.seats.filter((s) => s.pickupSeq === seq);
  const waiting = (seq: number) => seatsAt(seq).find(needsDriver);
  const actionable = people.filter(
    ({ stop }) => stop.kind !== 'pickup' || seatsAt(stop.seq).length === 0 || waiting(stop.seq),
  );
  // When everyone has been reached the last stop stays, with « I'm here » shown as sent.
  const reached = people.filter(
    ({ stop }) => stop.kind === 'pickup' && seatsAt(stop.seq).some((s) => s.status === 'confirmed'),
  );
  const first = actionable[0] ?? reached[reached.length - 1];
  const seat =
    first === undefined
      ? undefined
      : first.stop.kind !== 'pickup'
        ? undefined
        : (waiting(first.stop.seq) ??
          seatsAt(first.stop.seq).find((s) => s.status === 'confirmed'));
  const campusStop = ordered.find((s) =>
    trip.direction === 'to_campus' ? s.kind === 'destination' : s.kind === 'origin',
  );
  const open = OPEN.has(trip.status);
  const button = (opensAt: string): DayButton =>
    open && now.getTime() >= new Date(opensAt).getTime() ? 'ready' : 'waiting';
  const next: NextStop | null =
    first === undefined
      ? null
      : {
          stop: first.row,
          bookingId: seat?.bookingId ?? null,
          here:
            seat === undefined || seat.status !== 'confirmed'
              ? 'none'
              : seat.atPickupAt !== null
                ? 'done'
                : button(seat.hereOpensAt),
          absent:
            seat === undefined || !(needsDriver(seat) || seat.status === 'confirmed')
              ? 'none'
              : seat.atPickupAt !== null
                ? 'none'
                : button(seat.absentOpensAt),
          absentOpensAt: seat === undefined ? null : new Date(seat.absentOpensAt),
        };
  const live = trip.seats.some((s) => LIVE.has(s.status));
  const bar: DayBar = BEFORE_START.has(trip.status)
    ? live
      ? 'start'
      : 'start_blocked'
    : trip.status === 'in_progress'
      ? 'navigate'
      : 'over';
  return {
    next,
    later: actionable.filter((p) => p !== first).map((p) => p.row),
    campus: campusStop === undefined ? null : row(campusStop, null),
    bar,
    arrived: trip.status === 'in_progress' && now.getTime() >= new Date(trip.departureAt).getTime(),
  };
}
