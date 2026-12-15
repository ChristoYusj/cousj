// Quick contact sheet for iterating on the glyphs: node sheet.mjs -> <scratch>/preview/logo-sheet.html
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DIRECTIONS, palettes, iconSvg, converge } from './marks.mjs';

const SCR = process.env.COUSJ_SCRATCH ?? join(homedir(), 'AppData', 'Local', 'cousj-design').replaceAll('\\', '/');
const OUT = `${SCR}/preview/logo-sheet.html`;
const today = { key: 't', name: 'Converge (today)', fn: converge, scale: 0.86 };
const rows = [today, ...DIRECTIONS].map((d) => `
<div style="display: flex; align-items: center; gap: 28px; padding: 20px 0; border-bottom: 1px solid #E3E4EC">
  <div style="width: 150px; font: 700 16px Inter, sans-serif; color: #232C69">${d.name}</div>
  ${iconSvg(d, palettes.icon, 300, 'ios')}
  ${iconSvg(d, palettes.icon, 120, 'circle')}
  ${iconSvg(d, palettes.icon, 120, 'squircle')}
  ${iconSvg(d, palettes.themedLight, 120, 'circle')}
  ${iconSvg(d, palettes.themedDark, 120, 'circle')}
  ${iconSvg(d, palettes.icon, 60, 'ios')}
  ${iconSvg(d, palettes.icon, 40, 'ios')}
  ${iconSvg(d, palettes.icon, 29, 'ios')}
</div>`).join('');
writeFileSync(OUT, `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@700&display=swap" rel="stylesheet"><body style="margin: 0; padding: 24px; background: #F6F7FB">${rows}</body>`);
console.log('wrote', OUT);
