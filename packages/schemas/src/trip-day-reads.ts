// B38's two trip-day reads (03 §4.7; 05 M37, M40), as 20261217050000_b38_trip_day_reads.sql builds them:
// get_navigation_stops (the driver's pending stops in route order, with coordinates) and get_trip_wrap_up (per seat:
// the arrival, the late status and the no-show mark). A parser answers null for a malformed answer or one that breaks
// the server's own rules, and keeps nothing of what it refused. A stop's coordinate is for the maps hand-off only
// (04 §4.4.2): nothing here logs or stores it.
import { z } from 'zod';
import { BOOKING_STATUSES, type BookingStatus } from './my-trips.ts';
import { TRIP_DIRECTIONS, type TripDirection } from './search.ts';

const instant = z.iso.datetime({ offset: true });
const text = z.string().min(1);

export const NAVIGATION_STOP_KINDS = ['pickup', 'dropoff', 'campus', 'destination'] as const;
export type NavigationStopKind = (typeof NAVIGATION_STOP_KINDS)[number];

/** A stop of the trip, in route order. It has the `lat`, `lng` and `label` the Navigate hand-off's NavStop needs. */
export interface NavigationStop {
  /** The stop's place in the trip; null for the campus point, which has none. */
  seq: number | null;
  kind: NavigationStopKind;
  label: string;
  lat: number;
  lng: number;
}

/** get_navigation_stops' answer. */
export interface NavigationStops {
  tripId: string;
  direction: TripDirection;
  stops: NavigationStop[];
}

const navigationStop = z
  .object({
    seq: z.int().min(0).nullable(),
    kind: z.enum(NAVIGATION_STOP_KINDS),
    label: text,
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  // The campus point is the one stop with no sequence (get_navigation_stops).
  .refine((s) => (s.kind === 'campus') === (s.seq === null));

const navigationStops = z.object({
  trip_id: z.uuid(),
  direction: z.enum(TRIP_DIRECTIONS),
  // 8 seats at most, a pickup and a drop-off each, and the trip's end.
  stops: z.array(navigationStop).max(20),
});

export function parseNavigationStops(answer: unknown): NavigationStops | null {
  const parsed = navigationStops.safeParse(answer);
  if (!parsed.success) return null;
  const n = parsed.data;
  return {
    tripId: n.trip_id,
    direction: n.direction,
    stops: n.stops.map((s) => ({
      seq: s.seq,
      kind: s.kind,
      label: s.label,
      lat: s.lat,
      lng: s.lng,
    })),
  };
}

export const WRAP_UP_TRIP_STATUSES = ['in_progress', 'arrived', 'completed'] as const;
export type WrapUpTripStatus = (typeof WRAP_UP_TRIP_STATUSES)[number];

/** Where a seat's arrival came from (02 §4). */
export const ARRIVAL_SOURCES = ['driver_tap', 'passenger_tap', 'cron'] as const;
export type ArrivalSource = (typeof ARRIVAL_SOURCES)[number];

export const NO_SHOW_ROLES = ['driver', 'passenger'] as const;
export type NoShowRole = (typeof NO_SHOW_ROLES)[number];

export const NO_SHOW_STATUSES = ['pending', 'confirmed', 'disputed', 'voided'] as const;
export type NoShowStatus = (typeof NO_SHOW_STATUSES)[number];

/** The rider on a seat, in the driver's read: the full name and the mark (a ride context, 02 §7.1). */
export interface WrapUpRider {
  id: string;
  firstName: string;
  lastName: string;
  verified: boolean;
}

/** The no-show mark on a seat; `by` is the role that earned it (a passenger marked absent, or a driver who did not come). */
export interface WrapUpNoShow {
  by: NoShowRole;
  at: string;
  contestUntil: string | null;
  status: NoShowStatus;
}

export interface WrapUpSeat {
  bookingId: string;
  status: BookingStatus;
  arrival: { at: string; source: ArrivalSource } | null;
  /** null until B38c. Then an object, passed on as the server sent it: B38c names its keys and types it. */
  late: Record<string, unknown> | null;
  noShow: WrapUpNoShow | null;
  /** The driver's read only; a passenger reads their own seat and gets null here. */
  rider: WrapUpRider | null;
}

/** get_trip_wrap_up's answer. */
export interface TripWrapUp {
  tripId: string;
  tripStatus: WrapUpTripStatus;
  arrivedAt: string | null;
  bookings: WrapUpSeat[];
}

const seat = z.object({
  booking_id: z.uuid(),
  status: z.enum(BOOKING_STATUSES),
  arrival: z.object({ at: instant, source: z.enum(ARRIVAL_SOURCES) }).nullable(),
  late: z.record(z.string(), z.unknown()).nullable(),
  no_show: z
    .object({
      by: z.enum(NO_SHOW_ROLES),
      at: instant,
      contest_until: instant.nullable(),
      status: z.enum(NO_SHOW_STATUSES),
    })
    .nullable(),
  rider: z
    .object({ id: z.uuid(), first_name: text, last_name: text, verified: z.boolean() })
    .optional(),
});

const tripWrapUp = z
  .object({
    trip_id: z.uuid(),
    trip_status: z.enum(WRAP_UP_TRIP_STATUSES),
    arrived_at: instant.nullable(),
    // A trip carries 8 seats at most.
    bookings: z.array(seat).max(8),
  })
  // A seat appears once.
  .refine((w) => new Set(w.bookings.map((b) => b.booking_id)).size === w.bookings.length);

export function parseTripWrapUp(answer: unknown): TripWrapUp | null {
  const parsed = tripWrapUp.safeParse(answer);
  if (!parsed.success) return null;
  const w = parsed.data;
  return {
    tripId: w.trip_id,
    tripStatus: w.trip_status,
    arrivedAt: w.arrived_at,
    bookings: w.bookings.map((b) => ({
      bookingId: b.booking_id,
      status: b.status,
      arrival: b.arrival,
      late: b.late,
      noShow:
        b.no_show === null
          ? null
          : {
              by: b.no_show.by,
              at: b.no_show.at,
              contestUntil: b.no_show.contest_until,
              status: b.no_show.status,
            },
      rider:
        b.rider === undefined
          ? null
          : {
              id: b.rider.id,
              firstName: b.rider.first_name,
              lastName: b.rider.last_name,
              verified: b.rider.verified,
            },
    })),
  };
}
