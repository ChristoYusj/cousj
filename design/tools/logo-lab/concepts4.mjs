// Round 4b (Thu 8 Oct 2026): "car bigger, does it work or is the old one better" (the full USJ logo with the car).
// The full logo with a bigger car (W1 at 50 % and 62 % of the logo width) beside the current letters-only icon (U3),
// as wide lockups and as app icons at real sizes. Local preview only: node concepts4.mjs -> <scratch>/preview/logo-full-big.html
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { car, u3Tile, setIdPrefix, NAVY, TAUPE, RED, WHITE } from './u3.mjs';
import { maskShape } from './marks.mjs';

setIdPrefix('c4');
const SCR = process.env.COUSJ_SCRATCH ?? join(homedir(), 'AppData', 'Local', 'cousj-design').replaceAll('\\', '/');
const FULL = `file:///${SCR}/upload/usj-logo-fr-colour.png`;
const OUT = `${SCR}/preview/logo-full-big.html`;
const LB = { x: 116, y: 77, w: 398, h: 162 }, AR = LB.h / LB.w;
const logo = (x, y, w) => `<svg x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${(w * AR).toFixed(2)}" viewBox="${LB.x} ${LB.y} ${LB.w} ${LB.h}"><image href="${FULL}" width="625" height="269"/></svg>`;
const C = { body: NAVY, glass: WHITE, rim: TAUPE, lamp: TAUPE, tail: RED };

function compose(share, W, fill = 0.86) {
  const L = W * fill, x0 = (W - L) / 2, lh = L * AR;
  const cw = L * share, ch = (cw * 48) / 120;
  const road = Math.max(1.6, L * 0.014), gap = road * 1.5;
  return { total: ch + road + gap + lh, draw: (top) => `${car(x0 + (L - cw) / 2, top, cw, C)}<rect x="${x0.toFixed(2)}" y="${(top + ch).toFixed(2)}" width="${L.toFixed(2)}" height="${road.toFixed(2)}" fill="${TAUPE}"/>${logo(x0, top + ch + road + gap, L)}` };
}
let n = 0;
const wide = (share, w) => { const c = compose(share, 600); const H = c.total + 44; return `<svg width="${w}" height="${((w * H) / 600).toFixed(0)}" viewBox="0 0 600 ${H.toFixed(2)}" style="display: block"><rect width="600" height="${H}" fill="#FFFFFF"/>${c.draw(22)}</svg>`; };
const icon = (share, size) => { n++; const c = compose(share, 100, 0.88); const top = (100 - c.total) / 2; return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="display: block; flex-shrink: 0; border-radius: ${size * 0.225}px; box-shadow: 0px 1px 4px rgba(17,26,85,0.18)"><defs><clipPath id="g${n}">${maskShape('ios')}</clipPath></defs><g clip-path="url(#g${n})"><rect width="100" height="100" fill="#FFFFFF"/>${c.draw(top)}</g></svg>`; };
const u3 = (size) => `<div style="border-radius: ${size * 0.225}px; box-shadow: 0px 1px 4px rgba(17,26,85,0.18); line-height: 0; width: fit-content">${u3Tile(size, { href150: `file:///${SCR}/upload/usj-logo-150-colour.png`, hrefWhite: `file:///${SCR}/upload/usj-logo-white-en.png` })}</div>`;

const label = (k, t) => `<div style="width: 200px; display: flex; flex-direction: column; gap: 8px"><span style="min-width: 40px; width: fit-content; padding: 0 10px; height: 32px; box-sizing: border-box; border-radius: 10px; background: ${NAVY}; color: #fff; font: 800 15px Inter, sans-serif; display: flex; align-items: center">${k}</span><span style="font: 600 14px/20px Inter, sans-serif; color: #1B1B21">${t}</span></div>`;
const sizes = (f) => `<div style="display: flex; align-items: flex-end; gap: 16px">${f(60)}${f(40)}${f(29)}</div>`;
const rows = [
  `<div style="display: flex; align-items: center; gap: 32px; padding: 20px 0; border-bottom: 1px solid #E3E4EC">${label('Full · car 50 %', 'The full logo, the car half as wide as the logo')}<div style="border-radius: 18px; overflow: hidden; box-shadow: 0px 2px 10px rgba(17,26,85,0.10)">${wide(0.5, 420)}</div>${icon(0.5, 180)}${sizes((s) => icon(0.5, s))}</div>`,
  `<div style="display: flex; align-items: center; gap: 32px; padding: 20px 0; border-bottom: 1px solid #E3E4EC">${label('Full · car 62 %', 'The full logo, the car even bigger')}<div style="border-radius: 18px; overflow: hidden; box-shadow: 0px 2px 10px rgba(17,26,85,0.10)">${wide(0.62, 420)}</div>${icon(0.62, 180)}${sizes((s) => icon(0.62, s))}</div>`,
  `<div style="display: flex; align-items: center; gap: 32px; padding: 20px 0">${label('Current', 'The USJ letters only, with the car (chosen on Wed 7 Oct)')}<div style="width: 420px; display: flex; justify-content: center">${u3(150)}</div>${u3(180)}${sizes((s) => u3(s))}</div>`,
];
writeFileSync(OUT, `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@600;800&display=swap" rel="stylesheet">
<body style="margin: 0; padding: 28px 36px; background: #EEF0F5; font-family: Inter, sans-serif">
<p style="margin: 0 0 4px; font: 800 26px Inter; color: ${NAVY}">A bigger car, and how it compares</p>
<p style="margin: 0 0 6px; font: 500 15px Inter; color: #46464F">Wide logo, then the app icon at 180, 60 (home screen), 40 (search) and 29 px (settings).</p>
${rows.join('\n')}
</body>`);
console.log('wrote', OUT);
