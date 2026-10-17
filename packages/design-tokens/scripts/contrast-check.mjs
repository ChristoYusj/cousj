#!/usr/bin/env node
// CoUSJ token checks (Step 0, D3). Zero dependencies, Node >= 22.
// 1. Every Paper MD3Colors key is set in color.sys.light (nothing falls back to Paper's purple).
// 2. Every pair in contrast-pairs.json meets its minimum (WCAG 2.x relative luminance), and the
//    figure documented in 07 §3.2.5 matches the recomputed one within 0.02.
// 3. Every derived elevation tone equals the tint at its alpha over the surface (±1 per channel).
// 4. Base-map label exemption (tokens v1.2, Fri 2 Oct 2026): a pair may carry "exempt": "base-map" only
//    when its fg is a base-map label token (map.base.*Label) and its bg a base-map colour (map.base.*).
//    Such text is the base style's own (street, water, POI names), never app information. It keeps its
//    numeric minimum; below it, it is reported as "base-map" (not a failure) and listed at the end.
//    Any other "exempt" value, or "exempt" on any other pair, fails the check.
//    Tokens v1.5 (S0-45, Fri 2 Oct 2026): no pair carries "exempt" any more (every base-map label passes 4.5:1 as an
//    ordinary pair). The rule is kept, unused, so that any future exemption has to be argued and flagged in
//    contrast-pairs.json and is still limited to base-map labels; the summary line reports "0 base-map exempt".
// Becomes `pnpm tokens:test` in packages/design-tokens at B05. Exit code 1 on any failure.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tokens = JSON.parse(readFileSync(join(here, '..', 'tokens.json'), 'utf8'));
const spec = JSON.parse(readFileSync(join(here, '..', 'contrast-pairs.json'), 'utf8'));

const MD3_KEYS = [
  'primary', 'primaryContainer', 'secondary', 'secondaryContainer', 'tertiary', 'tertiaryContainer',
  'surface', 'surfaceVariant', 'surfaceDisabled', 'background', 'error', 'errorContainer',
  'onPrimary', 'onPrimaryContainer', 'onSecondary', 'onSecondaryContainer', 'onTertiary',
  'onTertiaryContainer', 'onSurface', 'onSurfaceVariant', 'onSurfaceDisabled', 'onError',
  'onErrorContainer', 'onBackground', 'outline', 'outlineVariant', 'inverseSurface',
  'inverseOnSurface', 'inversePrimary', 'shadow', 'scrim', 'backdrop', 'elevation',
];

function lookup(path) {
  let node = tokens;
  for (const part of path.split('.')) {
    if (node == null || !(part in node)) throw new Error(`unknown token: ${path}`);
    node = node[part];
  }
  return node;
}

function resolve(path, seen = new Set()) {
  if (seen.has(path)) throw new Error(`reference cycle at ${path}`);
  seen.add(path);
  const node = lookup(path);
  if (node == null || typeof node !== 'object' || !('$value' in node)) throw new Error(`not a token: ${path}`);
  const v = node.$value;
  const ref = typeof v === 'string' && v.match(/^\{(.+)\}$/);
  return ref ? resolve(ref[1], seen) : v;
}

const color = (p) => resolve(`color.${p}`);

function parse(c) {
  if (c === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  let m = c.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (m) {
    const n = parseInt(m[1], 16);
    return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
  }
  m = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  throw new Error(`cannot parse colour ${c}`);
}

const over = (fg, bg) => ({
  r: fg.r * fg.a + bg.r * (1 - fg.a),
  g: fg.g * fg.a + bg.g * (1 - fg.a),
  b: fg.b * fg.a + bg.b * (1 - fg.a),
  a: 1,
});

function luminance({ r, g, b }) {
  const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(fgHex, bgHex) {
  const bg = parse(bgHex);
  if (bg.a !== 1) throw new Error(`background must be opaque: ${bgHex}`);
  const fg = over(parse(fgHex), bg);
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const failures = [];
const notes = [];
const exempted = [];
const BASE_LABEL = /^map\.base\.[A-Za-z]*Label$/;
const BASE_COLOUR = /^map\.base\.[A-Za-z]+$/;

// 1. MD3 keys
const sys = tokens.color.sys.light;
for (const k of MD3_KEYS) if (!(k in sys)) failures.push(`MD3 key missing in color.sys.light: ${k}`);
for (const lvl of ['level0', 'level1', 'level2', 'level3', 'level4', 'level5'])
  if (!(lvl in (sys.elevation ?? {}))) failures.push(`elevation.${lvl} missing`);
console.log(`MD3 keys: ${MD3_KEYS.length} expected, ${MD3_KEYS.filter((k) => k in sys).length} present`);

// 2. Contrast pairs
console.log('\nfg -> bg'.padEnd(64) + 'ratio  min    doc    result');
for (const p of spec.pairs) {
  const r = ratio(color(p.fg), color(p.bg));
  const shown = r.toFixed(2);
  let result = 'pass';
  let baseMap = false;
  if ('exempt' in p) {
    if (p.exempt === 'base-map' && BASE_LABEL.test(p.fg) && BASE_COLOUR.test(p.bg) && typeof p.min === 'number') baseMap = true;
    else failures.push(`${p.fg} on ${p.bg}: "exempt" is allowed only as "base-map", on a map.base.*Label over a map.base.* colour, with a numeric min`);
  }
  if (p.min === 'decorative') result = 'decorative';
  else if (r < p.min && baseMap) { result = 'base-map'; exempted.push(`${p.fg} on ${p.bg}: ${shown} < ${p.min}`); }
  else if (r < p.min) { result = 'FAIL'; failures.push(`${p.fg} on ${p.bg}: ${shown} < ${p.min}`); }
  if (typeof p.documented === 'number' && Math.abs(r - p.documented) > 0.02) {
    result += ' (doc off)';
    notes.push(`${p.fg} on ${p.bg}: documented ${p.documented}, computed ${shown}`);
  }
  console.log(`${p.fg} -> ${p.bg}`.padEnd(64) + `${shown.padEnd(7)}${String(p.min).padEnd(7)}${String(p.documented ?? '-').padEnd(7)}${result}`);
}

// 3. Derived elevation tones
console.log('\nderived tones');
for (const d of spec.derived) {
  const want = over({ ...parse(color(d.tint)), a: d.alpha }, parse(color(d.over)));
  const have = parse(color(d.token));
  const off = Math.max(Math.abs(want.r - have.r), Math.abs(want.g - have.g), Math.abs(want.b - have.b));
  const ok = off <= 1;
  if (!ok) failures.push(`${d.token}: off by ${off.toFixed(1)} from ${d.alpha * 100}% tint`);
  console.log(`${d.token.padEnd(32)} ${color(d.token)}  ${ok ? 'pass' : 'FAIL'} (max channel diff ${off.toFixed(2)})`);
}

if (exempted.length) console.log(`\nBase-map content below its minimum (exempt: the base style's own labels, never app information):\n- ${exempted.join('\n- ')}`);
if (notes.length) console.log(`\nDocumented figures to correct in 07 §3.2.5:\n- ${notes.join('\n- ')}`);
if (failures.length) {
  console.error(`\nFAILED (${failures.length}):\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`\nOK: ${spec.pairs.length} pairs (${exempted.length} base-map exempt), ${spec.derived.length} derived tones, ${MD3_KEYS.length} MD3 keys`);
