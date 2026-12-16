// trip-quote's answer in mode `publish` (04; 03 §3.7): the route quote a publish screen shows and later hands to
// publish_trip. Parsed before use; a malformed answer is null. Unknown keys are dropped.
import { z } from 'zod';

/** The publish quote, in the app's camelCase. */
export interface PublishQuote {
  quoteId: string;
  expiresAt: string;
  distanceM: number;
  durationS: number;
  arrivalAt: string;
  /** The arrival at the campus; null for a from_campus trip. */
  campusEtaAt: string | null;
  estimated: boolean;
  /** The route as an encoded polyline, precision 5. */
  route: string;
}

const instant = z.iso.datetime({ offset: true });

const schema = z.object({
  quote_id: z.uuid(),
  expires_at: instant,
  distance_m: z.number().int().nonnegative(),
  duration_s: z.number().int().nonnegative(),
  arrival_at: instant,
  campus_eta_at: instant.nullable(),
  estimated: z.boolean(),
  route: z.string(),
});

export function parsePublishQuote(answer: unknown): PublishQuote | null {
  const parsed = schema.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    quoteId: d.quote_id,
    expiresAt: d.expires_at,
    distanceM: d.distance_m,
    durationS: d.duration_s,
    arrivalAt: d.arrival_at,
    campusEtaAt: d.campus_eta_at,
    estimated: d.estimated,
    route: d.route,
  };
}
