// B28's typed calls (03 §4.2, §4.1; 05 M16, M20, M21, M26, M38; 09 §2.6): the active campuses for M16's picker,
// publish_trip for a one-off trip, get_trip for the driver's own trip page and record_consent for M38's
// live-location grant. Each answer goes
// through @cousj/schemas and settles as the first run's calls do (first-run-reads.ts): the server's parsed
// error (03 §1.3), a fault on the way (`timeout`, `network`, `edge_blocked`), or the `unknown` error on a
// malformed answer, which keeps nothing the server sent. The caller owns the time limit and passes its abort
// signal. publishTrip sends only what the driver chose, the quote and the idempotency key: the server computes
// the route, the stops and any price (CLAUDE.md, extra 3), and the car, the cost share, instant booking and
// the repeat come with B57, B71, B90 and B29. The point is personal data: never log the input.
import {
  parseCampuses,
  parseConsentRecord,
  parseDriverTrip,
  parsePublishedTrip,
  type Campus,
  type ConsentPurpose,
  type ConsentRecord,
  type DriverTrip,
  type PublishedTrip,
  type TripDirectionValue,
} from '@cousj/schemas';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types.ts';
import { settle, type RpcResult } from './first-run-reads.ts';

type Pending = PromiseLike<Parameters<typeof settle>[0]>;
type Functions = Database['public']['Functions'];

/** The part of a client publishTrip uses; a SupabaseClient typed with the generated Database has it. */
export interface PublishTripClient {
  rpc(
    name: 'publish_trip',
    args: Functions['publish_trip']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client getTrip uses; a SupabaseClient typed with the generated Database has it. */
export interface TripClient {
  rpc(
    name: 'get_trip',
    args: Functions['get_trip']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client recordConsent uses; a SupabaseClient typed with the generated Database has it. */
export interface ConsentClient {
  rpc(
    name: 'record_consent',
    args: Functions['record_consent']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** What M16 to M20 collected (05 M20 Writes), for one one-off trip. The caller passes valid instants. */
export interface PublishTripInput {
  direction: TripDirectionValue;
  campusId: string;
  /** The driver's point from M17, in WGS84 degrees, and its label. */
  pin: { lat: number; lng: number; label: string };
  departureAt: Date;
  /** The promise of a trip to the campus; null for a trip from it. */
  latestArrivalAt: Date | null;
  seats: number;
  /** The `trip-quote` `publish` quote for this point, campus and direction. */
  routeQuoteId: string;
  /** One key per Publish: a repeated tap or a retry returns the same trip (05 M20 Accept). */
  clientRequestId: string;
}

/**
 * What M16 to M20 collected for a weekly trip (05 M16 "Every week", S0-101; B29): the one weekday the chosen day
 * is, repeated from that day, at the times the driver typed (Beirut, "HH:MM"); no one-off instant (03 §4.2).
 */
export interface PublishWeeklyTripInput extends Omit<
  PublishTripInput,
  'departureAt' | 'latestArrivalAt'
> {
  repeat: {
    /** 1 = Monday … 7 = Sunday. */
    weekday: number;
    /** The first day, "YYYY-MM-DD" (Beirut). */
    startsOn: string;
    leaveAt: string;
    /** The promise of a trip to the campus; null for a trip from it. */
    arriveBy: string | null;
  };
}

/** The most dates a new series makes at once: today and the same weekday 7 days on (03 §3.2's horizon). */
const SERIES_FIRST_DATES_MAX = 2;

/** Publishes a weekly trip; the answer names its series and the dates made now, maybe none yet. */
export async function publishWeeklyTrip(
  client: PublishTripClient,
  input: PublishWeeklyTripInput,
  signal: AbortSignal,
): Promise<RpcResult<PublishedTrip>> {
  const { repeat } = input;
  const args: Functions['publish_trip']['Args'] = {
    p_direction: input.direction,
    p_campus_id: input.campusId,
    p_pin_lat: input.pin.lat,
    p_pin_lng: input.pin.lng,
    p_pin_label: input.pin.label,
    p_repeat: {
      weekdays: [repeat.weekday],
      local_departure_time: repeat.leaveAt,
      ...(repeat.arriveBy === null ? {} : { local_latest_arrival_time: repeat.arriveBy }),
      starts_on: repeat.startsOn,
    },
    p_seats: input.seats,
    p_route_quote_id: input.routeQuoteId,
    p_client_request_id: input.clientRequestId,
  };
  const answer = await client.rpc('publish_trip', args).abortSignal(signal);
  return settle(answer, signal, (data) => {
    const trip = parsePublishedTrip(data);
    return trip !== null && trip.seriesId !== null && trip.tripIds.length <= SERIES_FIRST_DATES_MAX
      ? trip
      : null;
  });
}

/** Publishes one one-off trip; the answer names that one trip, and no series. */
export async function publishTrip(
  client: PublishTripClient,
  input: PublishTripInput,
  signal: AbortSignal,
): Promise<RpcResult<PublishedTrip>> {
  const args: Functions['publish_trip']['Args'] = {
    p_direction: input.direction,
    p_campus_id: input.campusId,
    p_pin_lat: input.pin.lat,
    p_pin_lng: input.pin.lng,
    p_pin_label: input.pin.label,
    p_departure_at: input.departureAt.toISOString(),
    ...(input.latestArrivalAt === null
      ? {}
      : { p_latest_arrival_at: input.latestArrivalAt.toISOString() }),
    p_seats: input.seats,
    p_route_quote_id: input.routeQuoteId,
    p_client_request_id: input.clientRequestId,
  };
  const answer = await client.rpc('publish_trip', args).abortSignal(signal);
  // A one-off publish creates exactly one trip and no series, at the departure sent; any other answer is a fault.
  return settle(answer, signal, (data) => {
    const trip = parsePublishedTrip(data);
    // The server echoes the departure sent (03 §4.2), so an answer for another departure is not this publish's.
    return trip !== null &&
      trip.seriesId === null &&
      trip.tripIds.length === 1 &&
      trip.firstDepartureAt !== null &&
      Date.parse(trip.firstDepartureAt) === input.departureAt.getTime()
      ? trip
      : null;
  });
}

/** The driver's own trip page; the page of another trip than the one asked for is a fault. */
export async function getTrip(
  client: TripClient,
  tripId: string,
  signal: AbortSignal,
): Promise<RpcResult<DriverTrip>> {
  const answer = await client.rpc('get_trip', { p_trip_id: tripId }).abortSignal(signal);
  return settle(answer, signal, (data) => {
    const trip = parseDriverTrip(data);
    return trip !== null && trip.id === tripId.toLowerCase() ? trip : null;
  });
}

/** Grants a consent at the text version shown (03 §4.1; a grant already on record is a no-op). */
export async function recordConsent(
  client: ConsentClient,
  purpose: ConsentPurpose,
  textVersion: string,
  signal: AbortSignal,
): Promise<RpcResult<ConsentRecord>> {
  const answer = await client
    .rpc('record_consent', { p_purpose: purpose, p_text_version: textVersion, p_action: 'grant' })
    .abortSignal(signal);
  return settle(answer, signal, (data) => parseConsentRecord(data, purpose, 'grant'));
}

/** The columns the picker reads (05 M22 Reads), never the location or the geofence. */
const CAMPUS_COLUMNS = 'id,code,name,short_name,aliases,address,sort';

/**
 * The active campuses, by `sort` (campuses_select lets every signed-in member read them, 02 §6.14). A table read
 * takes the real client: a narrow interface of the query builder is too deep for TypeScript to match (TS2589).
 */
export async function listCampuses(
  client: SupabaseClient<Database>,
  signal: AbortSignal,
): Promise<RpcResult<Campus[]>> {
  const answer = await client
    .from('campuses')
    .select(CAMPUS_COLUMNS)
    .eq('active', true)
    .order('sort')
    .abortSignal(signal);
  return settle(answer, signal, parseCampuses);
}
