// `pnpm tokens:test` (design 07 §3.1, §3.2.5): the contrast check, on the committed tokens.json and
// contrast-pairs.json and on planted cases. The Step 0 script contrast-check.mjs becomes the pure function
// checkContrast: every key of Paper's MD3Colors is set, every pair meets its minimum (WCAG 2.x relative
// luminance), every derived elevation tone equals its tint over the surface, and only a base-map label
// may be exempt. A planted case is always made on a copy, never in the committed files.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { TokenTree } from './build.ts';
import { checkContrast, contrastRatio, type ContrastSpec } from './contrast.ts';

const json = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
const tokens = json('tokens.json') as TokenTree;
const spec = json('contrast-pairs.json') as ContrastSpec;
const NOTHING: ContrastSpec = { pairs: [], derived: [] };

/**
 * The notes as the Step 0 script printed them, and nothing when there is none. Vitest's reporter shows a
 * test's console output under the test's name, so `pnpm tokens:test` lists them and stays green.
 */
function printNotes(notes: string[]): void {
  if (notes.length > 0) {
    console.warn(`Documented figures to correct in 07 §3.2.5:\n- ${notes.join('\n- ')}`);
  }
}

// Paper 5.15.3's MD3Colors type (07 §3.2.2): 32 colours and the `elevation` group, 33 keys.
const MD3_COLOURS = [
  'primary',
  'primaryContainer',
  'secondary',
  'secondaryContainer',
  'tertiary',
  'tertiaryContainer',
  'surface',
  'surfaceVariant',
  'surfaceDisabled',
  'background',
  'error',
  'errorContainer',
  'onPrimary',
  'onPrimaryContainer',
  'onSecondary',
  'onSecondaryContainer',
  'onTertiary',
  'onTertiaryContainer',
  'onSurface',
  'onSurfaceVariant',
  'onSurfaceDisabled',
  'onError',
  'onErrorContainer',
  'onBackground',
  'outline',
  'outlineVariant',
  'inverseSurface',
  'inverseOnSurface',
  'inversePrimary',
  'shadow',
  'scrim',
  'backdrop',
];
const LEVELS = ['level0', 'level1', 'level2', 'level3', 'level4', 'level5'];

/** The group at a dotted path of a tree, to read it or to plant a case in a copy. */
function group(tree: unknown, path: string): Record<string, unknown> {
  let node = tree;
  for (const part of path.split('.')) {
    if (typeof node !== 'object' || node === null || !(part in node)) {
      throw new Error(`the tree has no ${path}`);
    }
    node = (node as Record<string, unknown>)[part];
  }
  if (typeof node !== 'object' || node === null) throw new Error(`${path} is not a group`);
  return node as Record<string, unknown>;
}

describe('contrastRatio: the WCAG 2.x ratio of two colours (07 §3.2.5)', () => {
  it('is 21 for black on white and 1 for a colour on itself', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 6);
    expect(contrastRatio('#232C69', '#232C69')).toBeCloseTo(1, 6);
  });

  it('gives the documented figures: white on USJ navy 12.84, the outline on white 4.49', () => {
    expect(contrastRatio('#FFFFFF', '#232C69').toFixed(2)).toBe('12.84');
    expect(contrastRatio('#232C69', '#FFFFFF').toFixed(2)).toBe('12.84');
    expect(contrastRatio('#767680', '#FFFFFF').toFixed(2)).toBe('4.49');
  });

  it('blends a translucent foreground over its background: disabled text on white is 2.36', () => {
    expect(contrastRatio('rgba(27,27,33,0.38)', '#FFFFFF').toFixed(2)).toBe('2.36');
  });

  it('refuses a background that is not opaque, and a colour it cannot read', () => {
    expect(() => contrastRatio('#1B1B21', 'rgba(17,26,85,0.40)')).toThrow(
      /background must be opaque/,
    );
    expect(() => contrastRatio('navy', '#FFFFFF')).toThrow(/navy/);
  });

  // Review round 2. The generator reads every colour with this parser, and the app, the console and the
  // map style all take the short hex forms: #RGB is #RRGGBB and #RGBA is #RRGGBBAA.
  it('reads the short hex forms: #FFF is #FFFFFF, #0008 is #00000088', () => {
    expect(contrastRatio('#000', '#FFF')).toBeCloseTo(21, 6);
    expect(contrastRatio('#abc', '#FFFFFF')).toBe(contrastRatio('#AABBCC', '#FFFFFF'));
    expect(contrastRatio('#0008', '#FFFFFF')).toBe(contrastRatio('#00000088', '#FFFFFF'));
    expect(() => contrastRatio('#FFFFFF', '#FFF8')).toThrow(/background must be opaque/);
  });

  it.each(['#FF', '#12345', '#1234567', '#123456789', '#GGG', '#'])(
    'refuses %s: a hex colour has 3, 4, 6 or 8 digits',
    (value) => {
      expect(() => contrastRatio(value, '#FFFFFF')).toThrow(/cannot parse colour/);
    },
  );
});

describe('the committed tokens.json and contrast-pairs.json', () => {
  it('pass: no MD3 key is missing, no pair is under its minimum, no tone is off', () => {
    expect(checkContrast(tokens, spec).failures).toEqual([]);
  });

  // What the Step 0 script did: a documented figure off by more than 0.02 is printed, and the run passes.
  it('print each documented figure to correct in 07 §3.2.5: a note, never a failure', () => {
    const report = checkContrast(tokens, spec);
    printNotes(report.notes);
    expect(report.failures).toEqual([]);
  });

  it.each([...MD3_COLOURS, 'elevation'])('color.sys.light sets the MD3 key %s', (key) => {
    expect(group(tokens, 'color.sys.light')).toHaveProperty(key);
  });

  it.each(LEVELS)('color.sys.light.elevation sets %s', (level) => {
    expect(group(tokens, 'color.sys.light.elevation')).toHaveProperty(level);
  });

  // The B05 card (S0-76): "the contrast check covers 97 pairs". A pair leaves only by a recorded decision.
  it('still hold the 97 pairs of tokens v1.10 or more, and the five derived tones', () => {
    expect(spec.pairs.length).toBeGreaterThanOrEqual(97);
    expect(spec.derived.map((tone) => tone.token)).toEqual(
      LEVELS.slice(1).map((level) => `sys.light.elevation.${level}`),
    );
  });

  it.each(spec.pairs.map((pair) => [pair.fg, pair.bg, pair.min, pair] as const))(
    '%s on %s meets its minimum (%s)',
    (_fg, _bg, _min, pair) => {
      const report = checkContrast(tokens, { pairs: [pair], derived: [] });
      expect(report.failures).toEqual([]);
      expect(report.exempted).toEqual([]);
    },
  );

  it.each(spec.derived.map((tone) => [tone.token, tone.alpha, tone] as const))(
    '%s is the tint at alpha %s over the surface, within 1 per channel',
    (_token, _alpha, tone) => {
      expect(checkContrast(tokens, { pairs: [], derived: [tone] }).failures).toEqual([]);
    },
  );
});

describe('a planted pair under its minimum turns the check red', () => {
  it('names outlineVariant on surface at 4.5 with "1.36 < 4.5", in the whole spec', () => {
    const planted = structuredClone(spec);
    const pair = planted.pairs.find(
      (entry) => entry.fg === 'sys.light.outlineVariant' && entry.bg === 'sys.light.surface',
    );
    expect(pair?.min).toBe('decorative');
    if (pair) pair.min = 4.5;
    expect(checkContrast(tokens, planted).failures).toEqual([
      'sys.light.outlineVariant on sys.light.surface: 1.36 < 4.5',
    ]);
  });

  it('fails the same pair at 3, and passes it as decorative', () => {
    const pair = { fg: 'sys.light.outlineVariant', bg: 'sys.light.surface' };
    expect(checkContrast(tokens, { pairs: [{ ...pair, min: 3 }], derived: [] }).failures).toEqual([
      'sys.light.outlineVariant on sys.light.surface: 1.36 < 3',
    ]);
    expect(
      checkContrast(tokens, { pairs: [{ ...pair, min: 'decorative' }], derived: [] }).failures,
    ).toEqual([]);
  });

  it('resolves a reference before measuring: ext.link is USJ navy, 12.84 on white', () => {
    const pair = { fg: 'ext.link', bg: 'sys.light.surface' };
    expect(
      checkContrast(tokens, { pairs: [{ ...pair, min: 12.8 }], derived: [] }).failures,
    ).toEqual([]);
    expect(
      checkContrast(tokens, { pairs: [{ ...pair, min: 12.9 }], derived: [] }).failures,
    ).toEqual(['ext.link on sys.light.surface: 12.84 < 12.9']);
  });

  // Review round 2. A row that repeats another keeps the count of rows (97) while a pair goes unmeasured.
  it('fails a pair that is listed twice, and names it', () => {
    const pair = spec.pairs[4];
    if (pair === undefined) throw new Error('contrast-pairs.json has no fifth pair');
    const report = checkContrast(tokens, { pairs: [pair, { ...pair }], derived: [] });
    expect(report.failures).toEqual([`${pair.fg} on ${pair.bg}: listed twice`]);
  });

  it('fails the whole spec when its last row is a copy of its first, whatever the copy’s minimum', () => {
    const planted = structuredClone(spec);
    const first = planted.pairs[0];
    if (first === undefined) throw new Error('contrast-pairs.json has no pair');
    planted.pairs[planted.pairs.length - 1] = { fg: first.fg, bg: first.bg, min: 'decorative' };
    expect(planted.pairs).toHaveLength(spec.pairs.length);
    expect(checkContrast(tokens, planted).failures).toEqual([
      `${first.fg} on ${first.bg}: listed twice`,
    ]);
  });

  it('does not take the same colours the other way round for a repeat', () => {
    const pair = { fg: 'sys.light.onPrimary', bg: 'sys.light.primary', min: 4.5 };
    const turned = { fg: pair.bg, bg: pair.fg, min: 4.5 };
    expect(checkContrast(tokens, { pairs: [pair, turned], derived: [] }).failures).toEqual([]);
  });
});

describe('a removed MD3 key turns the check red', () => {
  it.each(MD3_COLOURS)('color.sys.light without %s', (key) => {
    const planted = structuredClone(tokens);
    Reflect.deleteProperty(group(planted, 'color.sys.light'), key);
    expect(checkContrast(planted, NOTHING).failures).toEqual([expect.stringContaining(key)]);
  });

  it.each(LEVELS)('color.sys.light.elevation without %s', (level) => {
    const planted = structuredClone(tokens);
    Reflect.deleteProperty(group(planted, 'color.sys.light.elevation'), level);
    expect(checkContrast(planted, NOTHING).failures).toEqual([expect.stringContaining(level)]);
  });

  it('color.sys.light without the elevation group: the key and its six levels', () => {
    const planted = structuredClone(tokens);
    Reflect.deleteProperty(group(planted, 'color.sys.light'), 'elevation');
    const { failures } = checkContrast(planted, NOTHING);
    expect(failures).toHaveLength(7);
    for (const level of LEVELS) {
      expect(failures).toContainEqual(expect.stringContaining(level));
    }
  });
});

describe('a derived tone more than 1 off per channel turns the check red', () => {
  // level1 is USJ navy #232C69 at 4 % over white: 246.2, 246.56, 249. The token is #F6F7F9.
  const level1 = {
    token: 'sys.light.elevation.level1',
    over: 'sys.light.surface',
    tint: 'ext.brand',
    alpha: 0.04,
  };
  const withLevel1 = (value: string): TokenTree => {
    const planted = structuredClone(tokens);
    group(planted, 'color.sys.light.elevation.level1')['$value'] = value;
    return planted;
  };

  it('accepts a tone 0.8 off (#F7F7F9)', () => {
    expect(checkContrast(withLevel1('#F7F7F9'), { pairs: [], derived: [level1] }).failures).toEqual(
      [],
    );
  });

  it('refuses a tone 1.8 off (#F8F7F9), and names it', () => {
    expect(checkContrast(withLevel1('#F8F7F9'), { pairs: [], derived: [level1] }).failures).toEqual(
      [expect.stringContaining('sys.light.elevation.level1')],
    );
  });

  // The edge of the tolerance: #F5F7F9 is the nearest whole hex past 1 per channel (245 against 246.2).
  it('refuses a tone 1.2 off (#F5F7F9), the nearest hex past the limit', () => {
    expect(checkContrast(withLevel1('#F5F7F9'), { pairs: [], derived: [level1] }).failures).toEqual(
      ['sys.light.elevation.level1: off by 1.2 from 4% tint'],
    );
  });

  it.each(['#F6F7F900', '#F6F7F980', 'rgba(246,247,249,0.5)', 'transparent'])(
    'throws on a tone that is not opaque, whatever its digits (07 §3.2.2): %s',
    (value) => {
      expect(() => checkContrast(withLevel1(value), { pairs: [], derived: [level1] })).toThrow(
        /sys\.light\.elevation\.level1: an elevation tone must be opaque/,
      );
    },
  );

  it('refuses the committed tone against another alpha (20 % instead of 4 %)', () => {
    const planted = structuredClone(spec);
    const first = planted.derived[0];
    expect(first?.token).toBe('sys.light.elevation.level1');
    if (first) first.alpha = 0.2;
    expect(checkContrast(tokens, planted).failures).toEqual([
      expect.stringContaining('sys.light.elevation.level1'),
    ]);
  });
});

describe('the base-map exemption (07 §3.2.5; unused since tokens v1.5, kept so it stays limited)', () => {
  // A POI name over water is 3.64:1, one of the three recorded rare spots (S0-48); it is not a pair.
  const poiOnWater = { fg: 'map.base.poiLabel', bg: 'map.base.water', min: 4.5 };

  it('fails "exempt" on a pair that is not a base-map label, even when the pair passes', () => {
    const planted = structuredClone(spec);
    const first = planted.pairs[0];
    expect([first?.fg, first?.bg]).toEqual(['sys.light.onPrimary', 'sys.light.primary']);
    if (first) first.exempt = 'base-map';
    expect(checkContrast(tokens, planted).failures).toEqual([
      expect.stringMatching(/^sys\.light\.onPrimary on sys\.light\.primary: .*exempt/),
    ]);
  });

  it('fails any other "exempt" value, on a base-map label too', () => {
    const { failures } = checkContrast(tokens, {
      pairs: [{ fg: 'map.base.poiLabel', bg: 'map.base.background', min: 4.5, exempt: 'picture' }],
      derived: [],
    });
    expect(failures).toEqual([
      expect.stringMatching(/^map\.base\.poiLabel on map\.base\.background: .*exempt/),
    ]);
  });

  // Each case breaks one condition of the rule: the background, the foreground, the numeric minimum.
  it.each([
    [
      'a base-map label over a colour that is not base map',
      { fg: 'map.base.poiLabel', bg: 'sys.light.primaryContainer', min: 7 },
    ],
    [
      'a base-map colour that is not a label, as the foreground',
      { fg: 'map.base.rail', bg: 'map.base.road', min: 3 },
    ],
    [
      'a base-map label pair with no numeric minimum',
      { fg: 'map.base.poiLabel', bg: 'map.base.water', min: 'decorative' },
    ],
  ] as const)('fails "exempt": "base-map" on %s', (_what, pair) => {
    const report = checkContrast(tokens, {
      pairs: [{ ...pair, exempt: 'base-map' }],
      derived: [],
    });
    expect(report.failures).toContainEqual(expect.stringMatching(/"exempt" is allowed only/));
    expect(report.exempted).toEqual([]);
  });

  it('lists an exempt base-map label under its minimum apart, without failing', () => {
    const report = checkContrast(tokens, {
      pairs: [{ ...poiOnWater, exempt: 'base-map' }],
      derived: [],
    });
    expect(report.failures).toEqual([]);
    expect(report.exempted).toEqual(['map.base.poiLabel on map.base.water: 3.64 < 4.5']);
  });

  it('fails the same pair without the flag', () => {
    const report = checkContrast(tokens, { pairs: [poiOnWater], derived: [] });
    expect(report.failures).toEqual(['map.base.poiLabel on map.base.water: 3.64 < 4.5']);
    expect(report.exempted).toEqual([]);
  });
});

describe('a documented figure that is off is a note, not a failure', () => {
  const navyButton = { fg: 'sys.light.onPrimary', bg: 'sys.light.primary', min: 4.5 };

  it('notes a figure off by more than 0.02 and names both figures', () => {
    const report = checkContrast(tokens, {
      pairs: [{ ...navyButton, documented: 12.9 }],
      derived: [],
    });
    expect(report.failures).toEqual([]);
    expect(report.notes).toHaveLength(1);
    expect(report.notes[0]).toContain('sys.light.onPrimary on sys.light.primary');
    expect(report.notes[0]).toContain('12.9');
    expect(report.notes[0]).toContain('12.84');
  });

  // The edge of the tolerance: the ratio is 12.84, so 12.87 is 0.03 off and 12.85 (below) is 0.01 off.
  it('notes a figure 0.03 off (12.87 against 12.84)', () => {
    const report = checkContrast(tokens, {
      pairs: [{ ...navyButton, documented: 12.87 }],
      derived: [],
    });
    expect(report.failures).toEqual([]);
    expect(report.notes).toEqual([
      'sys.light.onPrimary on sys.light.primary: documented 12.87, computed 12.84',
    ]);
  });

  // Review round 2. The check compares the unrounded ratio, 12.8384 (shown as 12.84): 12.86 is 0.022 off
  // and is noted, 12.82 is 0.018 off and is not. They are the nearest two-decimal figures on each side of
  // 0.02, so the tolerance cannot move without a red test.
  it('notes 12.86 (0.022 off the unrounded 12.8384) and says nothing of 12.82 (0.018 off)', () => {
    const noted = checkContrast(tokens, {
      pairs: [{ ...navyButton, documented: 12.86 }],
      derived: [],
    });
    expect(noted.failures).toEqual([]);
    expect(noted.notes).toEqual([
      'sys.light.onPrimary on sys.light.primary: documented 12.86, computed 12.84',
    ]);
    const quiet = checkContrast(tokens, {
      pairs: [{ ...navyButton, documented: 12.82 }],
      derived: [],
    });
    expect(quiet.failures).toEqual([]);
    expect(quiet.notes).toEqual([]);
  });

  it('is printed by pnpm tokens:test under the Step 0 script’s heading; no note prints nothing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      printNotes(
        checkContrast(tokens, { pairs: [{ ...navyButton, documented: 12.9 }], derived: [] }).notes,
      );
      printNotes(checkContrast(tokens, { pairs: [navyButton], derived: [] }).notes);
      expect(warn.mock.calls).toEqual([
        [
          'Documented figures to correct in 07 §3.2.5:\n' +
            '- sys.light.onPrimary on sys.light.primary: documented 12.9, computed 12.84',
        ],
      ]);
    } finally {
      warn.mockRestore();
    }
  });

  it('says nothing within 0.02, or when no figure is documented', () => {
    const quiet: ContrastSpec['pairs'] = [{ ...navyButton, documented: 12.85 }, navyButton];
    for (const pair of quiet) {
      const report = checkContrast(tokens, { pairs: [pair], derived: [] });
      expect(report.failures).toEqual([]);
      expect(report.notes).toEqual([]);
    }
  });
});

describe('what the check cannot measure throws, so a typing mistake never passes', () => {
  it('an unknown token path', () => {
    expect(() =>
      checkContrast(tokens, {
        pairs: [{ fg: 'sys.light.nothing', bg: 'sys.light.surface', min: 4.5 }],
        derived: [],
      }),
    ).toThrow(/unknown token: color\.sys\.light\.nothing/);
  });

  it('a path that is a group, not a token', () => {
    expect(() =>
      checkContrast(tokens, {
        pairs: [{ fg: 'sys.light.elevation', bg: 'sys.light.surface', min: 4.5 }],
        derived: [],
      }),
    ).toThrow(/color\.sys\.light\.elevation/);
  });

  it('a reference cycle', () => {
    const planted = structuredClone(tokens);
    group(planted, 'color.ext.brand')['$value'] = '{color.ext.onBrand}';
    group(planted, 'color.ext.onBrand')['$value'] = '{color.ext.brand}';
    expect(() =>
      checkContrast(planted, {
        pairs: [{ fg: 'ext.onBrand', bg: 'ext.brand', min: 4.5 }],
        derived: [],
      }),
    ).toThrow(/reference cycle/);
  });

  it.each(['sys.light.backdrop', 'map.base.wood'])('the translucent background %s', (bg) => {
    expect(() =>
      checkContrast(tokens, { pairs: [{ fg: 'sys.light.onSurface', bg, min: 4.5 }], derived: [] }),
    ).toThrow(/background must be opaque/);
  });

  // contrast-pairs.json is read with JSON.parse, so the type of `min` protects nothing at run time.
  // outlineVariant on surface is 1.36:1: with a minimum the check cannot read, it must not pass.
  it.each([
    ['missing', undefined],
    ['null', null],
    ['"AA"', 'AA'],
    ['"Decorative" with a capital', 'Decorative'],
    ['"4.5:1"', '4.5:1'],
    ['"4.5" as a string', '4.5'],
    ['0', 0],
    ['1, which nothing can fail', 1],
    ['a negative number', -4.5],
  ])('a pair whose "min" is %s', (_label, min) => {
    const pair = { fg: 'sys.light.outlineVariant', bg: 'sys.light.surface', min };
    expect(() =>
      checkContrast(tokens, { pairs: [pair], derived: [] } as unknown as ContrastSpec),
    ).toThrow(
      /sys\.light\.outlineVariant on sys\.light\.surface: "min" must be a number above 1 or "decorative"/,
    );
  });

  // Review round 2. The same for "documented": a figure the check cannot subtract would compare as false,
  // and no note would say that the figure of 07 §3.2.5 was never compared.
  it.each([
    ['"abc"', 'abc'],
    ['"12,84" with a decimal comma', '12,84'],
    ['"12.84:1"', '12.84:1'],
    ['"12.84" as a string', '12.84'],
    ['null', null],
    ['true', true],
    ['an object', {}],
    ['a list', [12.84]],
    ['not a number', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
  ])('a pair whose "documented" is %s', (_label, documented) => {
    const pair = { fg: 'sys.light.onPrimary', bg: 'sys.light.primary', min: 4.5, documented };
    expect(() =>
      checkContrast(tokens, { pairs: [pair], derived: [] } as unknown as ContrastSpec),
    ).toThrow(/sys\.light\.onPrimary on sys\.light\.primary: "documented" must be a number/);
  });

  it.each([
    'rgba(27,27,33,0.3.8)', // two points: the alpha is not a number
    'rgba(27,27,33,.)',
    'rgba(27,27,33,38)', // 38 for 0.38
    'rgba(27,27,33,1.38)',
    'rgb(2555,27,33)', // a digit too many
    'rgb(256,0,0)',
  ])('an rgb() or rgba() value that is not a colour: %s', (value) => {
    expect(() => contrastRatio(value, '#FFFFFF')).toThrow(/cannot parse colour/);
    const planted = structuredClone(tokens);
    group(planted, 'color.sys.light.onSurfaceDisabled')['$value'] = value;
    expect(() => checkContrast(planted, spec)).toThrow(
      /sys\.light\.onSurfaceDisabled on sys\.light\.surface: cannot parse colour/,
    );
  });

  it('still reads the ends of the range: alpha 0 and 1, channel 255', () => {
    expect(contrastRatio('rgba(0,0,0,1)', '#FFFFFF')).toBeCloseTo(21, 6);
    expect(contrastRatio('rgba(0,0,0,0)', '#FFFFFF')).toBeCloseTo(1, 6);
    expect(contrastRatio('rgb(255,255,255)', '#000000')).toBeCloseTo(21, 6);
  });

  const level1 = {
    token: 'sys.light.elevation.level1',
    over: 'sys.light.surface',
    tint: 'ext.brand',
  };

  it.each([
    ['missing', undefined],
    ['"4%"', '4%'],
    ['not a number', Number.NaN],
    ['4 for 0.04', 4],
    ['negative', -0.04],
  ])('a derived tone whose "alpha" is %s', (_label, alpha) => {
    const derived = [{ ...level1, alpha }] as unknown as ContrastSpec['derived'];
    expect(() => checkContrast(tokens, { pairs: [], derived })).toThrow(
      /sys\.light\.elevation\.level1: "alpha" must be a number from 0 to 1/,
    );
  });

  it('a derived tone over a surface that is not opaque', () => {
    const planted = structuredClone(tokens);
    group(planted, 'color.sys.light.surface')['$value'] = '#FFFFFF00';
    expect(() =>
      checkContrast(planted, { pairs: [], derived: [{ ...level1, alpha: 0.04 }] }),
    ).toThrow(/sys\.light\.elevation\.level1: background must be opaque: sys\.light\.surface/);
  });
});
