// The traffic-provider adapter of design 04 §3.6.2 (B15 part 3b). Only `none` is built: it gives no result,
// so trip-quote and eta-live use the free model of 04 §3.4 silently (04 §3.6.1: `traffic.provider` stays
// `none` until spike S-TRF-1 passes). A provider that is not built yet reads as `none`, never as an error.
// A real adapter calls out through @cousj/net's safeFetch (08 §15.5) and sends only rounded coordinates.

/** No periodic `live` purpose (04 §3.6.2, the critic pass). */
export type TrafficPurpose = 'publish' | 'insertion' | 't_minus_15';

export interface TrafficRequest {
  purpose: TrafficPurpose;
  /** For the budget log only; never sent to the provider. */
  tripId: string;
  /** [lng, lat], already rounded to 3 dp (PV-4), in stop order; never a live position. */
  coords: [number, number][];
  /** 'YYYY-MM-DDThh:mm', local to the origin, for future departures. */
  departAt: 'now' | string;
}

export interface TrafficResult {
  provider: 'mapbox';
  totalDurationS: number;
  legDurationsS: number[];
  fetchedAt: string;
}

export interface TrafficProvider {
  readonly id: 'none' | 'mapbox' | 'tomtom';
  /** Null: off, over budget, timed out or failed; the free model is used. */
  durations(request: TrafficRequest, signal: AbortSignal): Promise<TrafficResult | null>;
}

/** `traffic.provider = none` (the default): no call, no result. */
export const noneProvider: TrafficProvider = Object.freeze({
  id: 'none',
  durations: (): Promise<TrafficResult | null> => Promise.resolve(null),
});

/** The adapter for the `traffic.provider` setting: `none` for every value until another is built (X2). */
export function trafficProvider(_setting: unknown): TrafficProvider {
  return noneProvider;
}
