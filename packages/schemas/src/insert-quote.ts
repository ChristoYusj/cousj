// trip-quote's answer in mode `insert` (B15 part 5b; 03 §3.7, §4.3; 05 M29): the driver's route quote for
// accepting one pending request, which M29 shows and later hands to accept_ride_request. Parsed before use; a
// malformed answer is null. Unknown keys are dropped, and so are the shifts of the other passengers' stops, which
// M29 does not show. The answer must hold together as the function builds it: the stops in order from the origin
// to the destination with exactly one new stop (the only one without an id), its time and the campus arrival
// matching the stops' own, and a broken promise late by at least a second on a trip to the campus.
import { z } from 'zod';

export type InsertStopKind = 'origin' | 'pickup' | 'dropoff' | 'destination';

/** The insert quote, in the app's camelCase. */
export interface InsertQuote {
  quoteId: string;
  expiresAt: string;
  /** The trip's route version the quote was made on: accept refuses it once the trip changed. */
  routeVersion: number;
  /** What the stop adds to the drive, never below zero. */
  detourS: number;
  detourM: number;
  /** The new stop's planned time. */
  newStopEtaAt: string;
  /** The arrival at the campus with the stop; null for a from_campus trip. */
  campusEtaAt: string | null;
  breaksPromise: boolean;
  /** Seconds after the promise (0 within it); null with no promise (from the campus). */
  lateByS: number | null;
  estimated: boolean;
  /** The route through the new stop as an encoded polyline, precision 5. */
  route: string;
  /** Every stop in order; the new one has no id. */
  stops: { seq: number; kind: InsertStopKind; stopId: string | null; etaAt: string }[];
}

const instant = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();

const stop = z.object({
  seq: count,
  kind: z.enum(['origin', 'pickup', 'dropoff', 'destination']),
  stop_id: z.uuid().nullable(),
  eta_at: instant,
});

const schema = z
  .object({
    quote_id: z.uuid(),
    expires_at: instant,
    route_version: count,
    detour_s: count,
    detour_m: count,
    new_stop_eta_at: instant,
    campus_eta_at: instant.nullable(),
    breaks_promise: z.boolean(),
    late_by_s: count.nullable(),
    estimated: z.boolean(),
    route: z.string(),
    // Seats are at most 4, so a quote holds at most six stops.
    stops: z.array(stop).min(3).max(6),
  })
  .refine((d) =>
    d.breaks_promise
      ? d.late_by_s !== null && d.late_by_s > 0 && d.campus_eta_at !== null
      : d.late_by_s === null || d.late_by_s === 0,
  )
  .refine((d) => {
    const last = d.stops.length - 1;
    const added = d.stops.filter((s) => s.stop_id === null).map((s) => s.seq);
    return (
      d.stops.every(
        (s, i) =>
          s.seq === i &&
          (i === 0
            ? s.kind === 'origin'
            : i === last
              ? s.kind === 'destination'
              : s.kind !== 'origin' && s.kind !== 'destination'),
      ) &&
      added.length === 1 &&
      !added.includes(0) &&
      !added.includes(last)
    );
  })
  // The times hold together as the function writes them (security review): a pickup is a trip to the campus,
  // whose arrival is the last stop's time, a drop-off one from it with none; the new stop's time is its own.
  .refine((d) => {
    const same = (x: string, y: string) => Date.parse(x) === Date.parse(y);
    const added = d.stops.find((s) => s.stop_id === null);
    const last = d.stops[d.stops.length - 1];
    if (added === undefined || last === undefined || !same(d.new_stop_eta_at, added.eta_at))
      return false;
    return added.kind === 'pickup'
      ? d.campus_eta_at !== null && same(d.campus_eta_at, last.eta_at)
      : d.campus_eta_at === null;
  });

export function parseInsertQuote(answer: unknown): InsertQuote | null {
  const parsed = schema.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    quoteId: d.quote_id,
    expiresAt: d.expires_at,
    routeVersion: d.route_version,
    detourS: d.detour_s,
    detourM: d.detour_m,
    newStopEtaAt: d.new_stop_eta_at,
    campusEtaAt: d.campus_eta_at,
    breaksPromise: d.breaks_promise,
    lateByS: d.late_by_s,
    estimated: d.estimated,
    route: d.route,
    stops: d.stops.map((s) => ({ seq: s.seq, kind: s.kind, stopId: s.stop_id, etaAt: s.eta_at })),
  };
}
