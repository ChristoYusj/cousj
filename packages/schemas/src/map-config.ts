// The map's part of get_public_config() (07 §6.5; 04 §4.1; 01 §6.1 C4 and §9.3; B14b part C), parsed apart
// from the boot's PublicConfig so that a bad map row draws no map but never stops the app from starting.
// `map.tiles_source` is `self` (our own tiles, the default in every deployed environment, 01 AR-6) or
// `openfreemap` (the public fallback, chosen by an admin, no app update). With `self`, `map.tiles_url`,
// `map.glyphs_url` and `map.sprite_url` must be set: B03b's empty defaults are null, so an unset host never
// falls back to a third-party one on its own. The URLs are checked again where the style is filled
// (apps/mobile/src/map/map-style.ts); here only their type and length.
import { z } from 'zod';

/** Where the map's tiles, glyphs and sprite come from. */
export type MapConfig =
  | { source: 'self'; tilesUrl: string; glyphsUrl: string; spriteUrl: string }
  | { source: 'openfreemap' };

const url = z.string().min(1).max(2048);

const self = z.object({
  'map.tiles_source': z.literal('self'),
  'map.tiles_url': url,
  'map.glyphs_url': url,
  'map.sprite_url': url,
});

const openfreemap = z.object({ 'map.tiles_source': z.literal('openfreemap') });

export function parseMapConfig(rows: unknown): MapConfig | null {
  const fallback = openfreemap.safeParse(rows);
  if (fallback.success) return { source: 'openfreemap' };
  const parsed = self.safeParse(rows);
  if (!parsed.success) return null;
  return {
    source: 'self',
    tilesUrl: parsed.data['map.tiles_url'],
    glyphsUrl: parsed.data['map.glyphs_url'],
    spriteUrl: parsed.data['map.sprite_url'],
  };
}
