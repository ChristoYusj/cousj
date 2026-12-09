// The map style D (07 §6.5): bundled with the app and naming no host. Its three placeholders, the tiles, the
// glyphs and the sprite, are filled from the public config (`map.tiles_url`, `map.glyphs_url`,
// `map.sprite_url`), so the tiles can move to the self-hosted set with no app update. Pure: the bundled style
// is copied, never changed.
import type { StyleSpecification } from '@maplibre/maplibre-react-native';

/** The public config's map URLs (07 §6.5; 01 §9.3). */
export type MapUrls = { tilesUrl: string; glyphsUrl: string; spriteUrl: string };

const PLACEHOLDER = {
  tiles: 'cousj-config://map.tiles_url',
  glyphs: 'cousj-config://map.glyphs_url',
  sprite: 'cousj-config://map.sprite_url',
} as const;

// A URL from the config is used as a map source only when it is http(s): never a file, a script or one of our
// own placeholders. HTTP itself is refused by the OS outside the development build (01 §5.2.4).
function checked(url: string): string {
  if (!/^https?:\/\/[^/\s]+/i.test(url)) throw new Error('map_config');
  return url.replace(/\/+$/, '');
}

export function resolveMapStyle(style: unknown, urls: MapUrls): StyleSpecification {
  const tiles = checked(urls.tilesUrl);
  const glyphs = checked(urls.glyphsUrl);
  const sprite = checked(urls.spriteUrl);
  const text = JSON.stringify(style)
    .replaceAll(PLACEHOLDER.tiles, tiles)
    .replaceAll(PLACEHOLDER.glyphs, glyphs)
    .replaceAll(PLACEHOLDER.sprite, sprite);
  if (text.includes('cousj-config://')) throw new Error('map_config');
  return JSON.parse(text) as StyleSpecification;
}
