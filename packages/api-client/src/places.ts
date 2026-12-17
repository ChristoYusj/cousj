// B27's two pin picker reads (02 §6.2.2, §7.1; 05 M17; 09 §2.6): listPlaces, the Common spots of one campus, and
// getMyRecentPins, the member's last points. Each answer is parsed with @cousj/schemas and settled as the first
// run's reads are (first-run-reads.ts): a server error comes back parsed, a malformed answer is the `unknown`
// error and keeps nothing the server sent. The caller owns the time limit and passes its abort signal. The
// server sends a member's own points to that member only (the caller is its auth.uid()); a point is never logged.
import { parsePlaces, parseRecentPins, type Place, type RecentPin } from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** The part of a client listPlaces uses; a SupabaseClient typed with the generated Database has it. */
export interface PlacesClient {
  rpc(
    name: 'list_places',
    args: { p_campus_id: string },
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client getMyRecentPins uses. */
export interface RecentPinsClient {
  rpc(name: 'get_my_recent_pins'): { abortSignal(signal: AbortSignal): Pending };
}

/** The active places around one active campus, by name (no campus gate); an unknown campus is not_found. */
export async function listPlaces(
  client: PlacesClient,
  campusId: string,
  signal: AbortSignal,
): Promise<RpcResult<readonly Place[]>> {
  return settle(
    await client.rpc('list_places', { p_campus_id: campusId }).abortSignal(signal),
    signal,
    parsePlaces,
  );
}

/** Up to three of the caller's own points, newest first; none is []. */
export async function getMyRecentPins(
  client: RecentPinsClient,
  signal: AbortSignal,
): Promise<RpcResult<readonly RecentPin[]>> {
  return settle(
    await client.rpc('get_my_recent_pins').abortSignal(signal),
    signal,
    parseRecentPins,
  );
}
