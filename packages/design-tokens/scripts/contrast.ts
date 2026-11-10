// The contrast check of `pnpm tokens:test` (design 07 §3.1, §3.2.5), a pure function since B05a (the Step 0
// script contrast-check.mjs until then):
// 1. Every key of Paper's MD3Colors is set in color.sys.light, so nothing falls back to Paper's purple.
// 2. Every pair of contrast-pairs.json meets its minimum (WCAG 2.x relative luminance); a figure documented
//    in 07 §3.2.5 that is off by more than 0.02 is a note to correct, not a failure. The function returns
//    the notes and prints nothing: contrast.test.ts prints them, so `pnpm tokens:test` shows them.
// 3. Every derived elevation tone is its tint at its alpha over the surface, within 1 per channel.
// 4. A pair may carry "exempt": "base-map" only when its fg is a base-map label (map.base.*Label), its bg a
//    base-map colour (map.base.*) and its minimum a number: the base style's own street, water and POI
//    names, never app information. Under its minimum such a pair is listed apart instead of failing. Any
//    other "exempt" fails. No pair has carried it since tokens v1.5 (S0-45); the rule stays so that a
//    future exemption has to be argued and flagged in contrast-pairs.json.
// What it cannot measure throws, with the pair or the token in the message: a `min` that is not a number
// above 1 or "decorative", a colour it cannot read, a background that is not opaque, a derived tone whose
// alpha is not a number from 0 to 1 or whose surface or own colour is not opaque.
import { isGroup, resolved, type TokenTree } from './build.ts';

/** contrast-pairs.json; token paths are relative to `color.`. */
export interface ContrastSpec {
  pairs: {
    fg: string;
    bg: string;
    min: number | 'decorative';
    documented?: number;
    use?: string;
    exempt?: string;
  }[];
  derived: { token: string; over: string; tint: string; alpha: number }[];
}

export interface ContrastReport {
  /** What fails the check. */
  failures: string[];
  /** Documented figures to correct in 07 §3.2.5. */
  notes: string[];
  /** Base-map labels under their minimum, exempt. */
  exempted: string[];
}

// Paper 5.15.3's MD3Colors type (07 §3.2.2): 32 colours and the `elevation` group.
const MD3_KEYS = [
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
  'elevation',
];
const LEVELS = ['level0', 'level1', 'level2', 'level3', 'level4', 'level5'];
const BASE_LABEL = /^map\.base\.[A-Za-z]*Label$/;
const BASE_COLOUR = /^map\.base\.[A-Za-z]+$/;

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parse(colour: string): Rgba {
  if (colour === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(colour);
  if (hex?.[1] !== undefined) {
    const rgb = Number.parseInt(hex[1], 16);
    return {
      r: rgb >> 16,
      g: (rgb >> 8) & 255,
      b: rgb & 255,
      a: hex[2] === undefined ? 1 : Number.parseInt(hex[2], 16) / 255,
    };
  }
  // A channel is a whole number up to 255 and an alpha a number from 0 to 1: 38 for 0.38, two points or a
  // digit too many is not a colour, and must not be measured as one.
  const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?\)$/i.exec(
    colour,
  );
  const none = Number.NaN;
  const [r = none, g = none, b = none, a = none] =
    rgba === null ? [] : [rgba[1], rgba[2], rgba[3], rgba[4] ?? '1'].map(Number);
  if (!(Math.max(r, g, b) <= 255 && a <= 1)) throw new Error(`cannot parse colour ${colour}`);
  return { r, g, b, a };
}

/** Runs a measurement; what it throws then names the pair or the token being measured. */
function named<T>(what: string, measure: () => T): T {
  try {
    return measure();
  } catch (error) {
    throw new Error(`${what}: ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    });
  }
}

/** A colour over an opaque one. */
function blend(fg: Rgba, bg: Rgba): Rgba {
  return {
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  };
}

function luminance({ r, g, b }: Rgba): number {
  const linear = (channel: number): number => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** The WCAG 2.x contrast ratio of a colour on an opaque background; a translucent fg is blended first. */
export function contrastRatio(fg: string, bg: string): number {
  const behind = parse(bg);
  if (behind.a !== 1) throw new Error(`background must be opaque: ${bg}`);
  const front = luminance(blend(parse(fg), behind));
  const back = luminance(behind);
  return (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05);
}

/** The check on a tokens.json and a contrast-pairs.json; it throws on what it cannot measure. */
export function checkContrast(tokens: TokenTree, spec: ContrastSpec): ContrastReport {
  const failures: string[] = [];
  const notes: string[] = [];
  const exempted: string[] = [];
  const colour = (path: string): string => {
    const value = resolved(tokens, `color.${path}`);
    if (typeof value !== 'string') throw new Error(`not a colour: color.${path}`);
    return value;
  };
  const has = (node: unknown, key: string): boolean => isGroup(node) && Object.hasOwn(node, key);

  // 1. The MD3 keys
  let sys: unknown = tokens;
  for (const part of ['color', 'sys', 'light']) sys = isGroup(sys) ? sys[part] : undefined;
  for (const key of MD3_KEYS) {
    if (!has(sys, key)) failures.push(`MD3 key missing in color.sys.light: ${key}`);
  }
  const elevation = isGroup(sys) ? sys['elevation'] : undefined;
  for (const level of LEVELS) {
    if (!has(elevation, level)) failures.push(`elevation.${level} missing`);
  }

  // 2. The pairs
  for (const pair of spec.pairs) {
    const name = `${pair.fg} on ${pair.bg}`;
    // The file is read with JSON.parse, so the type protects nothing at run time: any other `min` would
    // compare as false below, and the pair would pass unmeasured.
    const min: unknown = pair.min;
    if (min !== 'decorative' && !(typeof min === 'number' && min > 1)) {
      throw new Error(`${name}: "min" must be a number above 1 or "decorative"`);
    }
    const ratio = named(name, () => contrastRatio(colour(pair.fg), colour(pair.bg)));
    const shown = ratio.toFixed(2);
    let baseMap = false;
    if ('exempt' in pair) {
      if (
        pair.exempt === 'base-map' &&
        BASE_LABEL.test(pair.fg) &&
        BASE_COLOUR.test(pair.bg) &&
        typeof pair.min === 'number'
      ) {
        baseMap = true;
      } else {
        failures.push(
          `${name}: "exempt" is allowed only as "base-map", on a map.base.*Label over a map.base.* colour, with a numeric min`,
        );
      }
    }
    if (pair.min !== 'decorative' && ratio < pair.min) {
      (baseMap ? exempted : failures).push(`${name}: ${shown} < ${String(pair.min)}`);
    }
    if (pair.documented !== undefined && Math.abs(ratio - pair.documented) > 0.02) {
      notes.push(`${name}: documented ${String(pair.documented)}, computed ${shown}`);
    }
  }

  // 3. The derived elevation tones
  for (const tone of spec.derived) {
    const alpha: unknown = tone.alpha;
    if (typeof alpha !== 'number' || !(alpha >= 0 && alpha <= 1)) {
      throw new Error(`${tone.token}: "alpha" must be a number from 0 to 1`);
    }
    const [tint, over, have] = named(tone.token, (): [Rgba, Rgba, Rgba] => [
      parse(colour(tone.tint)),
      parse(colour(tone.over)),
      parse(colour(tone.token)),
    ]);
    if (over.a !== 1) throw new Error(`${tone.token}: background must be opaque: ${tone.over}`);
    // 07 §3.2.2: elevation colours are opaque on purpose, so matching digits do not make the tone.
    if (have.a !== 1) throw new Error(`${tone.token}: an elevation tone must be opaque`);
    const want = blend({ ...tint, a: alpha }, over);
    const off = Math.max(
      Math.abs(want.r - have.r),
      Math.abs(want.g - have.g),
      Math.abs(want.b - have.b),
    );
    if (off > 1) {
      failures.push(`${tone.token}: off by ${off.toFixed(1)} from ${String(alpha * 100)}% tint`);
    }
  }

  return { failures, notes, exempted };
}
