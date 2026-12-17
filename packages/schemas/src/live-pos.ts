// The driver's live `pos` message (B38a; 04 §5.4, 08 L-1; review 17 Dec, L4): the one shape the driver's app may
// put on the private `live:<session>` topic. The server cannot check a Broadcast body (Realtime tests the policy
// once per join, not per message), so the sender parses it here first and a passenger's watcher parses what it
// reads the same way. Strict: an extra key, free text, a coordinate that is not at 4 decimals, an accuracy that is
// not in 10 m steps or a heading that is not in 15° steps is refused, as is a coordinate while `starting` (the
// start-zone mask). The answer is a copy built from the parsed fields, and a refusal holds none of the input.
import { z } from 'zod';

/** What the live ETA rests on (04 §5.6): the model, the observed pace or a traffic hint. */
export type LiveEtaSource = 'model' | 'pace' | 'traffic';

export interface LiveEta {
  /** Every remaining passenger stop in route order (at most 4), each with its ETA in seconds. */
  stops: Array<{ seq: number; s: number }>;
  campus_s?: number;
  src: LiveEtaSource;
}

/** The `pos` payload, v 2 (S0-58). `lat`, `lng`, `acc` and `hdg` are absent while `starting`. */
export interface LivePos {
  v: 2;
  seq: number;
  ts: number;
  status: 'starting' | 'moving' | 'arrived';
  lat?: number;
  lng?: number;
  acc?: number;
  hdg?: number;
  eta: LiveEta;
}

/** The most stops an eta carries (04 §5.4). */
export const LIVE_ETA_MAX_STOPS = 4;

const seconds = z.number().int().min(0).lt(86_400);
const eta = z
  .object({
    stops: z
      .array(z.object({ seq: z.number().int().min(1), s: seconds }).strict())
      .max(LIVE_ETA_MAX_STOPS)
      .refine((stops) => stops.every((stop, i) => i === 0 || stop.seq > (stops[i - 1]?.seq ?? 0))),
    campus_s: seconds.optional(),
    src: z.enum(['model', 'pace', 'traffic']),
  })
  .strict();

/** A degree at 4 decimals: what `Math.round(x * 1e4) / 1e4` leaves unchanged. */
const fourDecimals = (limit: number) =>
  z
    .number()
    .min(-limit)
    .max(limit)
    .refine((x) => Math.round(x * 10_000) / 10_000 === x);

const pos = z
  .object({
    v: z.literal(2),
    seq: z.number().int().min(0),
    ts: z.number().int().min(0),
    status: z.enum(['starting', 'moving', 'arrived']),
    lat: fourDecimals(90).optional(),
    lng: fourDecimals(180).optional(),
    acc: z
      .number()
      .int()
      .min(0)
      .max(100)
      .refine((x) => x % 10 === 0)
      .optional(),
    hdg: z
      .number()
      .int()
      .min(0)
      .max(345)
      .refine((x) => x % 15 === 0)
      .optional(),
    eta,
  })
  .strict()
  .refine((p) =>
    p.status === 'starting'
      ? p.lat === undefined && p.lng === undefined && p.acc === undefined && p.hdg === undefined
      : p.lat !== undefined && p.lng !== undefined,
  );

/** The message as the app may send it, or null when it is anything else. */
export function parseLivePos(value: unknown): LivePos | null {
  const parsed = pos.safeParse(value);
  if (!parsed.success) return null;
  const { lat, lng, acc, hdg, eta: e, ...rest } = parsed.data;
  const out: LivePos = {
    ...rest,
    eta: {
      stops: e.stops.map((stop) => ({ seq: stop.seq, s: stop.s })),
      src: e.src,
    },
  };
  if (e.campus_s !== undefined) out.eta.campus_s = e.campus_s;
  if (lat !== undefined) out.lat = lat;
  if (lng !== undefined) out.lng = lng;
  if (acc !== undefined) out.acc = acc;
  if (hdg !== undefined) out.hdg = hdg;
  return out;
}
