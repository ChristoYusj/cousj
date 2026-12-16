// Map style D, "Liberty calmed" (design 07 §6.3; S0-21, S0-45): map-lab's variant D transform
// (design/tools/map-lab/styles/variants.mjs, `VARIANTS.D`) ported to TypeScript, with every colour read from the
// design tokens' map colours (packages/design-tokens/dist/map-colors.json, tokens v1.6), so the style and the
// contrast test use one set of numbers. Two differences from map-lab, both on purpose (decisions log, B14a):
// - no hiding of `natural_earth`, `building-3d` and `road_area_pattern`: build.ts removes them whole (07 §6.2);
// - no "not our campus" POI term: map-lab builds it from docs/design/campuses.json, and the bundled style names no
//   campus (CLAUDE.md: campuses come from the `campuses` table), so the app adds it at run time (B14b).
// Each layer this names must exist upstream, those of §6.3's pattern rows included (NAMED): the build stops on the
// first missing one (07 §6.6). The road rules go by id pattern, as §6.3 writes them;
// together they need at least one transportation line.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from '../checks/lib/repo.ts';

export interface Layer {
  id: string;
  type: string;
  source?: string;
  'source-layer'?: string;
  filter?: unknown;
  layout?: Record<string, unknown>;
  paint?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface Style {
  version: number;
  name?: string;
  metadata?: Record<string, unknown>;
  sources: Record<string, Record<string, unknown>>;
  sprite?: string;
  glyphs?: string;
  layers: Layer[];
  [key: string]: unknown;
}

export interface MapColours {
  overlay: Record<string, string>;
  base: Record<
    | 'background'
    | 'water'
    | 'park'
    | 'wood'
    | 'grass'
    | 'residential'
    | 'pitch'
    | 'cemetery'
    | 'hospital'
    | 'school'
    | 'sand'
    | 'building'
    | 'road'
    | 'roadMajor'
    | 'roadCasing'
    | 'roadCasingMid'
    | 'roadCasingMajor'
    | 'rail'
    | 'streetLabel'
    | 'waterLabel'
    | 'poiLabel'
    | 'poiTransitLabel'
    | 'labelHalo',
    string
  >;
}

/** The map colours the token build writes (07 §3.2.4). */
export function readMapColours(): MapColours {
  const path = join(repoRoot, 'packages/design-tokens/dist/map-colors.json');
  return JSON.parse(readFileSync(path, 'utf8')) as MapColours;
}

/** Every name in English (07 §6.1): the base style prints "Latin\nArabic". */
export const EN_LABEL = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
/** A POI with a Latin-script name; OpenMapTiles sets name:latin only when one exists (07 §6.1). */
export const HAS_LATIN = ['any', ['has', 'name:en'], ['has', 'name:latin']];
/** The layers 07 §6.3 names inside its pattern rows (`highway-name-*`, `poi_*`, `water_name_*`). */
const NAMED = [
  'highway-name-path',
  'highway-name-minor',
  'highway-name-major',
  'poi_r20',
  'poi_r7',
  'poi_r1',
  'poi_transit',
  'water_name_point_label',
  'water_name_line_label',
  'waterway_line_label',
];
/** Parks without an outline (07 §6.3): no colour, so not a token. */
const NO_OUTLINE = 'rgba(0,0,0,0)';

function byId(style: Style, id: string): Layer {
  const layer = style.layers.find((l) => l.id === id);
  if (layer === undefined) throw new Error(`no layer ${id} in the upstream style`);
  return layer;
}

function paint(style: Style, ids: string | string[], prop: string, value: unknown): void {
  for (const id of ([] as string[]).concat(ids)) {
    const layer = byId(style, id);
    layer.paint = { ...layer.paint, [prop]: value };
  }
}

/** The layers a rule matches; a rule that matches none means upstream changed under it. */
function matching(
  style: Style,
  pattern: RegExp,
  pred: (l: Layer) => boolean = () => true,
): Layer[] {
  const found = style.layers.filter((l) => pattern.test(l.id) && pred(l));
  if (found.length === 0)
    throw new Error(`no layer matches ${String(pattern)} in the upstream style`);
  return found;
}

function quietText(
  style: Style,
  pattern: RegExp,
  colour: string,
  halo: string,
  width: number,
): void {
  for (const l of matching(style, pattern, (x) => x.type === 'symbol'))
    l.paint = {
      ...l.paint,
      'text-color': colour,
      'text-halo-color': halo,
      'text-halo-width': width,
    };
}

const isNameLabel = (l: Layer): boolean =>
  l.type === 'symbol' && JSON.stringify(l.layout?.['text-field'] ?? '').includes('name:latin');

/** Applies variant D in place and returns the style. */
export function applyVariantD(style: Style, colours: MapColours): Style {
  const c = colours.base;
  for (const id of NAMED) byId(style, id);
  for (const l of style.layers.filter(isNameLabel))
    l.layout = { ...l.layout, 'text-field': EN_LABEL };

  paint(style, 'background', 'background-color', c.background);
  paint(style, 'park', 'fill-color', c.park);
  paint(style, 'park_outline', 'line-color', NO_OUTLINE);
  paint(style, 'landcover_wood', 'fill-color', c.wood);
  paint(style, 'landcover_grass', 'fill-color', c.grass);
  paint(style, 'landuse_residential', 'fill-color', c.residential);
  paint(style, ['landuse_pitch', 'landuse_track'], 'fill-color', c.pitch);
  paint(style, 'landuse_cemetery', 'fill-color', c.cemetery);
  paint(style, 'landuse_hospital', 'fill-color', c.hospital);
  paint(style, 'landuse_school', 'fill-color', c.school);
  paint(style, 'landcover_sand', 'fill-color', c.sand);
  paint(style, 'water', 'fill-color', c.water);
  paint(style, ['waterway_river', 'waterway_other', 'waterway_tunnel'], 'line-color', c.water);
  paint(style, 'building', 'fill-color', c.building);

  // roads: rail grey; casings by class; fills white with pale warm arterials (paths keep Liberty's colours)
  const roads = matching(
    style,
    /./,
    (l) => l.type === 'line' && l['source-layer'] === 'transportation',
  );
  for (const l of roads) {
    const major = /motorway|trunk|primary|link/.test(l.id);
    const mid = /secondary|tertiary/.test(l.id);
    let colour: string | undefined;
    if (/rail/.test(l.id)) colour = c.rail;
    else if (/casing/.test(l.id))
      colour = major ? c.roadCasingMajor : mid ? c.roadCasingMid : c.roadCasing;
    else if (!/path|pedestrian/.test(l.id)) colour = major ? c.roadMajor : c.road;
    if (colour !== undefined) l.paint = { ...l.paint, 'line-color': colour };
  }

  // labels: readable street names; faded POIs with readable names (>= 4.5:1 on every fill, S0-45)
  quietText(style, /highway-name/, c.streetLabel, c.labelHalo, 1.6);
  for (const l of matching(style, /^poi_/)) {
    l.paint = {
      ...l.paint,
      'icon-opacity': 0.55,
      'text-color': c.poiLabel,
      'text-halo-color': c.labelHalo,
      'text-halo-width': 1.2,
    };
    if (l.layout !== undefined) l.layout = { ...l.layout, 'text-size': 11 };
    // English UI: drop a POI that carries only a non-Latin name (an icon with an unreadable label is noise)
    l.filter = l.filter === undefined ? HAS_LATIN : ['all', l.filter, HAS_LATIN];
  }
  paint(style, 'poi_transit', 'text-color', c.poiTransitLabel);
  const top20 = byId(style, 'poi_r20');
  top20.layout = { ...top20.layout, visibility: 'none' };
  quietText(style, /water_name|waterway_line_label/, c.waterLabel, c.labelHalo, 1.4);
  return style;
}
