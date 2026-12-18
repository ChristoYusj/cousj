// What M29's map draws (05 M29 Reads as amended by S0-108; 08 V-4): for the driver answering a request, their
// current route with its start and the campus (solid), the route through the new stop (dashed), and the
// requester's exact point (the driver sees it, V-4). The trip's numbered stops are left out: the new stop has no
// number, so a number beside it would mislead. Only the driver's own trip gives a map; a passenger's view of
// the same trip never reaches this screen. A route that does not decode is left out, never drawn wrong. Pure.
import type { DriverTrip, PassengerTrip, RequesterTrip } from '@cousj/api-client';
import { decodePolyline } from '../../lib/polyline';
import type { LatLng, TripMapData } from '../../map';
import { driverTripMap } from '../../map/trip-map';

export interface RequestMapData {
  /** The current route, the start and the campus. */
  base: TripMapData;
  /** The route through the new stop; absent until the quote is in or when it does not decode. */
  preview?: LatLng[];
  /** The requester's exact point, when the request carries one. */
  pin?: LatLng;
}

export function requestMapData(
  trip: DriverTrip | PassengerTrip | RequesterTrip | null,
  quoteRoute: string | undefined,
  pin: LatLng | null,
): RequestMapData | null {
  if (trip === null || trip.relation !== 'driver') return null;
  const base = driverTripMap(trip);
  if (base === null) return null;
  const preview = quoteRoute === undefined ? null : decodePolyline(quoteRoute);
  return {
    base: { ...base, stops: [] },
    ...(preview === null || preview.length < 2 ? {} : { preview }),
    ...(pin === null ? {} : { pin }),
  };
}
