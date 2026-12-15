// Round 3 (Wed 7 Oct 2026): U3 "the USJ letters with a car on top", from the student's reference (the current USJ
// logo with the 150-years mark). USJ's own colours only: navy, white, the banyan taupe, a touch of the anniversary
// burgundy; no cyan. The letters are USJ's public logo files, unaltered, read from the scratch folder outside the repo
// (07 §2.2); this sheet is a local preview. node concepts2.mjs -> <scratch>/preview/logo-u3.html
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const SCR = process.env.COUSJ_SCRATCH || join(homedir(), 'AppData', 'Local', 'cousj-design').replaceAll('\\', '/');
const OUT = `${SCR}/preview/logo-u3.html`;
const NAVY = '#212D6A', TAUPE = '#A49484', RED = '#AB1D38', WHITE = '#FFFFFF';

// USJ letters: navy on white from the colour logo (400 x 155), white on navy from the white logo (602 x 260)
const lettersNavy = (x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${(w * 73) / 154}" viewBox="20 45 154 73"><image href="file:///${SCR}/upload/usj-logo-150-colour.png" width="400" height="155"/></svg>`;
const lettersWhite = (x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${(w * 175) / 374}" viewBox="15 13 374 175"><image href="file:///${SCR}/upload/usj-logo-white-en.png" width="602" height="260"/></svg>`;

// A compact hatchback, side view facing right, in a 120 x 48 box (wheel bottoms at y 48). Drawn with real
// proportions (wheelbase ~ 56 % of length, raked windscreen, near-vertical hatch), a B-pillar, a mirror and lamps.
const BODY = 'M8 39 L6 37.6 Q4.6 36.6 4.6 34.6 V27.6 Q4.6 24.6 6.4 22.6 L18.2 8.4 Q20.6 5.6 25 5.3 L58.6 4.7 Q64.8 4.5 69.4 8.4 L84.4 20 L104.6 23 Q113.8 24.8 115.8 30 L116.4 34.6 Q116.4 39 112.2 39 H105 A11 11 0 0 0 83 39 H35 A11 11 0 0 0 13 39 Z';
const GLASS = 'M21.4 10 Q22.8 8.4 25.6 8.2 L44.2 7.8 V19.6 H11.6 Z M47.8 7.7 L58.2 7.5 Q63 7.4 66.4 10.4 L76.8 19.6 H47.8 Z';
const MIRROR = 'M75.8 18.6 L80.4 16.8 Q81.8 16.4 81.8 17.8 V20.6 H76.8 Z';
function car(x, y, w, { body, glass, rim, lamp, tail, stripe }) {
  const s = w / 120;
  const wheel = (cx) => `<circle cx="${cx}" cy="39" r="10.4" fill="${glass}"/><circle cx="${cx}" cy="39" r="8.8" fill="${body}"/><circle cx="${cx}" cy="39" r="4.6" fill="${rim}"/><circle cx="${cx}" cy="39" r="1.5" fill="${body}"/>`;
  const id = `b${Math.round(x * 10)}${Math.round(y * 10)}${Math.round(w)}${stripe ? 's' : ''}${body === WHITE ? 'w' : 'n'}`;
  return `<g transform="translate(${x} ${y}) scale(${s.toFixed(4)})">
  <defs><clipPath id="${id}"><path d="${BODY}"/></clipPath></defs>
  <path d="${BODY}" fill="${body}"/>
  ${stripe ? `<g clip-path="url(#${id})"><rect x="0" y="27.2" width="120" height="1.9" fill="${stripe}"/><rect x="0" y="30.6" width="120" height="1.9" fill="${stripe}"/></g>` : ''}
  <path d="${GLASS}" fill="${glass}"/>
  <path d="${MIRROR}" fill="${body}"/>
  <path d="M46 21.6 V35.4" stroke="${glass}" stroke-width="1.1" stroke-linecap="round"/>
  <path d="M107.4 25.4 L114.2 27.2 Q115.4 27.6 115.2 28.8 L113.8 29 L107 27.2 Z" fill="${lamp}"/>
  <path d="M4.6 23.2 H8.2 V28.8 H4.4 Z" fill="${tail}"/>
  ${wheel(24)}${wheel(94)}</g>`;
}

const pal = {
  light: { tile: WHITE, letters: lettersNavy, body: NAVY, glass: WHITE, rim: TAUPE, lamp: TAUPE, tail: RED, road: TAUPE },
  dark: { tile: NAVY, letters: lettersWhite, body: WHITE, glass: NAVY, rim: TAUPE, lamp: TAUPE, tail: RED, road: TAUPE },
};

// compositions in the 100 x 100 tile
const LW = 72, CW = 64, CH = CW * 48 / 120;
function compose(kind, p) {
  const lh = p.letters === lettersNavy ? LW * 73 / 154 : LW * 175 / 374;
  const road = kind === 'road';
  const total = CH + (road ? 6 : 0.6) + lh;
  const top = (100 - total) / 2 - 1;
  const carY = top, roadY = top + CH, lettersY = top + CH + (road ? 6 : 0.6);
  return `<rect width="100" height="100" fill="${p.tile}"/>
  ${road ? `<rect x="${50 - LW / 2}" y="${roadY.toFixed(2)}" width="${LW}" height="3" fill="${p.road}"/>` : ''}
  ${p.letters(50 - LW / 2, lettersY, LW)}
  ${car(50 - CW / 2, carY, CW, { ...p, stripe: kind === 'livery' ? p.rim : null })}`;
}
let n = 0;
const tile = (inner, size) => { n++; return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="display: block; flex-shrink: 0; ${size > 100 ? 'box-shadow: 0px 2px 10px rgba(17,26,85,0.12);' : 'box-shadow: 0px 1px 3px rgba(17,26,85,0.18);'} border-radius: ${size * 0.225}px"><defs><clipPath id="t${n}"><rect width="100" height="100" rx="22.5"/></clipPath></defs><g clip-path="url(#t${n})">${inner}</g></svg>`; };

const V = [
  { key: 'V1', name: 'Plain: taupe rims, a burgundy tail-light', kind: 'plain' },
  { key: 'V2', name: 'Livery: the banyan taupe as a double stripe', kind: 'livery' },
  { key: 'V3', name: 'Road: the banyan\'s taupe ground line becomes the road', kind: 'road' },
];
const row = (v) => `<div style="display: flex; flex-direction: column; gap: 14px; width: 330px">
  <div style="display: flex; align-items: center; gap: 10px"><span style="min-width: 40px; height: 32px; padding: 0 8px; box-sizing: border-box; border-radius: 10px; background: ${NAVY}; color: #fff; font: 800 15px Inter, sans-serif; display: flex; align-items: center; justify-content: center">${v.key}</span><span style="font: 600 14px/19px Inter, sans-serif; color: #1B1B21">${v.name}</span></div>
  <div style="display: flex; gap: 16px">${tile(compose(v.kind, pal.light), 156)}${tile(compose(v.kind, pal.dark), 156)}</div>
  <div style="display: flex; align-items: flex-end; gap: 16px">${tile(compose(v.kind, pal.light), 60)}${tile(compose(v.kind, pal.light), 40)}${tile(compose(v.kind, pal.light), 29)}<span style="width: 12px"></span>${tile(compose(v.kind, pal.dark), 60)}${tile(compose(v.kind, pal.dark), 40)}${tile(compose(v.kind, pal.dark), 29)}</div></div>`;

const big = (v, p) => tile(compose(v.kind, p), 300);
const html = `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@600;800&display=swap" rel="stylesheet">
<body style="margin: 0; padding: 32px; background: #EEF0F5; font-family: Inter, sans-serif">
<p style="margin: 0 0 4px; font: 800 26px Inter; color: ${NAVY}">U3 · the USJ letters with a car on top</p>
<p style="margin: 0 0 22px; font: 500 15px Inter; color: #46464F">USJ's colours only (navy, white, banyan taupe, a touch of the anniversary burgundy). Light and navy tiles; real sizes 60, 40, 29 px.</p>
<div style="display: flex; gap: 36px; margin-bottom: 30px">${V.map(row).join('')}</div>
<div style="display: flex; gap: 28px">${big(V[0], pal.light)}${big(V[1], pal.light)}${big(V[2], pal.light)}</div>
</body>`;
writeFileSync(OUT, html);
console.log('wrote', OUT);
