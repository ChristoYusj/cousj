// Round 2 variant sheet: node variants.mjs -> <scratch>/preview/logo-variants.html
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { palettes, iconSvg, roadLine, roadPin, gradCar3, monogram2 } from './marks.mjs';

const SCR = process.env.COUSJ_SCRATCH ?? join(homedir(), 'AppData', 'Local', 'cousj-design').replaceAll('\\', '/');
const OUT = `${SCR}/preview/logo-variants.html`;
const V = [
  { name: "Now: one road, closed loop", fn: (p) => roadLine(p, { sw: 11, ring: "sky" }) },
  { name: "New: outlined pin, inner r 7", fn: (p) => roadPin(p, {}) },
  { name: "New: outlined pin, inner r 6", fn: (p) => roadPin(p, { ri: 6 }) },
  { name: "New: outlined pin, px 72", fn: (p) => roadPin(p, { px: 72 }) },
].map((v) => ({ ...v, scale: 0.86 }));
const rows = V.map((d) => `
<div style="display: flex; align-items: center; gap: 24px; padding: 14px 0; border-bottom: 1px solid #E3E4EC">
  <div style="width: 170px; font: 700 15px Inter, sans-serif; color: #232C69">${d.name}</div>
  ${iconSvg(d, palettes.icon, 220, 'ios')}
  ${iconSvg(d, palettes.icon, 96, 'circle')}
  ${iconSvg(d, palettes.themedLight, 96, 'circle')}
  ${iconSvg(d, palettes.themedDark, 96, 'circle')}
  ${iconSvg(d, palettes.icon, 60, 'ios')}
  ${iconSvg(d, palettes.icon, 40, 'ios')}
  ${iconSvg(d, palettes.icon, 29, 'ios')}
</div>`).join('');
writeFileSync(OUT, `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@700&display=swap" rel="stylesheet"><body style="margin: 0; padding: 20px; background: #F6F7FB">${rows}</body>`);
console.log('wrote', OUT);
