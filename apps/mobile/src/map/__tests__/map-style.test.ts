// The bundled style names no host (07 §6.5): the app fills its three placeholders from the public config.
import style from '../../../assets/map/cousj-light.json';
import { type MapUrls, resolveMapStyle } from '../map-style';

const URLS: MapUrls = {
  tilesUrl: 'https://tiles.example.test/planet',
  glyphsUrl: 'https://tiles.example.test/fonts',
  spriteUrl: 'https://tiles.example.test/sprites/liberty',
};

describe('resolveMapStyle', () => {
  it('fills the tiles, glyphs and sprite and leaves no placeholder', () => {
    const resolved = resolveMapStyle(style, URLS);
    expect(resolved.sources.openmaptiles).toMatchObject({ url: URLS.tilesUrl });
    expect(resolved.glyphs).toBe('https://tiles.example.test/fonts/{fontstack}/{range}.pbf');
    expect(resolved.sprite).toBe(URLS.spriteUrl);
    expect(JSON.stringify(resolved)).not.toContain('cousj-config://');
  });

  it('does not change the bundled style itself', () => {
    resolveMapStyle(style, URLS);
    expect(JSON.stringify(style)).toContain('cousj-config://map.tiles_url');
  });

  it('refuses a URL that is empty or not http(s), so the map never loads from a file or a script', () => {
    for (const bad of [
      '',
      'file:///sdcard/x',
      'javascript:alert(1)',
      'cousj-config://map.tiles_url',
    ]) {
      expect(() => resolveMapStyle(style, { ...URLS, tilesUrl: bad })).toThrow('map_config');
    }
    expect(() => resolveMapStyle(style, { ...URLS, spriteUrl: 'ftp://x.test/s' })).toThrow(
      'map_config',
    );
  });
});
