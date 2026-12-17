// The pin picker's two lists (B27; 02 §6.2.2, §7.1; 05 M17), as 20261215220000_b27_places_pins.sql and
// 20261217019000_b32_recent_pins.sql build them: list_places(campus), the curated Common spots, and
// get_my_recent_pins(), the caller's own last points. Parsed before use; a malformed answer, or a list with one
// malformed row, is null as a whole. A row keeps only what M17 shows or hands back and drops unknown keys (the
// place's locality and district too). The server's order is kept: by name, and newest first.
import { z } from 'zod';

/** The kinds a member can pick: `campus_gate` is a campus's own point, which list_places never sends. */
export type PlaceKind = 'landmark' | 'highway_exit' | 'meeting_point';

/** One Common spot: a public place, never another member's point. */
export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  point: { lat: number; lng: number };
}

/** One Recent point: one of the caller's own, with the label it carried and when it was last used. */
export interface RecentPin {
  label: string;
  point: { lat: number; lng: number };
  /** ISO 8601 with its offset. */
  lastUsedAt: string;
}

/** 05 M17: the Recent list holds at most three points. */
export const RECENT_PINS_MAX = 3;

// The columns' own limit (02: `is_clean_text(…, 120)`: `places.name`, `trips.home_label`, the pin labels).
const text = z.string().min(1).max(120);
const point = z.strictObject({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const placeRow = z.object({
  id: z.uuid(),
  name: text,
  kind: z.enum(['landmark', 'highway_exit', 'meeting_point']),
  point,
});

const places = z
  .array(placeRow)
  .refine((all) => new Set(all.map((p) => p.id.toLowerCase())).size === all.length);

const recentRow = z.object({
  label: text,
  point,
  last_used_at: z.iso.datetime({ offset: true }),
});

const recentPins = z.array(recentRow).max(RECENT_PINS_MAX);

/** The Common spots of one campus, by name; none is []. */
export function parsePlaces(answer: unknown): readonly Place[] | null {
  const parsed = places.safeParse(answer);
  if (!parsed.success) return null;
  return parsed.data.map(({ id, name, kind, point: p }) => ({
    id,
    name,
    kind,
    point: { lat: p.lat, lng: p.lng },
  }));
}

/** Up to three of the caller's own points, newest first; none is []. */
export function parseRecentPins(answer: unknown): readonly RecentPin[] | null {
  const parsed = recentPins.safeParse(answer);
  if (!parsed.success) return null;
  return parsed.data.map(({ label, point: p, last_used_at }) => ({
    label,
    point: { lat: p.lat, lng: p.lng },
    lastUsedAt: last_used_at,
  }));
}
