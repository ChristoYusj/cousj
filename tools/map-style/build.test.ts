// B14a part 1: the `cousj-light` map style build (design 07 §6.2, §6.3, §6.6). The style is variant D of map-lab
// (design/tools/map-lab/styles/variants.mjs) applied to the pinned OpenFreeMap Liberty, with the colours read
// from the design tokens, the hill shade, 3D buildings and area hatching removed, and every host replaced by a
// placeholder that the app swaps from config at run time (07 §6.5).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../checks/lib/repo.ts';
import {
  OUTPUT,
  PLACEHOLDERS,
  REMOVED_LAYERS,
  REMOVED_SOURCES,
  UPSTREAM,
  build,
  checkMapStyle,
  readUpstream,
  render,
} from './build.ts';
import { EN_LABEL, HAS_LATIN, applyVariantD, readMapColours } from './overrides.ts';
import type { Layer, Style } from './overrides.ts';

const json = (path: string): unknown => JSON.parse(readFileSync(join(repoRoot, path), 'utf8'));
const upstream = readUpstream();
const built = build(upstream);
const colours = readMapColours();
const layer = (style: Style, id: string): Layer => {
  const found = style.layers.find((l) => l.id === id);
  if (found === undefined) throw new Error(`no layer ${id}`);
  return found;
};

describe('the pinned upstream (07 §6.1, §6.2)', () => {
  it('is Liberty as map-lab cached it, with its origin and date in the metadata', () => {
    const { metadata, ...rest } = upstream;
    expect(metadata).toEqual({
      'cousj:upstream': 'https://tiles.openfreemap.org/styles/liberty',
      'cousj:pinned': '2026-10-02',
    });
    expect(rest).toEqual(json('design/tools/map-lab/styles/liberty.base.json'));
    expect(upstream.layers).toHaveLength(111);
  });
});

describe('variant D (07 §6.3)', () => {
  it('is map-lab variant D, but for the removals, the campus filter and the hosts', () => {
    // map-lab's own render of variant D (buildStyle('D', liberty.base.json)); refreshing upstream means
    // re-rendering map-lab too (07 §6.2), so the two cannot drift apart unnoticed
    const lab = json('design/tools/map-lab/styles/built-D.json') as Style;
    const labLayers = lab.layers.filter((l) => !REMOVED_LAYERS.includes(l.id));
    expect(built.layers.map((l) => l.id)).toEqual(labLayers.map((l) => l.id));
    const lower = (v: unknown): unknown =>
      JSON.parse(JSON.stringify(v), (_k, x: unknown) =>
        typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : x,
      );
    for (const [i, ours] of built.layers.entries()) {
      const theirs = structuredClone(labLayers[i]) as Layer;
      // map-lab adds the "not our campus" term from docs/design/campuses.json to each POI but the transit one;
      // the bundled style names no campus (CLAUDE.md), so the app adds it from the campuses table (B14b)
      if (/^poi_/.test(ours.id) && ours.id !== 'poi_transit') {
        const filter = theirs.filter as unknown[];
        expect(filter[0]).toBe('all');
        expect(JSON.stringify(filter[2])).toContain('"within"');
        theirs.filter = filter[1];
      }
      expect(isDeepStrictEqual(lower(ours), lower(theirs)), ours.id).toBe(true);
    }
  });

  it('takes every colour from the map tokens (07 §6.3, tokens v1.6)', () => {
    const b = colours.base;
    const rows: [string, 'paint' | 'layout', string, string][] = [
      ['background', 'paint', 'background-color', b.background],
      ['park', 'paint', 'fill-color', b.park],
      ['landcover_wood', 'paint', 'fill-color', b.wood],
      ['landcover_grass', 'paint', 'fill-color', b.grass],
      ['landuse_residential', 'paint', 'fill-color', b.residential],
      ['landuse_pitch', 'paint', 'fill-color', b.pitch],
      ['landuse_track', 'paint', 'fill-color', b.pitch],
      ['landuse_cemetery', 'paint', 'fill-color', b.cemetery],
      ['landuse_hospital', 'paint', 'fill-color', b.hospital],
      ['landuse_school', 'paint', 'fill-color', b.school],
      ['landcover_sand', 'paint', 'fill-color', b.sand],
      ['water', 'paint', 'fill-color', b.water],
      ['waterway_river', 'paint', 'line-color', b.water],
      ['waterway_other', 'paint', 'line-color', b.water],
      ['waterway_tunnel', 'paint', 'line-color', b.water],
      ['building', 'paint', 'fill-color', b.building],
      ['road_major_rail', 'paint', 'line-color', b.rail],
      ['road_motorway_casing', 'paint', 'line-color', b.roadCasingMajor],
      ['road_secondary_tertiary_casing', 'paint', 'line-color', b.roadCasingMid],
      ['road_minor_casing', 'paint', 'line-color', b.roadCasing],
      ['road_motorway', 'paint', 'line-color', b.roadMajor],
      ['road_minor', 'paint', 'line-color', b.road],
      ['highway-name-minor', 'paint', 'text-color', b.streetLabel],
      ['highway-name-major', 'paint', 'text-halo-color', b.labelHalo],
      ['poi_r1', 'paint', 'text-color', b.poiLabel],
      ['poi_transit', 'paint', 'text-color', b.poiTransitLabel],
      ['water_name_line_label', 'paint', 'text-color', b.waterLabel],
      ['waterway_line_label', 'paint', 'text-color', b.waterLabel],
    ];
    for (const [id, part, prop, value] of rows)
      expect(layer(built, id)[part]?.[prop], `${id} ${prop}`).toBe(value);
    expect(layer(built, 'park_outline').paint?.['line-color']).toBe('rgba(0,0,0,0)');
    expect(layer(built, 'poi_r7').paint?.['icon-opacity']).toBe(0.55);
    expect(layer(built, 'poi_r7').layout?.['text-size']).toBe(11);
    expect(layer(built, 'poi_r20').layout?.['visibility']).toBe('none');
  });

  it('names no colour of its own: overrides.ts holds no colour literal but the transparent outline', () => {
    const source = readFileSync(join(repoRoot, 'tools/map-style/overrides.ts'), 'utf8');
    expect(source.match(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/gi)).toEqual(['rgba(']);
  });

  it('fails the build when an override names a layer upstream does not have', () => {
    for (const id of ['park', 'landuse_track', 'poi_transit', 'poi_r20', 'water']) {
      const broken = structuredClone(upstream);
      broken.layers = broken.layers.filter((l) => l.id !== id);
      expect(() => applyVariantD(broken, colours), id).toThrow(`no layer ${id} in the upstream`);
    }
    // the ids 07 §6.3 names inside a pattern row (`highway-name-*`, `poi_*`, `water_name_*`) are asserted too
    for (const id of [
      'waterway_line_label',
      'water_name_point_label',
      'water_name_line_label',
      'highway-name-path',
      'highway-name-minor',
      'highway-name-major',
      'poi_r1',
      'poi_r7',
    ]) {
      const broken = structuredClone(upstream);
      broken.layers = broken.layers.filter((l) => l.id !== id);
      expect(() => applyVariantD(broken, colours), id).toThrow(`no layer ${id} in the upstream`);
    }
    // the road rules go by pattern (07 §6.3): an upstream with no road line at all stops the build
    const noRoads = structuredClone(upstream);
    noRoads.layers = noRoads.layers.filter(
      (l) => !(l.type === 'line' && l['source-layer'] === 'transportation'),
    );
    expect(() => applyVariantD(noRoads, colours)).toThrow(
      /^no layer matches .* in the upstream style$/,
    );
  });
});

describe('the built style (07 §6.2, §6.6)', () => {
  it('removes the hill shade, 3D buildings and area hatching, and their source', () => {
    for (const id of REMOVED_LAYERS)
      expect(
        built.layers.some((l) => l.id === id),
        id,
      ).toBe(false);
    for (const id of REMOVED_SOURCES) expect(Object.keys(built.sources)).not.toContain(id);
    expect(REMOVED_LAYERS).toEqual(['natural_earth', 'building-3d', 'road_area_pattern']);
    expect(Object.keys(built.sources)).toEqual(['openmaptiles']);
    const missing = REMOVED_LAYERS.map((id) => () => {
      const broken = structuredClone(upstream);
      broken.layers = broken.layers.filter((l) => l.id !== id);
      return build(broken);
    });
    for (const run of missing) expect(run).toThrow(/no layer .* to remove/);
  });

  it('prints every name in English and keeps only POIs with a Latin name (07 §6.1)', () => {
    const named = upstream.layers.filter((l) =>
      JSON.stringify(l.layout?.['text-field'] ?? '').includes('name:latin'),
    );
    expect(named.length).toBeGreaterThan(15);
    for (const l of named)
      expect(layer(built, l.id).layout?.['text-field'], l.id).toEqual(EN_LABEL);
    expect(EN_LABEL).toEqual([
      'coalesce',
      ['get', 'name:en'],
      ['get', 'name:latin'],
      ['get', 'name'],
    ]);
    for (const id of ['poi_r20', 'poi_r7', 'poi_r1', 'poi_transit']) {
      const filter = layer(built, id).filter as unknown[];
      expect(filter[0]).toBe('all');
      expect(filter.at(-1), id).toEqual(HAS_LATIN);
    }
  });

  it('asks no host: the tiles, glyphs and sprite are placeholders the app fills from config (07 §6.5)', () => {
    const text = JSON.stringify(built);
    expect(text).not.toMatch(/https?:|openfreemap|\/\/tiles\./);
    expect(built.sources['openmaptiles']).toEqual({ type: 'vector', url: PLACEHOLDERS.tiles });
    expect(built.glyphs).toBe(PLACEHOLDERS.glyphs);
    expect(built.sprite).toBe(PLACEHOLDERS.sprite);
    expect(PLACEHOLDERS.glyphs).toContain('{fontstack}');
    expect(PLACEHOLDERS.glyphs).toContain('{range}');
    expect(built.name).toBe('cousj-light');
  });

  it('is a well-formed style: version 8, unique ids, every layer on a source it has', () => {
    expect(built.version).toBe(8);
    expect(new Set(built.layers.map((l) => l.id)).size).toBe(built.layers.length);
    for (const l of built.layers)
      if (l.type !== 'background') expect(Object.keys(built.sources), l.id).toContain(l.source);
    expect(built.layers).toHaveLength(108);
  });

  it('passes gl-style-validate, the committed file and the build alike (07 §6.2, §6.6)', () => {
    expect(validateStyleMin(built as unknown as StyleSpecification)).toEqual([]);
    const committed = json(OUTPUT) as StyleSpecification;
    expect(validateStyleMin(committed)).toEqual([]);
  });

  it('gl-style-validate catches a broken style, so the check above can fail', () => {
    const broken = structuredClone(built) as unknown as { layers: Record<string, unknown>[] };
    broken.layers[1] = { ...broken.layers[1], type: 'no-such-type' };
    const errors = validateStyleMin(broken as unknown as StyleSpecification);
    expect(errors.map((e) => e.message).join('\n')).toMatch(/no-such-type/);
  });

  it('does not change its input', () => {
    const before = structuredClone(upstream);
    build(upstream);
    expect(upstream).toEqual(before);
  });

  it('is committed exactly as the build writes it', async () => {
    const committed = readFileSync(join(repoRoot, OUTPUT), 'utf8');
    expect(committed).toBe(await render(built));
    expect(await checkMapStyle()).toEqual([]);
  });

  it('reports a committed style that differs, or is missing', async () => {
    expect(await checkMapStyle(() => '{}\n')).toEqual([
      `${OUTPUT} differs from the build output: run node tools/map-style/build.ts`,
    ]);
    expect(
      await checkMapStyle(() => {
        throw new Error('ENOENT');
      }),
    ).toEqual([`${OUTPUT} is missing: run node tools/map-style/build.ts`]);
  });

  it('builds from the pinned file named in 07 §6.2', () => {
    expect(UPSTREAM).toBe('tools/map-style/liberty.upstream.json');
    expect(OUTPUT).toBe('apps/mobile/assets/map/cousj-light.json');
  });
});
