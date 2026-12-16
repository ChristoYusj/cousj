// The map style D (07 §6.5): bundled with the app and naming no host. Its three placeholders, the tiles, the
// glyphs and the sprite, are filled from the public config (`map.tiles_url`, `map.glyphs_url`,
// `map.sprite_url`), so the tiles can move to the self-hosted set with no app update. Each URL is set as a
// value on a copy of the style, never spliced into its text (review round 1: a quote could add a key, and a
// `$` pattern was expanded). Pure: the bundled style is never changed.
import type { StyleSpecification } from '@maplibre/maplibre-react-native';

/** The public config's map URLs (07 §6.5; 01 §9.3). */
export type MapUrls = { tilesUrl: string; glyphsUrl: string; spriteUrl: string };

const PLACEHOLDER = {
  tiles: 'cousj-config://map.tiles_url',
  glyphs: 'cousj-config://map.glyphs_url/',
  sprite: 'cousj-config://map.sprite_url',
} as const;

// A URL from the config is used only when it parses as http(s) with a host and holds no quote, backslash,
// dollar, space or control character: never a file, a script or one of our own placeholders. HTTP itself is
// refused by the OS outside the development build (01 §5.2.4).
function checked(url: string): string {
  const control = [...url].some((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f);
  if (control || /["\\$\s]/.test(url)) throw new Error('map_config');
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('map_config');
  }
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.hostname === '') {
    throw new Error('map_config');
  }
  return url.replace(/\/+$/, '');
}

type MutableStyle = {
  sources: Record<string, { url?: unknown }>;
  glyphs?: unknown;
  sprite?: unknown;
};

// The self-hosted tiles are one PMTiles archive (04 §4.1, 01 §9.3): `pmtiles://` then a URL that passes
// `checked`. Only the tiles source may take that form; MapLibre Native reads it with HTTP range requests.
const PMTILES = 'pmtiles://';

function checkedTiles(url: string): string {
  return url.startsWith(PMTILES) ? `${PMTILES}${checked(url.slice(PMTILES.length))}` : checked(url);
}

export function resolveMapStyle(style: unknown, urls: MapUrls): StyleSpecification {
  const tiles = checkedTiles(urls.tilesUrl);
  const glyphs = checked(urls.glyphsUrl);
  const sprite = checked(urls.spriteUrl);
  // The style is plain JSON, so a JSON round trip is a deep copy (Hermes may lack structuredClone)
  const copy = JSON.parse(JSON.stringify(style)) as MutableStyle;
  const source = copy.sources?.openmaptiles;
  if (source?.url !== PLACEHOLDER.tiles || copy.sprite !== PLACEHOLDER.sprite) {
    throw new Error('map_config');
  }
  if (typeof copy.glyphs !== 'string' || !copy.glyphs.startsWith(PLACEHOLDER.glyphs)) {
    throw new Error('map_config');
  }
  source.url = tiles;
  copy.sprite = sprite;
  copy.glyphs = `${glyphs}/${copy.glyphs.slice(PLACEHOLDER.glyphs.length)}`;
  // Nothing else in the style may still name one of our placeholders
  if (JSON.stringify(copy).includes('cousj-config://')) throw new Error('map_config');
  return copy as unknown as StyleSpecification;
}
