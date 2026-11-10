// The contrast check of `pnpm tokens:test` (design 07 §3.1, §3.2.5), a pure function since B05a (the Step 0
// script contrast-check.mjs until then):
// 1. Every key of Paper's MD3Colors is set in color.sys.light, so nothing falls back to Paper's purple.
// 2. Every pair of contrast-pairs.json meets its minimum (WCAG 2.x relative luminance); a figure documented
//    in 07 §3.2.5 that is off by more than 0.02 is a note to correct, not a failure.
// 3. Every derived elevation tone is its tint at its alpha over the surface, within 1 per channel.
// 4. A pair may carry "exempt": "base-map" only when its fg is a base-map label (map.base.*Label), its bg a
//    base-map colour (map.base.*) and its minimum a number: the base style's own street, water and POI
//    names, never app information. Under its minimum such a pair is listed apart instead of failing. Any
//    other "exempt" fails. No pair has carried it since tokens v1.5 (S0-45); the rule stays so that a
//    future exemption has to be argued and flagged in contrast-pairs.json.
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
  const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(colour);
  if (rgba === null) throw new Error(`cannot parse colour ${colour}`);
  return {
    r: Number(rgba[1]),
    g: Number(rgba[2]),
    b: Number(rgba[3]),
    a: rgba[4] === undefined ? 1 : Number(rgba[4]),
  };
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
    const ratio = contrastRatio(colour(pair.fg), colour(pair.bg));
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
    const want = blend({ ...parse(colour(tone.tint)), a: tone.alpha }, parse(colour(tone.over)));
    const have = parse(colour(tone.token));
    const off = Math.max(
      Math.abs(want.r - have.r),
      Math.abs(want.g - have.g),
      Math.abs(want.b - have.b),
    );
    if (off > 1) {
      failures.push(
        `${tone.token}: off by ${off.toFixed(1)} from ${String(tone.alpha * 100)}% tint`,
      );
    }
  }

  return { failures, notes, exempted };
}
