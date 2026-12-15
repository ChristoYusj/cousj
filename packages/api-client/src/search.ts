// B30's two search reads (02 §7.1; 03 §4.4; 05 M22, M23; 09 §2.6): searchTrips, the ranked trips to or from one
// campus, and getMyRecentCampuses, the "Where to?" list's first rows. Each answer is parsed with @cousj/schemas
// and settled as the first run's reads are (first-run-reads.ts). searchTrips reads the search_trips RPC, whose
// rows carry the cheap estimates (04 §2.5's `estimates_only` mode): the Edge Function search-trips, which refines
// them, does not exist yet, and its wrapper takes this one's place when it does (decisions log, Wed 9 Dec 2026).
// The server ranks the rows; the client never re-sorts them (05 M23), and refuses a row of another campus or
// direction than the one asked for (T-CAMP-1), never showing it in its place.
import {
  parseRecentCampuses,
  parseSearchTrips,
  type LatLng,
  type RecentCampus,
  type SearchTrip,
  type TripDirection,
} from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** One search, as M22 asks it (03 §4.4): the time is the arrive-by to a campus, the departure from it. */
export interface SearchTripsQuery {
  direction: TripDirection;
  campusId: string;
  /** The member's pin; the server rounds it to 5 decimals. */
  pin: LatLng;
  /** The Beirut day, `YYYY-MM-DD`. */
  localDate: string;
  /** The Beirut time, `HH:MM`. */
  localTime: string;
}

/** The part of a client searchTrips uses; a SupabaseClient typed with the generated Database has it. */
export interface SearchTripsClient {
  rpc(
    name: 'search_trips',
    args: {
      p_direction: string;
      p_campus_id: string;
      p_pin_lat: number;
      p_pin_lng: number;
      p_local_date: string;
      p_local_time: string;
    },
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client getMyRecentCampuses uses. */
export interface RecentCampusesClient {
  rpc(name: 'get_my_recent_campuses'): { abortSignal(signal: AbortSignal): Pending };
}

/** At most 20 trips (08 V-1), ranked by the server; none is []. */
export async function searchTrips(
  client: SearchTripsClient,
  query: SearchTripsQuery,
  signal: AbortSignal,
): Promise<RpcResult<readonly SearchTrip[]>> {
  const answer = await client
    .rpc('search_trips', {
      p_direction: query.direction,
      p_campus_id: query.campusId,
      p_pin_lat: query.pin.lat,
      p_pin_lng: query.pin.lng,
      p_local_date: query.localDate,
      p_local_time: query.localTime,
    })
    .abortSignal(signal);
  const campusId = query.campusId.toLowerCase();
  return settle(answer, signal, (data) => {
    const trips = parseSearchTrips(data);
    return trips?.every(
      (t) => t.campusId.toLowerCase() === campusId && t.direction === query.direction,
    )
      ? trips
      : null;
  });
}

/** Up to three campuses the caller chose, newest first; none is []. */
export async function getMyRecentCampuses(
  client: RecentCampusesClient,
  signal: AbortSignal,
): Promise<RpcResult<readonly RecentCampus[]>> {
  return settle(
    await client.rpc('get_my_recent_campuses').abortSignal(signal),
    signal,
    parseRecentCampuses,
  );
}
