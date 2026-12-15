// The map's part of get_public_config() (07 §6.5; 04 §4.1; 01 §6.1 C4; B14b part C): `map.tiles_source` picks
// our own tiles (`self`, the default, AR-6) or the public OpenFreeMap fallback (`openfreemap`); with `self`,
// `map.tiles_url`, `map.glyphs_url` and `map.sprite_url` are the URLs the bundled style is filled from. A
// malformed answer is null: the app then draws no map rather than guess a host.
import { describe, expect, it } from 'vitest';
import { parseMapConfig } from './map-config.ts';

const rows = {
  'auth.provider': 'keycloak',
  'app.min_version': { android: '0.0.0', ios: '0.0.0' },
  'app.maintenance': false,
  'map.tiles_source': 'self',
  'map.tiles_url': 'pmtiles://https://tiles.example.test/lebanon-20261214.pmtiles',
  'map.glyphs_url': 'https://tiles.example.test/fonts',
  'map.sprite_url': 'https://tiles.example.test/sprites/ofm_f384/ofm',
};

describe('parseMapConfig', () => {
  it('reads our own tiles, glyphs and sprite with `self`', () => {
    expect(parseMapConfig(rows)).toEqual({
      source: 'self',
      tilesUrl: 'pmtiles://https://tiles.example.test/lebanon-20261214.pmtiles',
      glyphsUrl: 'https://tiles.example.test/fonts',
      spriteUrl: 'https://tiles.example.test/sprites/ofm_f384/ofm',
    });
  });

  it('answers only the source with `openfreemap`, whatever the URL rows hold', () => {
    expect(parseMapConfig({ ...rows, 'map.tiles_source': 'openfreemap' })).toEqual({
      source: 'openfreemap',
    });
    expect(
      parseMapConfig({
        ...rows,
        'map.tiles_source': 'openfreemap',
        'map.tiles_url': '',
        'map.glyphs_url': 7,
      }),
    ).toEqual({ source: 'openfreemap' });
  });

  it('is null for `self` before its URLs are set (the B03b defaults are empty)', () => {
    // An empty self-hosted set never falls back to a third-party host on its own (01 AR-6)
    expect(parseMapConfig({ ...rows, 'map.tiles_url': '' })).toBeNull();
    expect(parseMapConfig({ ...rows, 'map.glyphs_url': '' })).toBeNull();
    expect(parseMapConfig({ ...rows, 'map.sprite_url': '' })).toBeNull();
  });

  it('is null for an unknown source, a missing or non-string row, or a URL over 2048 characters', () => {
    expect(parseMapConfig({ ...rows, 'map.tiles_source': 'mapbox' })).toBeNull();
    expect(parseMapConfig({ ...rows, 'map.tiles_source': undefined })).toBeNull();
    const partial: Record<string, unknown> = { ...rows };
    delete partial['map.sprite_url'];
    expect(parseMapConfig(partial)).toBeNull();
    expect(parseMapConfig({ ...rows, 'map.tiles_url': ['https://tiles.example.test'] })).toBeNull();
    expect(
      parseMapConfig({
        ...rows,
        'map.glyphs_url': `https://tiles.example.test/${'a'.repeat(2030)}`,
      }),
    ).toBeNull();
    for (const answer of [null, undefined, 'self', [], 42])
      expect(parseMapConfig(answer)).toBeNull();
  });

  it('keeps nothing of the answer but the four map rows', () => {
    const parsed = parseMapConfig({ ...rows, 'map.extra': 'x' });
    expect(Object.keys(parsed ?? {}).sort()).toEqual([
      'glyphsUrl',
      'source',
      'spriteUrl',
      'tilesUrl',
    ]);
  });
});
