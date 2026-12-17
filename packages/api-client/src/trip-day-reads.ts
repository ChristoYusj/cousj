// B38's two trip-day reads (03 §4.7; 05 M37, M40; 04 §4.4.2; 09 §2.6): getNavigationStops (the driver's stops left,
// with coordinates for the « Naviguer » deep link) and getTripWrapUp (M40's seats). Each is one call under the
// caller's abort signal, parsed with @cousj/schemas and settled as the first run's reads are (first-run-reads.ts). An
// answer for another trip than the one asked for is a fault, never taken for this one's. Nothing is logged: the
// stops' coordinates only ever go to the maps app the driver picks.
import {
  parseNavigationStops,
  parseTripWrapUp,
  type NavigationStops,
  type TripWrapUp,
} from '@cousj/schemas';
import type { Database } from './database.types.ts';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

type Functions = Database['public']['Functions'];

/** The part of a client the two reads use; a SupabaseClient typed with the generated Database has it. */
export interface TripDayReadsClient {
  rpc(
    name: 'get_navigation_stops',
    args: Functions['get_navigation_stops']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
  rpc(
    name: 'get_trip_wrap_up',
    args: Functions['get_trip_wrap_up']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** The driver's pending stops, in route order, the trip's end last (`not_found` for anyone but the driver). */
export async function getNavigationStops(
  client: TripDayReadsClient,
  tripId: string,
  signal: AbortSignal,
): Promise<RpcResult<NavigationStops>> {
  const answer = await client
    .rpc('get_navigation_stops', { p_trip_id: tripId })
    .abortSignal(signal);
  const id = tripId.toLowerCase();
  return settle(answer, signal, (data) => {
    const stops = parseNavigationStops(data);
    return stops !== null && stops.tripId.toLowerCase() === id ? stops : null;
  });
}

/** M40's wrap-up: every seat to the driver, only their own seat to a passenger (`invalid_state` before the trip runs). */
export async function getTripWrapUp(
  client: TripDayReadsClient,
  tripId: string,
  signal: AbortSignal,
): Promise<RpcResult<TripWrapUp>> {
  const answer = await client.rpc('get_trip_wrap_up', { p_trip_id: tripId }).abortSignal(signal);
  const id = tripId.toLowerCase();
  return settle(answer, signal, (data) => {
    const wrapUp = parseTripWrapUp(data);
    return wrapUp !== null && wrapUp.tripId.toLowerCase() === id ? wrapUp : null;
  });
}
