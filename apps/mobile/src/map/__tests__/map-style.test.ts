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

  // Review round 1 (B14b): a URL is never spliced into the style's text, so a quote cannot add a key and a
  // `$` pattern is not expanded.
  it('refuses a URL that holds a quote, a backslash, a dollar or a space', () => {
    for (const bad of [
      'https://ok.test/x","url":"file:///data/local/tmp/evil.json',
      'https://ok.test/a\\b',
      'https://ok.test/s$`',
      'https://ok.test/a b',
    ]) {
      expect(() => resolveMapStyle(style, { ...URLS, tilesUrl: bad })).toThrow('map_config');
    }
  });

  it('sets each URL as a value only, whatever it holds', () => {
    const resolved = resolveMapStyle(style, {
      ...URLS,
      spriteUrl: 'https://ok.test/sprites?v=1&x=2',
    });
    expect(resolved.sprite).toBe('https://ok.test/sprites?v=1&x=2');
    expect(Object.keys(resolved.sources)).toEqual(Object.keys(style.sources));
    expect(resolved.layers).toHaveLength(style.layers.length);
  });
});
