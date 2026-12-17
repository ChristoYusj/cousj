// trip-quote's answer in mode `pin` (B15 pin mode; 03 §4.3, 04 §3.3.1, §3.3.6; 05 M17): the pin picker's check of
// one point for the campus already picked. Parsed before use; a malformed answer is null. Unknown keys are dropped.
// It keeps only what M17 shows or hands back: the road point and how far it moved, the area's label, the drive
// between the point and the campus, and up to three nearby curated places (a public place's own point, so a tap
// can move the map there). The answer must hold together as pin.ts builds it: a road point with its distance, or
// neither and then an estimate whose places have no drive time (OSRM did not answer).
import { z } from 'zod';

/** A nearby curated place (04 §3.3.6): never another member's point. */
export interface PinQuotePlace {
  placeId: string;
  name: string;
  point: { lat: number; lng: number };
  /** The straight-line distance from the pin, rounded to 50 m. */
  distanceM: number;
  /** The drive between the place and the campus, in the trip's direction; null when it was left out. */
  driveS: number | null;
}

/** The pin check, in the app's camelCase. */
export interface PinQuote {
  /** Where the road network puts the point (5 decimals); null when the router did not answer. */
  snapped: { lat: number; lng: number } | null;
  /** How far the point moved to that road, in metres; null with no road point. */
  snapM: number | null;
  /** The nearest locality or district, else "Lebanon". */
  label: string;
  /** The drive between the point and the campus, in the trip's direction. */
  driveS: number;
  driveM: number;
  /** True when the drive is the straight-line estimate (04 §3.7). */
  estimated: boolean;
  places: PinQuotePlace[];
}

const count = z.number().int().nonnegative();
// The places table's own limit (02: `is_clean_text(name, 120)`, the same for a locality).
const text = z.string().min(1).max(120);
const point = z.strictObject({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const place = z.object({
  place_id: z.uuid(),
  name: text,
  point,
  distance_m: count,
  drive_to_campus_s: count.nullable(),
});

const schema = z
  .object({
    snapped: point.nullable(),
    snap_m: count.nullable(),
    place_label: text,
    drive_to_campus_s: count,
    drive_to_campus_m: count,
    estimated: z.boolean(),
    places: z.array(place).max(3),
  })
  .refine((d) => (d.snapped === null) === (d.snap_m === null))
  .refine(
    (d) =>
      d.snapped !== null || (d.estimated && d.places.every((pl) => pl.drive_to_campus_s === null)),
  );

export function parsePinQuote(answer: unknown): PinQuote | null {
  const parsed = schema.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    snapped: d.snapped === null ? null : { lat: d.snapped.lat, lng: d.snapped.lng },
    snapM: d.snap_m,
    label: d.place_label,
    driveS: d.drive_to_campus_s,
    driveM: d.drive_to_campus_m,
    estimated: d.estimated,
    places: d.places.map((pl) => ({
      placeId: pl.place_id,
      name: pl.name,
      point: { lat: pl.point.lat, lng: pl.point.lng },
      distanceM: pl.distance_m,
      driveS: pl.drive_to_campus_s,
    })),
  };
}
