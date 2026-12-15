// B28's answers (03 §4.2, §4.1; 02 §7.1; 05 M20, M21, M26, M38): what publish_trip, get_trip (the driver's
// own page) and record_consent return. Built by 20261128170000_b28_review_fixes.sql,
// 20261128220000_b31_request_reads.sql and 20261128090000_b24a_first_run.sql. The parsed values keep only the
// keys the screens use: an unknown key is dropped, so a role, a badge or a home pin never reaches the app,
// even if the server one day sends it. get_trip's requester page (B31) is not read here: its answer is null,
// so it is never taken for the driver's. A malformed answer is null.
import { z } from 'zod';

/** One USJ campus and one direction per trip (03 DL-18). */
export const TRIP_DIRECTIONS = ['to_campus', 'from_campus'] as const;
export type TripDirectionValue = (typeof TRIP_DIRECTIONS)[number];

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
  /** ISO 8601; null only for a series that made no date yet (a holiday, a clash: B29). */
  firstDepartureAt: string | null;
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

const instant = z.iso.datetime({ offset: true });
const count = z.number().int().min(0);

// A one-off publish made exactly one trip; a series (B29) made the dates inside the horizon now, maybe none, and
// names a first departure exactly when it made one.
const published = z
  .object({
    series_id: z.uuid().nullable(),
    trip_ids: z.array(z.uuid()),
    first_departure_at: instant.nullable(),
  })
  .refine((p) =>
    p.series_id === null
      ? p.trip_ids.length === 1 && p.first_departure_at !== null
      : (p.trip_ids.length === 0) === (p.first_departure_at === null),
  );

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
