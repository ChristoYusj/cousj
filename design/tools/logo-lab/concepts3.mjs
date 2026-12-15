// Round 4 (Thu 8 Oct 2026): the student's ask "can you make it this logo with the car on top?" with the FULL USJ logo
// (letters, banyan square with 1875, "Université Saint-Joseph de Beyrouth"; the student's image, kept outside the repo).
// Three car placements, each as a wide lockup and as an app icon at real sizes. Local preview only.
//   node concepts3.mjs -> <scratch>/preview/logo-full.html
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { car, NAVY, TAUPE, RED, WHITE } from './u3.mjs';
import { maskShape } from './marks.mjs';

const SCR = process.env.COUSJ_SCRATCH || join(homedir(), 'AppData', 'Local', 'cousj-design').replaceAll('\\', '/');
const FULL = `file:///${SCR}/upload/usj-logo-fr-colour.png`;   // 625 x 269, opaque white, logo box x 118..511, y 79..236
const OUT = `${SCR}/preview/logo-full.html`;
const LB = { x: 116, y: 77, w: 398, h: 162 };                  // logo crop with 2 px of air
const AR = LB.h / LB.w;
const logo = (x, y, w) => `<svg x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${(w * AR).toFixed(2)}" viewBox="${LB.x} ${LB.y} ${LB.w} ${LB.h}"><image href="${FULL}" width="625" height="269"/></svg>`;
const C = { body: NAVY, glass: WHITE, rim: TAUPE, lamp: TAUPE, tail: RED };
// the square starts at x 384 of the image: its share of the logo box
const SQ0 = (384 - LB.x) / LB.w, SQ1 = (511 - LB.x) / LB.w;

// one composition in a box of width W (units), returns {svg inner, height}
function compose(kind, W, k = 1) {
  const L = W * 0.86 * k, x0 = (W - L) / 2;
  const lh = L * AR;
  const cw = kind === 'W3' ? L * (SQ1 - SQ0) * 0.95 : L * 0.36;
  const ch = (cw * 48) / 120;
  const road = Math.max(1.6, L * 0.012), gap = road * 1.6;
  let rx = x0, rw = L, cx = x0 + (L - cw) / 2;
  if (kind === 'W2') cx = x0 + L * 0.06;
  if (kind === 'W3') { rx = x0 + L * SQ0; rw = L * (SQ1 - SQ0); cx = rx + (rw - cw) / 2; }
  const total = ch + road + gap + lh;
  return { total, draw: (top) => `${car(cx, top, cw, C)}<rect x="${rx.toFixed(2)}" y="${(top + ch).toFixed(2)}" width="${rw.toFixed(2)}" height="${road.toFixed(2)}" fill="${TAUPE}"/>${logo(x0, top + ch + road + gap, L)}` };
}

let n = 0;
const wide = (kind, w) => { const c = compose(kind, 600); const H = c.total + 40; return `<svg width="${w}" height="${((w * H) / 600).toFixed(0)}" viewBox="0 0 600 ${H.toFixed(2)}" style="display: block"><rect width="600" height="${H}" fill="#FFFFFF"/>${c.draw(20)}</svg>`; };
const icon = (kind, size) => { n++; const c = compose(kind, 100); const top = (100 - c.total) / 2; return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="display: block; flex-shrink: 0; border-radius: ${size * 0.225}px; box-shadow: 0px 1px 4px rgba(17,26,85,0.18)"><defs><clipPath id="f${n}">${maskShape('ios')}</clipPath></defs><g clip-path="url(#f${n})"><rect width="100" height="100" fill="#FFFFFF"/>${c.draw(top)}</g></svg>`; };

const V = [
  { key: 'W1', name: 'The car centred, on a road across the whole logo' },
  { key: 'W2', name: 'The car over the letters, driving toward the banyan square (to campus)' },
  { key: 'W3', name: 'A small car on the banyan square' },
];
const row = (v) => `<div style="display: flex; align-items: center; gap: 36px; padding: 22px 0; border-bottom: 1px solid #E3E4EC">
  <div style="width: 220px; display: flex; flex-direction: column; gap: 8px"><span style="width: 40px; height: 32px; border-radius: 10px; background: ${NAVY}; color: #fff; font: 800 15px Inter, sans-serif; display: flex; align-items: center; justify-content: center">${v.key}</span><span style="font: 600 14px/20px Inter, sans-serif; color: #1B1B21">${v.name}</span></div>
  <div style="border-radius: 18px; overflow: hidden; box-shadow: 0px 2px 10px rgba(17,26,85,0.10)">${wide(v.key, 420)}</div>
  ${icon(v.key, 180)}
  <div style="display: flex; align-items: flex-end; gap: 16px">${icon(v.key, 60)}${icon(v.key, 40)}${icon(v.key, 29)}</div>
</div>`;
writeFileSync(OUT, `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@600;800&display=swap" rel="stylesheet">
<body style="margin: 0; padding: 28px 36px; background: #EEF0F5; font-family: Inter, sans-serif">
<p style="margin: 0 0 4px; font: 800 26px Inter; color: ${NAVY}">The full USJ logo with the car on top</p>
<p style="margin: 0 0 8px; font: 500 15px Inter; color: #46464F">Left: the wide lockup (splash, sign-in, cover, deck). Right: the same as an app icon, at 180, 60, 40 and 29 px.</p>
${V.map(row).join('')}
</body>`);
console.log('wrote', OUT);
