// B38's trip-day reads (03 §4.7; 05 M37, M40; 09 §2.6): getNavigationStops (what the Navigate hand-off turns into a
// maps URL) and getTripWrapUp (what the wrap-up sheet shows). Each is one call under the caller's abort signal, parsed
// with @cousj/schemas and settled as the first run's reads are (first-run-reads.ts). An answer for another trip than
// the one asked about is a fault, never taken for this one's. The stops' coordinates go to the maps hand-off only:
// nothing here logs them, and a refused answer keeps none of them.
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

/** The trip's driver's pending stops in route order, then the campus point or the driver's own end. */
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

/** The wrap-up of a trip that runs, has arrived or has ended: the driver reads every seat, a passenger their own. */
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
