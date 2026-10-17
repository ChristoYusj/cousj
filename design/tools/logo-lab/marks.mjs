// CoUSJ logo lab (Step 0, section 2, logo sub-section, Wed 7 Oct 2026).
// Each direction is a glyph drawn in a 100 x 100 box that stays inside the inscribed circle (r 50), so it survives
// every Android launcher mask (66 dp safe zone) and Apple's rounded square. A glyph takes a palette:
//   main   the big shapes (white on navy)       accent  the one colour detail (sky on navy)
//   knock  the cut-outs (= the tile colour)     ink     small details drawn on `main` (navy)
// Monochrome (Android 13+ themed icon, iOS tinted) = the same glyph with main = accent = ink-less tint, so every
// shape must still read as one silhouette: the details that matter are cut-outs, never colour alone.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const BRAND = join(here, '..', '..', 'brand');

let clipN = 0;
export const NAVY = '#232C69', SKY = '#03D2FC', WHITE = '#FFFFFF', NAVY_DARK = '#111A55';

// The map's campus teardrop (07 §5.3, map-lab TEAR): 30 x 40, head centre (15, 15.5), r 12.5, tip (15, 39).
const TEAR = 'M15 39C13.6 39 2.5 26 2.5 15.5a12.5 12.5 0 0 1 25 0C27.5 26 16.4 39 15 39z';
// Our own mortarboard (not the MDI "school" glyph, so the mark is drawn by us): a flattened diamond board, the
// skull cap under it and a tassel off the board's centre. Centre (0, 0), about 24 wide.
const cap = (fill, { tassel = true, tw = 1.9 } = {}) => `
  <path d="M-12 -1.2 L0 -6.6 L12 -1.2 L0 4.2 Z" fill="${fill}"/>
  <path d="M-6.6 1.6 V6.4 Q0 10.2 6.6 6.4 V1.6 L0 4.6 Z" fill="${fill}"/>
  ${tassel ? `<path d="M0 -1.2 L9.6 1.8 V7.6" fill="none" stroke="${fill}" stroke-width="${tw}" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="8.3" y="7" width="2.6" height="3.6" rx="1.1" fill="${fill}"/>` : ''}`;

// A · Road to campus: a ride leaves a ring (where you are), picks someone up on the way, and climbs into the
// campus pin: the same pin the map draws on every screen.
export function roadToCampus({ main, accent, knock, ink, pickup = true }) {
  const s = 1.38, hx = 64, hy = 31;                          // pin head centre in the 100 box
  const tx = hx - 15 * s, ty = hy - 15.5 * s;                // translate for the TEAR path
  const tipY = ty + 39 * s;                                  // ~ 63.4
  const route = `M21 79 C38 79 44 79 50 76 C59 71.5 ${hx} 70 ${hx} ${tipY - 2}`;
  return `
  <path d="${route}" fill="none" stroke="${accent}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  ${pickup ? `<circle cx="47.5" cy="77.3" r="4.6" fill="${main}" stroke="${knock}" stroke-width="2.4"/>` : ''}
  <circle cx="21" cy="79" r="7.6" fill="${knock}" stroke="${main}" stroke-width="5"/>
  <path d="${TEAR}" transform="translate(${tx} ${ty}) scale(${s})" fill="${main}" stroke="${knock}" stroke-width="${2.2 / s}"/>
  <g transform="translate(${hx} ${hy + 0.6}) scale(1.02)">${cap(ink)}</g>`;
}

// B · Graduation car: the student's idea, drawn as one flat silhouette, side view, facing the way we read.
export function gradCar({ main, accent, knock, ink }) {
  const body = 'M13 66 V59 Q13 53.5 18.5 53 L24.5 52.4 L33 40.6 Q35 38 38.4 38 H57.6 Q61 38 63.4 40.6 L73.6 51.4 L84.6 53.8 Q90.5 55.2 90.5 61.4 V66 Q90.5 70.5 86 70.5 H17.5 Q13 70.5 13 66 Z';
  const win = 'M37.6 42 H47 V50.6 H31.8 L36 43.6 Q36.6 42 37.6 42 Z M50.4 42 H57 Q58.6 42 59.6 43.2 L66.6 50.6 H50.4 Z';
  const wheel = (x) => `<circle cx="${x}" cy="70.5" r="10.6" fill="${knock}"/><circle cx="${x}" cy="70.5" r="7.6" fill="${main}"/><circle cx="${x}" cy="70.5" r="2.9" fill="${knock}"/>`;
  return `
  <path d="${body}" fill="${main}"/>
  <path d="${win}" fill="${knock}"/>
  <rect x="84.2" y="57" width="5.2" height="3.4" rx="1.6" fill="${accent}"/>
  ${wheel(30)}${wheel(73)}
  <g transform="translate(48.4 27.6) scale(1.5)">${cap(accent, { tw: 1.6 })}</g>`;
}

// A2 · Road to campus, "C" road: the ride leaves the ring at the top, swings round the left like the C of CoUSJ,
// runs along the bottom and stops under the campus pin, whose round head stands where the o would be.
export function roadC({ main, accent, knock, ink }) {
  const cx = 42.5, cy = 50, R = 25, a0 = (-62 * Math.PI) / 180; // C centre, centre-line radius, start angle
  const x1 = cx + R * Math.cos(a0), y1 = cy + R * Math.sin(a0); // top terminal (start ring)
  const s = 1.08, hx = 75.5, tipY = cy + R;                    // pin: head r = 13.5, tip on the flat bottom road
  const tx = hx - 15 * s, ty = tipY - 39 * s;
  const f = (n) => n.toFixed(2);
  // round the left (208 degrees, counter-clockwise), then straight along the bottom to the pin's tip
  const route = `M${f(x1)} ${f(y1)} A${R} ${R} 0 1 0 ${cx} ${tipY} H${hx - 5}`;
  return `
  <path d="${route}" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${f(x1)}" cy="${f(y1)}" r="7" fill="${knock}" stroke="${main}" stroke-width="4.6"/>
  <path d="${TEAR}" transform="translate(${tx} ${ty}) scale(${s})" fill="${main}" stroke="${knock}" stroke-width="${2.4 / s}"/>
  <g transform="translate(${hx} ${ty + 15.5 * s + 0.5}) scale(0.86)">${cap(ink)}</g>`;
}

// B2 · Graduation car, rounder: a small friendly hatchback (a student car, not a taxi) wearing the cap at an angle.
export function gradCar2({ main, accent, knock, ink }) {
  const body = 'M13.5 66 V57 Q13.5 50.6 19.6 49.6 L27.4 48.2 Q32.6 36.2 44.6 36.2 H55.4 Q63.8 36.2 69.8 46.2 L81.6 48.8 Q90 50.8 90 58.6 V66 Q90 70.5 85.5 70.5 H18 Q13.5 70.5 13.5 66 Z';
  const win = 'M31.4 47.6 Q35.4 40.4 44 40.4 H48.2 V47.6 Z M51.8 40.4 H55.6 Q61.6 40.4 65.8 47.6 H51.8 Z';
  const wheel = (x) => `<circle cx="${x}" cy="70.5" r="10.4" fill="${knock}"/><circle cx="${x}" cy="70.5" r="7.4" fill="${main}"/><circle cx="${x}" cy="70.5" r="2.8" fill="${knock}"/>`;
  return `
  <path d="${body}" fill="${main}"/>
  <path d="${win}" fill="${knock}"/>
  <rect x="83.6" y="54.2" width="5.4" height="3.4" rx="1.6" fill="${accent}"/>
  ${wheel(30.5)}${wheel(72.5)}
  <g transform="translate(50.5 26.4) rotate(-9) scale(1.48)">${cap(accent, { tw: 1.6 })}</g>`;
}

// A3 · Road to campus, one road (round 2, after the critique of Wed 7 Oct 2026): a single stroke leaves the start
// ring, swings round as the C, runs along the bottom and loops up into the pin's outline, so one road draws both
// the C and the o-shaped pin. Careem's pre-2016 mark put a pin inside a C; ours has no separate pin at all.
// opts: sw stroke width, ring 'sky' | 'white' | 'none', road 'sky' | 'white', gap true = the loop stops short of
// the road instead of crossing it (no lump at the tip).
// A4 · the same road, but the pin is a drawn outline (outer teardrop minus inner teardrop) whose sharp tip stands on
// the road's bottom edge; the road runs into the pin's solid lower part, so it still reads as one line.
export function roadPin({ main, accent, knock }, { sw = 11, ring = 'sky', a0deg = -70, px = 74, ri = 7 } = {}) {
  const f = (n) => n.toFixed(2);
  const cx = 40, cy = 50, R = 25;
  const a0 = (a0deg * Math.PI) / 180, x1 = cx + R * Math.cos(a0), y1 = cy + R * Math.sin(a0);
  const roadY = cy + R, ro = 12.5 + sw / 2;                  // outer head radius = the road's centre radius + half
  const hy = roadY + sw / 2 + 0.8 - 1.88 * ro;                // outer tip just past the road's bottom edge
  const tear = (r) => `M${px} ${f(hy + 1.88 * r)} C${f(px - 0.112 * r)} ${f(hy + 1.88 * r)} ${f(px - r)} ${f(hy + 0.84 * r)} ${px - r} ${f(hy)} A${r} ${r} 0 0 1 ${px + r} ${f(hy)} C${px + r} ${f(hy + 0.84 * r)} ${f(px + 0.112 * r)} ${f(hy + 1.88 * r)} ${px} ${f(hy + 1.88 * r)} Z`;
  const d = `M${f(x1)} ${f(y1)} A${R} ${R} 0 1 0 ${cx} ${roadY} H${px}`;
  const ringR = sw * 0.72, ringW = sw * 0.62, ringCol = ring === 'white' ? main : accent;
  return `
  <path d="${d}" fill="none" stroke="${accent}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${tear(ro)} ${tear(ri)}" fill="${accent}" fill-rule="evenodd"/>
  ${ring === 'none' ? '' : `<circle cx="${f(x1)}" cy="${f(y1)}" r="${f(ringR)}" fill="${knock}" stroke="${ringCol}" stroke-width="${f(ringW)}"/>`}`;
}

export function roadLine({ main, accent, knock }, { sw = 10, ring = 'sky', road = 'sky', gap = false, a0deg = -70 } = {}) {
  const f = (n) => n.toFixed(2);
  const cx = 40, cy = 50, R = 25;
  const a0 = (a0deg * Math.PI) / 180, x1 = cx + R * Math.cos(a0), y1 = cy + R * Math.sin(a0);
  const px = 74, r = 12.5, hy = 51.5, tipY = cy + R;        // pin loop: head centre (px, hy), tip (px, 75)
  const k = r * 0.84;                                         // TEAR's side-curve control height (10.5 / 12.5)
  const roadCol = road === 'white' ? main : accent;
  // left side, from the head back down towards the tip; with a gap it stops at t = 0.62 of the cubic
  const L = [[px - r, hy], [px - r, hy + k], [px - 1.4, tipY], [px, tipY]];
  const at = (t) => {
    const u = 1 - t, b = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [0, 1].map((i) => b.reduce((s, w, j) => s + w * L[j][i], 0));
  };
  const split = (t) => {                                      // de Casteljau: first part of L up to t
    const lerp = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const a = lerp(L[0], L[1]), b = lerp(L[1], L[2]), c = lerp(L[2], L[3]), d = lerp(a, b), e = lerp(b, c), g = lerp(d, e);
    return `C${f(a[0])} ${f(a[1])} ${f(d[0])} ${f(d[1])} ${f(g[0])} ${f(g[1])}`;
  };
  const left = gap ? split(0.6) : `C${f(L[1][0])} ${f(L[1][1])} ${f(L[2][0])} ${f(L[2][1])} ${px} ${tipY}`;
  const d = `M${f(x1)} ${f(y1)} A${R} ${R} 0 1 0 ${cx} ${tipY} H${px} C${px + 1.4} ${tipY} ${px + r} ${f(hy + k)} ${px + r} ${hy} A${r} ${r} 0 0 0 ${px - r} ${hy} ${left}`;
  const ringR = sw * 0.72, ringW = sw * 0.62;
  const ringCol = ring === 'white' ? main : accent;
  return `
  <path d="${d}" fill="none" stroke="${roadCol}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
  ${ring === 'none' ? '' : `<circle cx="${f(x1)}" cy="${f(y1)}" r="${f(ringR)}" fill="${knock}" stroke="${ringCol}" stroke-width="${f(ringW)}"/>`}`;
}

// B3 · Graduation car, round 2: one window band, solid wheels, no lamp; the cap sits level-ish with a real gap
// above the roof (a knock outline), and the tassel hangs plumb.
export function gradCar3({ main, accent, knock }) {
  const body = 'M13.5 66 V57 Q13.5 50.6 19.6 49.6 L27.4 48.2 Q32.6 36.2 44.6 36.2 H55.4 Q63.8 36.2 69.8 46.2 L81.6 48.8 Q90 50.8 90 58.6 V66 Q90 70.5 85.5 70.5 H18 Q13.5 70.5 13.5 66 Z';
  const win = 'M31.4 47.6 Q35.4 40.4 44 40.4 H55.6 Q61.6 40.4 65.8 47.6 Z';
  const wheel = (x) => `<circle cx="${x}" cy="70.5" r="10.6" fill="${knock}"/><circle cx="${x}" cy="70.5" r="7.6" fill="${main}"/>`;
  const capShapes = (fill, stroke = 'none', w = 0) => `
    <path d="M-12 -1.2 L0 -6.6 L12 -1.2 L0 4.2 Z" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/>
    <path d="M-6.6 1.6 V6.4 Q0 10.2 6.6 6.4 V1.6 L0 4.6 Z" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const t = 'translate(50 25.4) rotate(-6) scale(1.34)';
  // tassel: from the board's centre to its right point, then straight down (drawn unrotated, in the 100 box)
  const rp = [50 + 12 * 1.34 * Math.cos(-6 * Math.PI / 180) - (-1.2) * 1.34 * Math.sin(-6 * Math.PI / 180), 25.4 + 12 * 1.34 * Math.sin(-6 * Math.PI / 180) + (-1.2) * 1.34 * Math.cos(-6 * Math.PI / 180)];
  return `
  <path d="${body}" fill="${main}"/>
  <path d="${win}" fill="${knock}"/>
  ${wheel(30.5)}${wheel(72.5)}
  <g transform="${t}">${capShapes(knock, knock, 3)}</g>
  <g transform="${t}">${capShapes(accent)}</g>
  <path d="M50 24 L${rp[0].toFixed(2)} ${rp[1].toFixed(2)} V${(rp[1] + 9).toFixed(2)}" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// C2 · "Co" monogram, round 2: the C from the wordmark, a drawn round o (a ring, no dot) with a wider gap.
export function monogram2({ main, accent }) {
  const s = 0.6;
  return `
  <g transform="translate(50 51) scale(${s}) translate(-69.4 36.4)">
    <path d="${cSub}" fill="${main}"/>
    <circle cx="108" cy="-27.1" r="${(56.3 / 2 - 9.6).toFixed(2)}" fill="none" stroke="${accent}" stroke-width="19.2"/>
  </g>`;
}

// C · "Co" monogram: the wordmark's own Inter ExtraBold "Co" (outlined), the o drawn as a place ring with a dot.
const wm = readFileSync(join(BRAND, 'cousj-wordmark.svg'), 'utf8');
const coPath = [...wm.matchAll(/<path[^>]* d="([^"]*)"/g)][0][1];  // C, o outer, o counter
const [cSub] = coPath.split(/(?=M)/);
export function monogram({ main, accent, knock, dot = true }) {
  // "Co" box in font units: x 4..129.2, y -73.7..1 -> centre (66.6, -36.4)
  const s = 0.6;
  const oSubs = coPath.split(/(?=M)/).slice(1).join('');
  return `
  <g transform="translate(50 51) scale(${s}) translate(-66.6 36.4)">
    <path d="${cSub}" fill="${main}"/>
    <path d="${oSubs}" fill="${accent}" fill-rule="evenodd"/>
    ${dot ? `<circle cx="101.8" cy="-27.1" r="6.4" fill="${main}"/>` : ''}
  </g>`;
}

// Today's mark, for comparison only: Converge (07 §7.1 A), redrawn from cousj-mark.svg into the 100 box.
export function converge({ main, accent, knock }) {
  const accent2 = accent === SKY ? '#00A39E' : accent;       // today's teal second route; one tint when themed
  return `<g transform="translate(50 54) scale(0.95) translate(-60 -54)">
  <path d="M90 88 C90 72 72 70 72 50" stroke="${accent2}" stroke-width="12" fill="none" stroke-linecap="round"/>
  <path d="M30 88 C30 64 72 72 72 50" stroke="${accent}" stroke-width="12" fill="none" stroke-linecap="round"/>
  <rect x="58" y="18" width="28" height="28" rx="6" fill="${main}"/>
  <circle cx="30" cy="90" r="9" fill="${main}"/><circle cx="90" cy="90" r="9" fill="${main}"/></g>`;
}

// Round 2 (after the three-critic review, Wed 7 Oct 2026): A = one road into an outlined pin (sky ring, stroke 11),
// B = the car with a separated cap, C = the monogram with a drawn o. Round 1 functions stay above for the record.
export const ROAD = { sw: 11, ring: 'sky', a0deg: -70, px: 74, ri: 7 };
export const DIRECTIONS = [
  { key: 'a', name: 'Road to campus', fn: (p) => roadPin(p, ROAD), scale: 0.86 },
  { key: 'b', name: 'Graduation car', fn: gradCar3, scale: 0.86 },
  { key: 'c', name: 'Co monogram', fn: monogram2, scale: 0.86 },
];

export const palettes = {
  icon: { bg: NAVY, main: WHITE, accent: SKY, knock: NAVY, ink: NAVY },
  dark: { bg: NAVY_DARK, main: WHITE, accent: SKY, knock: NAVY_DARK, ink: NAVY_DARK },
  // Android 13+ themed icon example (Material You tint from a blue wallpaper): glyph in the dark tone on the light one
  themedLight: { bg: '#D8E2FF', main: '#1F2D5C', accent: '#1F2D5C', knock: '#D8E2FF', ink: '#D8E2FF' },
  themedDark: { bg: '#1F2D5C', main: '#D8E2FF', accent: '#D8E2FF', knock: '#1F2D5C', ink: '#1F2D5C' },
};

// One icon as an <svg>: `visible` is the shown tile (72 dp of the 108 dp adaptive canvas); `clip` a mask shape.
export function iconSvg(dir, pal, size, clip = 'ios', title = '') {
  const id = `clip${++clipN}`;
  const k = dir.scale;                                       // glyph box width as a share of the tile
  const off = (1 - k) * 50;
  const shapes = {
    ios: `<path d="${squircle(100, 4.6)}"/>`,                // Apple-like continuous rounded square
    circle: '<circle cx="50" cy="50" r="50"/>',
    squircle: `<path d="${squircle(100, 3)}"/>`,
    rounded: '<rect width="100" height="100" rx="18"/>',
    teardrop: '<path d="M50 0 H82 Q100 0 100 18 V50 A50 50 0 0 1 50 100 A50 50 0 0 1 0 50 A50 50 0 0 1 50 0 Z"/>',
    square: '<rect width="100" height="100"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${(title || dir.name).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" style="display: block; flex-shrink: 0"><defs><clipPath id="${id}">${shapes[clip]}</clipPath></defs><g clip-path="url(#${id})"><rect width="100" height="100" fill="${pal.bg}"/><g transform="translate(${off} ${off}) scale(${k})">${dir.fn(pal)}</g></g></svg>`;
}

// the same mask shapes for callers that draw their own tile content (the U3 board)
export function maskShape(clip) {
  return {
    ios: `<path d="${squircle(100, 4.6)}"/>`,
    circle: '<circle cx="50" cy="50" r="50"/>',
    squircle: `<path d="${squircle(100, 3)}"/>`,
    rounded: '<rect width="100" height="100" rx="18"/>',
    teardrop: '<path d="M50 0 H82 Q100 0 100 18 V50 A50 50 0 0 1 50 100 A50 50 0 0 1 0 50 A50 50 0 0 1 50 0 Z"/>',
    square: '<rect width="100" height="100"/>',
  }[clip];
}

// superellipse |x|^n + |y|^n = 1 in a w x w box (n 4.6 ~ Apple's continuous corners at icon scale, n 3 = Android squircle)
function squircle(w, n) {
  const r = w / 2, pts = [];
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    pts.push(`${(r + r * Math.sign(c) * Math.abs(c) ** (2 / n)).toFixed(2)} ${(r + r * Math.sign(s) * Math.abs(s) ** (2 / n)).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}
