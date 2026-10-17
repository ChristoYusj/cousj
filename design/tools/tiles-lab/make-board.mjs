// Icon tiles options (Step 0, section 2, sub-section "icon tiles", Wed 7 Oct 2026; S0-49 (2)):
//   node make-board.mjs -> design/canvas-src/S2-IconTiles.src.html (static; <i-con> is inlined by canvas-build)
// The student asked for "the usual USJ blue" instead of the teal tiles. Three navy treatments, each shown in the
// same Android phone context (a card and three list rows) and on a strip of catalogue icons.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S2-IconTiles.src.html');
const H = Number(process.env.BOARD_H || 1117);   // the measured height (measure.sh S2-IconTiles 1440)

const NAVY = '#232C69', INK = '#1B1B21', MUTED = '#46464F', LINE = '#E3E4EC', BG = '#F6F7FB';
const ROBOTO = "Roboto, 'Noto Sans', Arial, sans-serif";

// WCAG relative luminance contrast
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const OPTIONS = [
  { key: 'D1', name: 'White tile, thin outline', tile: '#FFFFFF', glyph: NAVY, border: '1px solid #DCDCE6',
    says: 'Your navy on white, kept as a tile: a hairline grey edge (the outline token) gives it shape on white cards and on the grey page. Crisp and quiet.',
    tokens: 'tile <code>surface</code> #FFFFFF with a 1 dp <code>outlineVariant</code> #DCDCE6 edge, glyph <code>secondary</code> #232C69' },
  { key: 'D2', name: 'White tile, soft shadow', tile: '#FFFFFF', glyph: NAVY, shadow: '0px 1px 2px rgba(17,26,85,0.14), 0px 2px 6px rgba(17,26,85,0.08)', rec: true,
    says: "Chosen (S0-52): the tile floats slightly, friendlier than an outline. Its shadow is tighter than a card's (elevation.tile), so a list of rows stays calm.",
    tokens: 'tile <code>ext.iconTile</code> #FFFFFF lifted by <code>elevation.tile</code>, glyph <code>ext.onIconTile</code> #232C69' },
  { key: 'D3', name: 'No tile, navy icon only', tile: 'transparent', glyph: NAVY,
    says: 'What a white tile on a white card really looks like: just the navy icon, in the slot a tile would take. The most minimal.',
    tokens: "no tile; glyph <code>secondary</code> #232C69 on the card's <code>surface</code> #FFFFFF" },
];

const tile = (o, icon, size = 48, r = 14, glyph = 24) => `<span style="width: ${size}px; height: ${size}px; box-sizing: border-box; flex-shrink: 0; border-radius: ${r}px; background: ${o.tile};${o.border ? ` border: ${o.border};` : ''}${o.shadow ? ` box-shadow: ${o.shadow};` : ''} display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="${glyph}" color="${o.glyph}"></i-con></span>`;

function phone(o) {
  const row = (icon, title, sub) => `<div style="display: flex; align-items: center; gap: 14px; padding: 12px 16px; background: #FFFFFF">
  ${tile(o, icon, 44, 14, 24)}
  <div style="flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0"><span style="font-family: ${ROBOTO}; font-size: 16px; line-height: 22px; font-weight: 500; color: ${INK}">${title}</span><span style="font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</span></div>
  <i-con name="chevron-right" size="24" color="#767680"></i-con></div>`;
  return `<div style="width: 360px; border-radius: 28px; overflow: hidden; background: ${BG}; box-shadow: 0px 1px 2px rgba(17,26,85,0.10), 0px 6px 20px rgba(17,26,85,0.08); display: flex; flex-direction: column">
<div style="padding: 20px 16px 8px; display: flex; flex-direction: column; gap: 14px">
<div style="display: flex; gap: 14px; align-items: center; padding: 16px; border-radius: 16px; background: #FFFFFF; box-shadow: 0px 1px 3px rgba(17,26,85,0.08)">
${tile(o, 'car-outline')}
<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-family: ${ROBOTO}; font-size: 18px; line-height: 24px; font-weight: 500; color: ${NAVY}">Offer a ride</span><span style="font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; color: ${MUTED}">Drive and share the cost</span></div>
</div>
<span style="font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; color: ${MUTED}; padding: 6px 4px 0">To answer</span>
</div>
<div style="display: flex; flex-direction: column; gap: 1px; background: ${LINE}; margin: 0 16px; border-radius: 16px; overflow: hidden">
${row('account-plus-outline', 'Rana Saad invited you', 'Wed 7 Oct · leaves 07:15')}
</div>
<span style="font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; color: ${MUTED}; padding: 18px 20px 8px">Settings</span>
<div style="display: flex; flex-direction: column; gap: 1px; background: ${LINE}; margin: 0 16px 20px; border-radius: 16px; overflow: hidden">
${row('shield-lock-outline', 'Privacy', 'Who sees what')}
${row('bell-outline', 'Notifications', 'Trips, requests, messages')}
</div>
</div>`;
}

// seven 44 dp tiles fill the 360 dp phone width in one row (7 x 44 + 6 x 8 = 356); the S0-52 sizes: 24 dp glyph, radius 14
const STRIP = ['home-outline', 'calendar-outline', 'magnify', 'car-outline', 'school', 'clock-outline', 'seat-passenger'];

const card = (o) => {
  const cr = ratio(o.glyph, o.tile === 'transparent' ? '#FFFFFF' : o.tile).toFixed(2);
  return `<section style="display: flex; flex-direction: column; gap: 20px; padding: 32px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">
<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 10px">
<div style="display: flex; align-items: center; gap: 12px">
<span style="width: 40px; height: 40px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 800">${o.key}</span>
<h2 style="margin: 0; font-size: 26px; line-height: 32px; font-weight: 800; letter-spacing: -0.5px; color: ${NAVY}; white-space: nowrap">${o.name}</h2>
</div>
${o.rec ? `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: #DFE0FF; color: #111A55; font-size: 13px; font-weight: 600; display: flex; align-items: center">Chosen</span>` : '<span style="height: 28px"></span>'}
</div>
${phone(o)}
<div style="display: flex; gap: 8px; max-width: 360px">${STRIP.map((i) => tile(o, i, 44, 14, 24)).join('')}</div>
<p style="margin: 0; max-width: 360px; font-size: 15px; line-height: 23px; color: ${INK}">${o.says}</p>
<p style="margin: 0; max-width: 360px; font-size: 13px; line-height: 19px; color: ${MUTED}">${o.tokens} · glyph contrast <b style="color: ${INK}">${cr}:1</b> (icons need 3:1)</p>
</section>`;
};

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ icon tiles</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&amp;display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&amp;display=swap" rel="stylesheet">
<style>body{margin:0} code{font-family: ui-monospace, Consolas, monospace; font-size: 12px} p, span { text-wrap-style: pretty }</style>
</helmet>
<div style="width: 1440px; height: ${H}px; box-sizing: border-box; padding: 56px; display: flex; flex-direction: column; gap: 32px; background: ${BG}; font-family: Inter, system-ui, sans-serif; color: ${INK}">
<header style="display: flex; align-items: flex-end; justify-content: space-between; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 2 of 13 · Foundations · Icon tiles</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Icon tiles: navy on white</h1>
<p style="margin: 0; max-width: 960px; font-size: 17px; line-height: 26px; color: ${MUTED}">The small rounded squares behind icons in cards and list rows, and on the Icons board. You asked for navy on white. Most tiles sit on white cards, where a plain white tile disappears, so here are three ways to keep navy on white readable, in the same Android screen.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con>Chosen: D2 · Wed 7 Oct 2026 · S0-52</span>
</header>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 32px; align-items: stretch">
${OPTIONS.map(card).join('\n')}
</div>
</div>
</x-dc>
</body>
</html>
`;
writeFileSync(SRC, body);
console.log('wrote', SRC);
