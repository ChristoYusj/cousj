// Builds the app's map style `cousj-light` (design 07 §6.2): the pinned OpenFreeMap Liberty, map style D's overrides
// (overrides.ts), then the hill shade, 3D buildings and area hatching removed with their raster source, and the
// tile, glyph and sprite hosts replaced by placeholders, so the bundled style asks for no host of its own: the app
// puts the configured `map.tiles_url`, `map.glyphs_url` and `map.sprite_url` in their place at run time (07 §6.5).
// A placeholder is not a URL MapLibre can fetch, so a style the app forgot to configure loads no tile from anyone.
// The committed style is only ever this output: the tools tests rebuild it and compare (checkMapStyle).
// Usage: node tools/map-style/build.ts           (writes apps/mobile/assets/map/cousj-light.json)
//        node tools/map-style/build.ts --check   (fails if the committed style is missing or differs)
// Refreshing upstream: replace liberty.upstream.json (and map-lab's cached copy), rebuild, re-render map-lab (07 §6.2).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { repoRoot } from '../checks/lib/repo.ts';
import { applyVariantD, readMapColours } from './overrides.ts';
import type { Style } from './overrides.ts';

export const UPSTREAM = 'tools/map-style/liberty.upstream.json';
export const OUTPUT = 'apps/mobile/assets/map/cousj-light.json';
export const REMOVED_LAYERS = ['natural_earth', 'building-3d', 'road_area_pattern'];
export const REMOVED_SOURCES = ['ne2_shaded'];
/** What the app replaces from config (07 §6.5); the glyph template keeps MapLibre's two tokens. */
export const PLACEHOLDERS = {
  tiles: 'cousj-config://map.tiles_url',
  glyphs: 'cousj-config://map.glyphs_url/{fontstack}/{range}.pbf',
  sprite: 'cousj-config://map.sprite_url',
} as const;

export function readUpstream(): Style {
  return JSON.parse(readFileSync(join(repoRoot, UPSTREAM), 'utf8')) as Style;
}

/** The `cousj-light` style built from an upstream Liberty, which it leaves unchanged. */
export function build(upstream: Style): Style {
  const style = applyVariantD(structuredClone(upstream), readMapColours());
  for (const id of REMOVED_LAYERS)
    if (!style.layers.some((l) => l.id === id))
      throw new Error(`no layer ${id} to remove in the upstream style`);
  const layers = style.layers.filter((l) => !REMOVED_LAYERS.includes(l.id));
  const sources = Object.fromEntries(
    Object.entries(style.sources).filter(([id]) => !REMOVED_SOURCES.includes(id)),
  );
  return {
    version: style.version,
    name: 'cousj-light',
    // the provenance without the upstream URL: the bundled style names no host
    metadata: {
      'cousj:built-from': UPSTREAM,
      'cousj:pinned': style.metadata?.['cousj:pinned'],
      'cousj:built-by': 'tools/map-style/build.ts (07 §6.2)',
    },
    sources: { ...sources, openmaptiles: { type: 'vector', url: PLACEHOLDERS.tiles } },
    sprite: PLACEHOLDERS.sprite,
    glyphs: PLACEHOLDERS.glyphs,
    layers,
  };
}

/** The style as the repository's formatter writes it, so `pnpm format:check` and the build agree. */
export async function render(style: Style): Promise<string> {
  const path = join(repoRoot, OUTPUT);
  const options = await resolveConfig(path);
  return format(JSON.stringify(style), { ...options, filepath: path });
}

/** What is wrong with the committed style; `read` stands in for the file in the tests. */
export async function checkMapStyle(
  read: () => string = () => readFileSync(join(repoRoot, OUTPUT), 'utf8'),
): Promise<string[]> {
  let committed: string;
  try {
    committed = read();
  } catch {
    return [`${OUTPUT} is missing: run node tools/map-style/build.ts`];
  }
  const expected = await render(build(readUpstream()));
  return committed === expected
    ? []
    : [`${OUTPUT} differs from the build output: run node tools/map-style/build.ts`];
}

/* v8 ignore next -- @preserve */
async function main(): Promise<void> {
  if (process.argv.includes('--check')) {
    const problems = await checkMapStyle();
    for (const problem of problems) console.error(`map-style: ${problem}`);
    process.exitCode = problems.length > 0 ? 1 : 0;
    if (problems.length === 0)
      console.log('map-style: OK (the committed style is the build output)');
    return;
  }
  const path = join(repoRoot, OUTPUT);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, await render(build(readUpstream())));
  console.log(`map-style: wrote ${OUTPUT}`);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) await main();
