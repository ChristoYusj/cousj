// U3 · Road (chosen Wed 7 Oct 2026, S0-51): the USJ letters, unaltered, with a car driving on the banyan's taupe
// ground line laid over them. USJ's colours only. The letters are USJ's public logo images (outside the repo; on the
// canvas they are uploaded assets), so this module takes the two image hrefs from its caller.
import { maskShape } from './marks.mjs';

// Token values (S0-54): navy = color.ref.usj.blue #232C69, taupe = the charte taupe #A49382; our car and road use them.
// The 150-years logo file (the icon's letters) prints #212D6A and #A49484, within a hair of the tokens (ΔE76 < 1.5);
// the French logo prints #0A1A72; the splash shows it alone since S0-57, so nothing is ever drawn on it. Burgundy is the tail-light only.
export const NAVY = '#232C69', TAUPE = '#A49382', RED = '#AB1D38', WHITE = '#FFFFFF';

// A compact hatchback, side view facing right, 120 x 48 box (wheel bottoms at y 48).
const BODY = 'M8 39 L6 37.6 Q4.6 36.6 4.6 34.6 V27.6 Q4.6 24.6 6.4 22.6 L18.2 8.4 Q20.6 5.6 25 5.3 L58.6 4.7 Q64.8 4.5 69.4 8.4 L84.4 20 L104.6 23 Q113.8 24.8 115.8 30 L116.4 34.6 Q116.4 39 112.2 39 H105 A11 11 0 0 0 83 39 H35 A11 11 0 0 0 13 39 Z';
const GLASS = 'M21.4 10 Q22.8 8.4 25.6 8.2 L44.2 7.8 V19.6 H11.6 Z M47.8 7.7 L58.2 7.5 Q63 7.4 66.4 10.4 L76.8 19.6 H47.8 Z';
const MIRROR = 'M75.8 18.6 L80.4 16.8 Q81.8 16.4 81.8 17.8 V20.6 H76.8 Z';

export function car(x, y, w, c) {
  const wheel = (cx) => `<circle cx="${cx}" cy="39" r="10.4" fill="${c.glass}"/><circle cx="${cx}" cy="39" r="8.8" fill="${c.body}"/><circle cx="${cx}" cy="39" r="4.6" fill="${c.rim}"/><circle cx="${cx}" cy="39" r="1.5" fill="${c.body}"/>`;
  return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(w / 120).toFixed(4)})">
  <path d="${BODY}" fill="${c.body}"/>
  <path d="${GLASS}" fill="${c.glass}"/>
  <path d="${MIRROR}" fill="${c.body}"/>
  <path d="M46 21.6 V35.4" stroke="${c.glass}" stroke-width="1.1" stroke-linecap="round"/>
  <path d="M107.4 25.4 L114.2 27.2 Q115.4 27.6 115.2 28.8 L113.8 29 L107 27.2 Z" fill="${c.lamp}"/>
  <path d="M4.6 23.2 H8.2 V28.8 H4.4 Z" fill="${c.tail}"/>
  ${wheel(24)}${wheel(94)}</g>`;
}

// mode: 'light' (white tile, navy letters), 'dark' (navy tile, white letters), 'mono' (one tint on a tint tile:
// Android 13+ themed icon / iOS tinted preview; the system draws the monochrome layer in one colour like this).
// k scales the whole composition (Android shapes use 0.86 so the corners stay in the 66 dp safe zone).
let n = 0, P = 'u3';
// a per-board prefix keeps clip-path and filter ids unique if the canvas shows several boards in one page
export const setIdPrefix = (p) => { P = p; };
export function u3Tile(size, { href150, hrefWhite, mode = 'light', clip = 'ios', k = 1, tint = '#1F2D5C', tintBg = '#D8E2FF', label = 'CoUSJ app icon', decorative = false, shadow = false }) {
  n++;
  const LW = 72 * k, CW = 64 * k, CH = (CW * 48) / 120;
  const dark = mode === 'dark', mono = mode === 'mono';
  const bg = mono ? tintBg : dark ? NAVY : WHITE;
  const lh = dark ? (LW * 175) / 374 : (LW * 73) / 154;
  const total = CH + 6 * k + lh, top = (100 - total) / 2 - 1 * k;
  const ink = mono ? tint : dark ? WHITE : NAVY;
  const c = mono
    ? { body: tint, glass: bg, rim: tint, lamp: bg, tail: tint }
    : { body: ink, glass: bg, rim: TAUPE, lamp: TAUPE, tail: RED };
  const road = mono ? tint : TAUPE;
  const lettersImg = dark
    ? `<svg x="${(50 - LW / 2).toFixed(2)}" y="${(top + CH + 6 * k).toFixed(2)}" width="${LW.toFixed(2)}" height="${lh.toFixed(2)}" viewBox="15 13 374 175"><image href="${hrefWhite}" width="602" height="260"/></svg>`
    : `<svg x="${(50 - LW / 2).toFixed(2)}" y="${(top + CH + 6 * k).toFixed(2)}" width="${LW.toFixed(2)}" height="${lh.toFixed(2)}" viewBox="20 45 154 73"><image href="${href150}" width="400" height="155"${mono ? ` filter="url(#${P}t${n})"` : ''}/></svg>`;
  const a11y = decorative ? 'aria-hidden="true"' : `role="img" aria-label="${label}"`;
  // shadow: a drop-shadow follows the clipped shape (teardrop, circle…), unlike a box-shadow on a wrapper
  // the icon-tile elevation (tokens elevation.tile: 0 1 2 #111A5524 + 0 2 6 #111A5514), as a filter so it follows the shape
  const sh = shadow ? `; filter: drop-shadow(0px 1px 2px rgba(17,26,85,0.14)) drop-shadow(0px 2px 6px rgba(17,26,85,0.08))` : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" ${a11y} style="display: block; flex-shrink: 0${sh}"><defs><clipPath id="${P}c${n}">${maskShape(clip)}</clipPath>${mono ? `<filter id="${P}t${n}" color-interpolation-filters="sRGB"><feFlood flood-color="${tint}"/><feComposite in2="SourceAlpha" operator="in"/></filter>` : ''}</defs><g clip-path="url(#${P}c${n})"><rect width="100" height="100" fill="${bg}"/>
  <rect x="${(50 - LW / 2).toFixed(2)}" y="${(top + CH).toFixed(2)}" width="${LW.toFixed(2)}" height="${(3 * k).toFixed(2)}" fill="${road}"/>
  ${lettersImg}
  ${car(50 - CW / 2, top, CW, c)}</g></svg>`;
}
