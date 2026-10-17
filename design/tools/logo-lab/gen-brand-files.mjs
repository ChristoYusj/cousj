// S0-53 (Thu 8 Oct 2026): the repo's brand files become the fallback mark R2 (our own drawing; S0-51), because the chosen
// icon U3 uses USJ's letters and the repo receives only files USJ sends (07 §2.2). U3 replaces these on USJ's written OK
// (07 §2.3 swap procedure). The wordmark is one colour: navy, or white on navy (no teal "Co" since S0-51).
// S0-54 audit fixes: token colours (navy #232C69, taupe #A49382); the wordmark read from the live file (not retired/);
// lockups centre the wordmark on the mark; the marks for dark grounds have truly transparent cut-outs; mask ids are
// unique per file so two files inlined into one page never share a mask.
// S0-55 (Thu 8 Oct 2026, second audit): the mark for dark grounds is named cousj-mark-on-dark.svg like its siblings (it was
// cousj-mark-light.svg); the dark lockup draws the glyph at 0.86 of its 100 box, as the light lockup does, so swapping
// the two lockups never changes the mark's size beside the same wordmark.
// S0-57 (Thu 8 Oct 2026): no splash file any more (the splash is USJ's logo alone, plain white in builds until USJ sends it).
//   node gen-brand-files.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { roadC, maskShape } from './marks.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const BRAND = join(here, '..', '..', 'brand');
const NAVY = '#232C69', NAVY_DARK = '#111A55', TAUPE = '#A49382', WHITE = '#FFFFFF';
const XMLNS = 'xmlns="http://www.w3.org/2000/svg"';

// the outlined Inter ExtraBold wordmark (its two paths: "Co", "USJ"); this script rewrites the file with the same paths
const wm = readFileSync(join(BRAND, 'cousj-wordmark.svg'), 'utf8');
const [coD, usjD] = [...wm.matchAll(/<path[^>]* d="([^"]*)"/g)].map((m) => m[1]);
if (!coD || !usjD) throw new Error('cousj-wordmark.svg must hold the two wordmark paths');

// R2's glyph in its 100 box, scaled into a box of k of the tile (as on the Logo board: 0.86)
const glyph = (pal, k = 0.86) => `<g transform="translate(${(1 - k) * 50} ${(1 - k) * 50}) scale(${k})">${roadC(pal)}</g>`;
const LIGHT = { main: NAVY, accent: TAUPE, knock: WHITE, ink: WHITE };            // on white: navy pin, taupe road
const DARKER = { main: WHITE, accent: TAUPE, knock: NAVY_DARK, ink: NAVY_DARK };  // the iOS dark icon
const CUT = { main: '#FFFFFF', accent: '#FFFFFF', knock: '#000000', ink: '#000000' }; // mask: shapes in, cut-outs out

// one colour with real cut-outs (the ring hole, the pin's gap and the cap are transparent), as themed icons need
const masked = (id, color, box, inner) => `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${box}" height="${box}"><rect width="${box}" height="${box}" fill="#000000"/>${inner}</mask></defs><rect width="${box}" height="${box}" fill="${color}" mask="url(#${id})"/>`;
// two colours (white pin, taupe road) with transparent cut-outs, for any dark ground
const onDark = (id, k = 1, box = 100) => `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${box}" height="${box}"><rect width="${box}" height="${box}" fill="#000000"/>${glyph(CUT, k)}</mask></defs><g mask="url(#${id})">${glyph({ main: WHITE, accent: TAUPE, knock: '#000000', ink: '#000000' }, k)}</g>`;
// the wordmark beside a 100-unit mark: cap height 74.7 font units x 0.76 = 56.8, centred on y 50 (baseline 78.4)
const word = (fill) => `<g transform="translate(124 78.4) scale(0.76)"><path d="${coD}" fill="${fill}" fill-rule="evenodd"/><path d="${usjD}" fill="${fill}" fill-rule="evenodd"/></g>`;
const svg = (vb, body, label) => `<svg ${XMLNS} viewBox="${vb}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body}</svg>\n`;
const files = {
  // the mark: the icon as a white rounded tile (Apple-like corners), for light grounds
  'cousj-mark.svg': svg('0 0 100 100', `<defs><clipPath id="mark-tile">${maskShape('ios')}</clipPath></defs><g clip-path="url(#mark-tile)"><rect width="100" height="100" fill="${WHITE}"/>${glyph(LIGHT)}</g>`, 'CoUSJ'),
  // the glyph alone for navy or other dark grounds (white pin, taupe road, transparent cut-outs, no background)
  'cousj-mark-on-dark.svg': svg('0 0 100 100', onDark('mark-on-dark-cut'), 'CoUSJ'),
  'cousj-wordmark.svg': svg('2 -76 315 79', `<path d="${coD}" fill="${NAVY}" fill-rule="evenodd"/><path d="${usjD}" fill="${NAVY}" fill-rule="evenodd"/>`, 'CoUSJ'),
  'cousj-wordmark-on-dark.svg': svg('2 -76 315 79', `<path d="${coD}" fill="${WHITE}" fill-rule="evenodd"/><path d="${usjD}" fill="${WHITE}" fill-rule="evenodd"/>`, 'CoUSJ'),
  'cousj-wordmark-mono.svg': svg('2 -76 315 79', `<path d="${coD}" fill="${NAVY}" fill-rule="evenodd"/><path d="${usjD}" fill="${NAVY}" fill-rule="evenodd"/>`, 'CoUSJ'),
  // lockups: icon (100 units) + 24 gap + the wordmark, centred on the icon
  'cousj-lockup.svg': svg('0 0 382 100', `<defs><clipPath id="lockup-tile">${maskShape('ios')}</clipPath></defs><g clip-path="url(#lockup-tile)"><rect width="100" height="100" fill="${WHITE}"/>${glyph(LIGHT)}</g>${word(NAVY)}`, 'CoUSJ'),
  'cousj-lockup-on-dark.svg': svg('0 0 382 100', `${onDark('lockup-dark-cut', 0.86)}${word(WHITE)}`, 'CoUSJ'),
  // no splash file: since S0-57 (Thu 8 Oct 2026) the splash is USJ's logo alone, and plain white until USJ sends it;
  // the old R2 splash mark is in brand/retired/r2-splash-mark.svg
  // app icons (07 §7.2): iOS full bleed, no corners; Android adaptive foreground inside the 66/108 safe zone
  'app-icon/ios-light.svg': svg('0 0 100 100', `<rect width="100" height="100" fill="${WHITE}"/>${glyph(LIGHT)}`, 'CoUSJ app icon'),
  'app-icon/ios-dark.svg': svg('0 0 100 100', `<rect width="100" height="100" fill="${NAVY_DARK}"/>${glyph(DARKER)}`, 'CoUSJ app icon, dark'),
  'app-icon/ios-tinted.svg': svg('0 0 100 100', masked('tinted-cut', '#E6E6E6', 100, glyph(CUT)), 'CoUSJ app icon, tinted'),
  'app-icon/android-background.svg': svg('0 0 108 108', `<rect width="108" height="108" fill="${WHITE}"/>`, ''),
  'app-icon/android-foreground.svg': svg('0 0 108 108', `<g transform="translate(21 21) scale(0.66)">${roadC(LIGHT)}</g>`, 'CoUSJ'),
  'app-icon/android-monochrome.svg': svg('0 0 108 108', masked('mono-cut', '#000000', 108, `<g transform="translate(21 21) scale(0.66)">${roadC(CUT)}</g>`), 'CoUSJ'),
};
for (const [name, content] of Object.entries(files)) writeFileSync(join(BRAND, name), content);
console.log('wrote', Object.keys(files).length, 'brand files (R2 fallback; wordmarks navy/white)');
