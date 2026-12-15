// B28's answers (03 §4.2, §4.1; 02 §7.1; 05 M20, M21, M26, M38): what publish_trip, get_trip (the driver's
// own page) and record_consent return. Built by 20261128170000_b28_review_fixes.sql,
// 20261128220000_b31_request_reads.sql and 20261128090000_b24a_first_run.sql; get_trip's booked-passenger page
// (02 §7.1, 08 V-4) by 20261215210000_b31_get_trip_passenger.sql. The parsed values keep only the keys the
// screens use: an unknown key is dropped, so a role, a badge or a home pin never reaches the app, even if the
// server one day sends it. get_trip's requester page (B31) is read in ride-request.ts; each parser is null for
// another relation's answer, so one page is never taken for another. A malformed answer is null.
import { z } from 'zod';
import { TRIP_DIRECTIONS, type TripDirection } from './search.ts';

/** One USJ campus and one direction per trip (03 DL-18): the search's list, one definition for both. */
export type TripDirectionValue = TripDirection;

/** The trip_status enum, in its order. */
export const TRIP_STATUSES = [
  'scheduled',
  'boarding',
  'in_progress',
  'arrived',
  'completed',
  'cancelled',
  'lapsed',
] as const;
export type TripStatus = (typeof TRIP_STATUSES)[number];

/** The consent_purpose enum (02 §6.1.7). */
export const CONSENT_PURPOSES = [
  'location_pin',
  'notifications',
  'live_location',
  'wallet_terms',
] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];
export type ConsentAction = 'grant' | 'withdraw';

/** publish_trip's answer: the trips it created and the first departure (03 §4.2). */
export interface PublishedTrip {
  /** null for a one-off trip; a series id comes with the weekly repeat (B29). */
  seriesId: string | null;
  tripIds: string[];
  /** ISO 8601. */
  firstDepartureAt: string;
}

/** record_consent's answer: recorded is false when the same grant was already the latest (03 §4.1). */
export interface ConsentRecord {
  purpose: ConsentPurpose;
  action: ConsentAction;
  recorded: boolean;
}

export interface TripPoint {
  lat: number;
  lng: number;
}

/** One stop of the driver's own trip, exact (V-4: the driver sees its own stops). */
export interface TripStop {
  seq: number;
  kind: 'origin' | 'pickup' | 'dropoff' | 'destination';
  label: string;
  point: TripPoint | null;
  /** The planned time at the stop, ISO 8601. */
  etaAt: string | null;
  /** A pickup's promised time (02 §6.3.4). */
  promisedAt: string | null;
  status: 'pending' | 'done';
}

/** get_trip's answer for the trip's driver (05 M26, driver view). */
export interface DriverTrip {
  relation: 'driver';
  id: string;
  status: TripStatus;
  isFull: boolean;
  direction: TripDirectionValue;
  campus: { id: string; code: string; shortName: string };
  /** For a trip from the campus, the time it leaves the campus (05 M26). */
  departureAt: string;
  /** The promise: set for a trip to the campus, null for one from it. */
  latestArrivalAt: string | null;
  plannedArrivalAt: string | null;
  seatsTotal: number;
  seatsLeft: number;
  editSeq: number;
  routeVersion: number;
  routeStatus: 'ready' | 'estimated' | 'stale';
  notes: string | null;
  /** The route as a precision-5 encoded polyline; null before it is known. */
  route: string | null;
  driver: { id: string; firstName: string; lastName: string; verified: boolean };
  stops: TripStop[];
  pendingRequestsCount: number;
}

/** A member as a ride shows them: the full name and the mark only (S0-34, S0-35). */
export interface TripPerson {
  id: string;
  firstName: string;
  lastName: string;
  verified: boolean;
}

/** The booking_status values a passenger's own seat can hold on the page (02 §5.3; never a cancelled one). */
export const PASSENGER_BOOKING_STATUSES = [
  'confirmed',
  'boarded',
  'completed',
  'no_show',
  'driver_no_show',
  'disputed',
] as const;
export type PassengerBookingStatus = (typeof PASSENGER_BOOKING_STATUSES)[number];

/** One stop as the car sees it after acceptance: exact, with its rider on a pickup or drop-off (08 V-4). */
export interface PassengerTripStop extends TripStop {
  /** The rider of a pickup or drop-off (the caller's own included); null at the start and the campus. */
  rider: TripPerson | null;
}

/** get_trip's answer for a member holding a seat on the trip (05 M26, the booked passenger's view). */
export interface PassengerTrip {
  relation: 'passenger';
  id: string;
  status: TripStatus;
  isFull: boolean;
  direction: TripDirectionValue;
  campus: { id: string; code: string; shortName: string };
  departureAt: string;
  /** The promise: set for a trip to the campus, null for one from it. */
  latestArrivalAt: string | null;
  seatsLeft: number;
  editSeq: number;
  routeVersion: number;
  notes: string | null;
  /** The route as a precision-5 encoded polyline; null before it is known. */
  route: string | null;
  /** null when the server hides the driver (a sanction or a deleted account). */
  driver: TripPerson | null;
  stops: PassengerTripStop[];
  /** The other riders, in their stops' order. */
  coRiders: TripPerson[];
  myBooking: {
    id: string;
    status: PassengerBookingStatus;
    pickupLabel: string;
    /** The pickup's planned and promised times (the pickup range, 03 §3.7), ISO 8601. */
    plannedEtaAt: string | null;
    promisedAt: string | null;
    /** A driver's edit not acknowledged yet (M32's Review changes). */
    changed: boolean;
  };
}

const instant = z.iso.datetime({ offset: true });
const count = z.number().int().min(0);

const published = z.object({
  series_id: z.uuid().nullable(),
  trip_ids: z.array(z.uuid()).min(1),
  first_departure_at: instant,
});

const consent = z.object({
  purpose: z.enum(CONSENT_PURPOSES),
  action: z.enum(['grant', 'withdraw']),
  recorded: z.boolean(),
});

const point = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

const stop = z.object({
  seq: count,
  kind: z.enum(['origin', 'pickup', 'dropoff', 'destination']),
  label: z.string(),
  point: point.nullable(),
  eta_at: instant.nullable(),
  promised_at: instant.nullable(),
  status: z.enum(['pending', 'done']),
});

const driverTrip = z
  .object({
    relation: z.literal('driver'),
    id: z.uuid(),
    status: z.enum(TRIP_STATUSES),
    is_full: z.boolean(),
    direction: z.enum(TRIP_DIRECTIONS),
    campus: z.object({ id: z.uuid(), code: z.string().min(1), short_name: z.string().min(1) }),
    departure_at: instant,
    latest_arrival_at: instant.nullable(),
    planned_arrival_at: instant.nullable(),
    seats_total: z.number().int().min(1).max(4),
    seats_left: count,
    edit_seq: count,
    route_version: count,
    route_status: z.enum(['ready', 'estimated', 'stale']),
    notes: z.string().nullable(),
    route: z.string().min(1).nullable(),
    driver: z.object({
      id: z.uuid(),
      first_name: z.string().min(1),
      last_name: z.string().min(1),
      verified: z.boolean(),
    }),
    stops: z.array(stop),
    pending_requests_count: count,
  })
  // trips_seats_booked_chk and trips_promise_chk: what the table holds, so an answer that breaks it is a fault.
  .refine((t) => t.seats_left <= t.seats_total)
  .refine((t) => (t.direction === 'to_campus') === (t.latest_arrival_at !== null));

const person = z.object({
  id: z.uuid(),
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  verified: z.boolean(),
});

const passengerTrip = z
  .object({
    relation: z.literal('passenger'),
    id: z.uuid(),
    status: z.enum(TRIP_STATUSES),
    is_full: z.boolean(),
    direction: z.enum(TRIP_DIRECTIONS),
    campus: z.object({ id: z.uuid(), code: z.string().min(1), short_name: z.string().min(1) }),
    departure_at: instant,
    latest_arrival_at: instant.nullable(),
    seats_left: count,
    edit_seq: count,
    route_version: count,
    notes: z.string().nullable(),
    route: z.string().min(1).nullable(),
    driver: person.nullable(),
    stops: z.array(stop.extend({ rider: person.nullable() })),
    co_riders: z.array(person),
    my_booking: z.object({
      id: z.uuid(),
      status: z.enum(PASSENGER_BOOKING_STATUSES),
      pickup_label: z.string(),
      planned_eta_at: instant.nullable(),
      promised_at: instant.nullable(),
      changed: z.boolean(),
    }),
  })
  .refine((t) => (t.direction === 'to_campus') === (t.latest_arrival_at !== null));

const toPerson = (p: z.infer<typeof person>): TripPerson => ({
  id: p.id,
  firstName: p.first_name,
  lastName: p.last_name,
  verified: p.verified,
});

export function parsePublishedTrip(answer: unknown): PublishedTrip | null {
  const parsed = published.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  return { seriesId: d.series_id, tripIds: d.trip_ids, firstDepartureAt: d.first_departure_at };
}

/** The answer must be for the purpose and the action that were sent. */
export function parseConsentRecord(
  answer: unknown,
  purpose: ConsentPurpose,
  action: ConsentAction,
): ConsentRecord | null {
  const parsed = consent.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  if (d.purpose !== purpose || d.action !== action) return null;
  return { purpose: d.purpose, action: d.action, recorded: d.recorded };
}

export function parseDriverTrip(answer: unknown): DriverTrip | null {
  const parsed = driverTrip.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    relation: 'driver',
    id: d.id,
    status: d.status,
    isFull: d.is_full,
    direction: d.direction,
    campus: { id: d.campus.id, code: d.campus.code, shortName: d.campus.short_name },
    departureAt: d.departure_at,
    latestArrivalAt: d.latest_arrival_at,
    plannedArrivalAt: d.planned_arrival_at,
    seatsTotal: d.seats_total,
    seatsLeft: d.seats_left,
    editSeq: d.edit_seq,
    routeVersion: d.route_version,
    routeStatus: d.route_status,
    notes: d.notes,
    route: d.route,
    driver: {
      id: d.driver.id,
      firstName: d.driver.first_name,
      lastName: d.driver.last_name,
      verified: d.driver.verified,
    },
    stops: d.stops.map((s) => ({
      seq: s.seq,
      kind: s.kind,
      label: s.label,
      point: s.point === null ? null : { lat: s.point.lat, lng: s.point.lng },
      etaAt: s.eta_at,
      promisedAt: s.promised_at,
      status: s.status,
    })),
    pendingRequestsCount: d.pending_requests_count,
  };
}

export function parsePassengerTrip(answer: unknown): PassengerTrip | null {
  const parsed = passengerTrip.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    relation: 'passenger',
    id: d.id,
    status: d.status,
    isFull: d.is_full,
    direction: d.direction,
    campus: { id: d.campus.id, code: d.campus.code, shortName: d.campus.short_name },
    departureAt: d.departure_at,
    latestArrivalAt: d.latest_arrival_at,
    seatsLeft: d.seats_left,
    editSeq: d.edit_seq,
    routeVersion: d.route_version,
    notes: d.notes,
    route: d.route,
    driver: d.driver === null ? null : toPerson(d.driver),
    stops: d.stops.map((s) => ({
      seq: s.seq,
      kind: s.kind,
      label: s.label,
      point: s.point === null ? null : { lat: s.point.lat, lng: s.point.lng },
      etaAt: s.eta_at,
      promisedAt: s.promised_at,
      status: s.status,
      rider: s.rider === null ? null : toPerson(s.rider),
    })),
    coRiders: d.co_riders.map(toPerson),
    myBooking: {
      id: d.my_booking.id,
      status: d.my_booking.status,
      pickupLabel: d.my_booking.pickup_label,
      plannedEtaAt: d.my_booking.planned_eta_at,
      promisedAt: d.my_booking.promised_at,
      changed: d.my_booking.changed,
    },
  };
}
