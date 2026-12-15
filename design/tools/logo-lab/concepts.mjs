// Round 3 clarification sheet (Wed 7 Oct 2026): the two earlier "Road to campus" versions, and the student's idea
// "the USJ logo with a car on top" as quick concepts. The USJ logo is USJ's public file, unaltered, read from the
// design scratch folder outside the repo (07 §2.2: no USJ logo file is committed); this sheet is a local preview only.
// node concepts.mjs -> <scratch>/preview/logo-concepts.html
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { palettes, iconSvg, roadToCampus, roadC, NAVY, SKY, WHITE } from './marks.mjs';

const SCR = process.env.COUSJ_SCRATCH ?? join(homedir(), 'AppData', 'Local', 'cousj-design').replaceAll('\\', '/');
const LOGO = `file:///${SCR}/upload/usj-logo-white-en.png`;   // 602 x 260, white on transparent
const OUT = `${SCR}/preview/logo-concepts.html`;

// crops of the public logo, as nested <svg> viewports onto the unaltered image (no pixel is changed)
const square = (x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${w * 172 / 171}" viewBox="401 16 171 172"><image href="${LOGO}" width="602" height="260"/></svg>`;
const letters = (x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${w * 175 / 374}" viewBox="15 13 374 175"><image href="${LOGO}" width="602" height="260"/></svg>`;

// a plain small car, side view, facing right, 60 x 30 box (wheels' bottoms at y 30)
const car = (x, y, s, fill = WHITE, knock = NAVY) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M2 22 V15.5 Q2 12.4 5.2 11.8 L12.4 10.6 L17.4 3.2 Q18.6 1.5 20.8 1.5 H37.6 Q39.8 1.5 41.2 3.1 L47.2 10.2 L54.8 11.7 Q58 12.4 58 15.6 V22 Q58 24.4 55.6 24.4 H4.4 Q2 24.4 2 22 Z" fill="${fill}"/>
  <path d="M20.2 4.6 H37.4 L42.6 10.4 H15.6 Z" fill="${knock}"/>
  <circle cx="15.5" cy="24.4" r="6.6" fill="${knock}"/><circle cx="15.5" cy="24.4" r="4.6" fill="${fill}"/>
  <circle cx="45" cy="24.4" r="6.6" fill="${knock}"/><circle cx="45" cy="24.4" r="4.6" fill="${fill}"/></g>`;

const tileSvg = (inner, size) => `<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="display: block; flex-shrink: 0"><defs><clipPath id="t${size}${inner.length}"><rect width="100" height="100" rx="22.5"/></clipPath></defs><g clip-path="url(#t${size}${inner.length})"><rect width="100" height="100" fill="${NAVY}"/>${inner}</g></svg>`;

const U = [
  { key: 'U1', name: 'The USJ square, a car driving on its top edge', inner: `${square(22, 34, 56)}${car(31, 14.6, 0.63)}` },
  { key: 'U2', name: 'The USJ square with a car badge in the corner', inner: `${square(14, 12, 64)}<circle cx="74" cy="74" r="20" fill="${NAVY}"/><circle cx="74" cy="74" r="16.5" fill="${SKY}"/>${car(62.3, 66.4, 0.39, WHITE, SKY)}` },
  { key: 'U3', name: 'The USJ letters with a car on top', inner: `${letters(14, 44, 72)}${car(33, 24.2, 0.57)}` },
];
const R = [
  { key: 'R1', name: 'First sketch: ring, road and a white pin with the cap', d: { name: 'R1', fn: roadToCampus, scale: 0.80 } },
  { key: 'R2', name: 'First board: the C road and a white pin with the cap', d: { name: 'R2', fn: roadC, scale: 0.86 } },
];

const cell = (k, name, big, s60, s29) => `<div style="display: flex; flex-direction: column; gap: 12px; width: 300px">
  <div style="display: flex; align-items: center; gap: 10px"><span style="min-width: 40px; height: 32px; padding: 0 8px; box-sizing: border-box; border-radius: 10px; background: ${NAVY}; color: #fff; font: 800 15px Inter, sans-serif; display: flex; align-items: center; justify-content: center">${k}</span><span style="font: 600 14px/19px Inter, sans-serif; color: #1B1B21">${name}</span></div>
  ${big}<div style="display: flex; align-items: flex-end; gap: 18px">${s60}${s29}</div></div>`;

const html = `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@600;800&display=swap" rel="stylesheet">
<body style="margin: 0; padding: 32px; background: #F6F7FB; font-family: Inter, sans-serif">
<p style="margin: 0 0 6px; font: 800 26px Inter; color: ${NAVY}">Which "first version" did you mean?</p>
<div style="display: flex; gap: 40px; margin-bottom: 40px">${R.map((r) => cell(r.key, r.name, iconSvg(r.d, palettes.icon, 220, 'ios'), iconSvg(r.d, palettes.icon, 60, 'ios'), iconSvg(r.d, palettes.icon, 29, 'ios'))).join('')}</div>
<p style="margin: 0 0 6px; font: 800 26px Inter; color: ${NAVY}">The USJ logo with a car: quick concepts (need USJ's written OK)</p>
<div style="display: flex; gap: 40px">${U.map((u) => cell(u.key, u.name, tileSvg(u.inner, 220), tileSvg(u.inner, 60), tileSvg(u.inner, 29))).join('')}</div>
</body>`;
writeFileSync(OUT, html);
console.log('wrote', OUT);
