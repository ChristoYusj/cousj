// Round 1 options board (Wed 7 Oct 2026, S0-50; superseded by make-board.mjs after S0-51). Now writes a local
// preview source only: node make-options-board.mjs -> <scratch>/preview/S2-Logo-options.src.html (static, no runtime JS),
// plus one SVG per direction in design/brand/directions/ (the iOS light icon, full bleed, for the record).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIRECTIONS, palettes, iconSvg, converge, roadPin, ROAD, NAVY, SKY, WHITE } from './marks.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SCR = process.env.COUSJ_SCRATCH || join(homedir(), 'AppData', 'Local', 'cousj-design').replaceAll('\\', '/');
const SRC = `${SCR}/preview/S2-Logo-options.src.html`;
const DIRS = join(DESIGN, 'brand', 'directions');
const H = Number(process.env.BOARD_H || 3000);

// the outlined Inter ExtraBold wordmark: path 0 = "Co", path 1 = "USJ"
const wm = readFileSync(join(DESIGN, 'brand', 'cousj-wordmark.svg'), 'utf8');
const [coD, usjD] = [...wm.matchAll(/<path[^>]* d="([^"]*)"/g)].map((m) => m[1]);
const wordmark = (h, co, usj) => `<svg height="${h}" width="${((h * 315) / 79).toFixed(1)}" viewBox="2 -76 315 79" role="img" aria-label="CoUSJ" style="display: block; flex-shrink: 0"><path d="${coD}" fill="${co}" fill-rule="evenodd"/><path d="${usjD}" fill="${usj}" fill-rule="evenodd"/></svg>`;

// A's lockup: the road mark already draws "Co", so it stands in for those letters and "USJ" follows.
// The mark's C (box y 19.5..80.5 at stroke 11) is scaled to the wordmark's cap height (74.7 font units) and set on
// its baseline; "USJ" keeps the wordmark's own 5.7-unit gap plus 2 for the round pin.
function lockupA(h, road, usj, knock) {
  const g = 74.7 / 61, x0 = 9.5, yb = 80.5;           // C outer: x 9.5, y 19.5..80.5; pin right edge x 92
  const right = (92 - x0) * g + 4, dx = right + 7.7 - 134.94;
  const vb = [2, -84, 314.32 + dx + 2, 87];
  return `<svg height="${h}" width="${((h * vb[2]) / vb[3]).toFixed(1)}" viewBox="${vb.join(' ')}" role="img" aria-label="CoUSJ" style="display: block; flex-shrink: 0"><g transform="translate(4 1) scale(${g.toFixed(4)}) translate(${-x0} ${-yb})">${roadPin({ main: road, accent: road, knock }, ROAD)}</g><path d="${usjD}" transform="translate(${dx.toFixed(2)} 0)" fill="${usj}" fill-rule="evenodd"/></svg>`;
}

const INK = '#1B1B21', MUTED = '#46464F', LINE = '#E3E4EC', TINT = '#DFE0FF', ON_TINT = '#111A55';
const IOS = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', Inter, sans-serif";
const label = (t) => `<p style="margin: 0; font-size: 13px; line-height: 18px; font-weight: 600; letter-spacing: 0.2px; color: ${MUTED}">${t}</p>`;
const cap = (t) => `<span style="font-size: 12px; line-height: 16px; color: ${MUTED}">${t}</span>`;
const fig = (svg, t) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 8px">${svg}${cap(t)}</div>`;

// neutral stand-ins for other apps on a home screen (no real app's icon or colours)
const others = [
  { name: 'Calendar', icon: 'calendar-blank-outline', bg: '#6B7A99' },
  { name: 'Notes', icon: 'note-text-outline', bg: '#A08F6C' },
  { name: 'Weather', icon: 'weather-partly-cloudy', bg: '#5E8C84' },
];
const tile = (o) => `<div style="width: 60px; height: 60px; border-radius: 14px; background: ${o.bg}; display: flex; align-items: center; justify-content: center"><i-con name="${o.icon}" size="30" color="#FFFFFF"></i-con></div>`;
function homeStrip(dir, dark) {
  const apps = [others[0], { ours: true }, others[1], others[2]];
  const fg = dark ? '#FFFFFF' : INK;
  return `<div style="display: flex; justify-content: space-between; padding: 18px 20px 14px; border-radius: 24px; background: ${dark ? '#15171C' : '#E9E5DE'}">
${apps.map((a) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 6px; width: 72px">${a.ours ? iconSvg(dir, palettes.icon, 60, 'ios') : tile(a)}<span style="font-family: ${IOS}; font-size: 12px; line-height: 14px; color: ${fg}">${a.ours ? 'CoUSJ' : a.name}</span></div>`).join('')}
</div>`;
}

const COPY = {
  a: {
    title: 'Road to campus', rec: true,
    says: 'One road, from where you are picked up to your campus. It swings round as the C, then loops up into the campus pin, which is also the o: the "Co" of CoUSJ in a single line.',
    watch: 'Careem\'s logo until 2016 hid a pin inside a C. Here there is no separate pin: the road itself becomes the pin, and that single line is what makes it ours.',
  },
  b: {
    title: 'Graduation car',
    says: 'Your idea: a car and a university, readable at a glance. A small, friendly car with the cap on its roof.',
    watch: 'A car in a graduation cap is a common stock picture (driving schools use it), and at small sizes the cap can look like a taxi sign. It would still make a good onboarding illustration.',
  },
  c: {
    title: 'Co monogram',
    says: 'Just the letters, the way Uber, Lyft and Bolt lead with their names. The plainest, and the clearest at the smallest sizes.',
    watch: 'Says neither "ride" nor "USJ" on its own. Typed letters can\'t be owned like a drawn mark, and several carpool apps already start with "Co".',
  },
};

const darkGlyph = (dir) => iconSvg(dir, { ...palettes.icon, bg: 'transparent' }, 64, 'square', dir.name);
function option(dir, i) {
  const c = COPY[dir.key];
  const letter = 'ABC'[i];
  return `
<section style="display: grid; grid-template-columns: 340px minmax(0, 1fr) 400px; gap: 40px; padding: 40px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">
<div style="display: flex; flex-direction: column; gap: 20px">
<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 10px">
<div style="display: flex; align-items: center; gap: 12px">
<span style="width: 40px; height: 40px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 800">${letter}</span>
<h2 style="margin: 0; font-size: 28px; line-height: 34px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}; white-space: nowrap">${c.title}</h2>
</div>
${c.rec ? `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">Recommended</span>` : ''}
</div>
${iconSvg(dir, palettes.icon, 240, 'ios')}
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="color: ${NAVY}">Says.</b> ${c.says}</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${MUTED}"><b style="color: ${NAVY}">Watch.</b> ${c.watch}</p>
</div>
<div style="display: flex; flex-direction: column; gap: 28px; padding-top: 4px">
<div style="display: flex; flex-direction: column; gap: 12px">${label('Android launcher shapes')}
<div style="display: flex; gap: 22px">${fig(iconSvg(dir, palettes.icon, 84, 'circle'), 'Circle')}${fig(iconSvg(dir, palettes.icon, 84, 'squircle'), 'Squircle')}${fig(iconSvg(dir, palettes.icon, 84, 'rounded'), 'Rounded')}${fig(iconSvg(dir, palettes.icon, 84, 'teardrop'), 'Teardrop')}</div></div>
<div style="display: flex; flex-direction: column; gap: 12px">${label('One colour: Android themed icons, iPhone dark')}
<div style="display: flex; gap: 22px">${fig(iconSvg(dir, palettes.themedLight, 84, 'circle'), 'Themed, light')}${fig(iconSvg(dir, palettes.themedDark, 84, 'circle'), 'Themed, dark')}${fig(iconSvg(dir, palettes.dark, 84, 'ios'), 'iPhone dark')}</div></div>
<div style="display: flex; flex-direction: column; gap: 12px">${label('Real size, in pixels')}
<div style="display: flex; align-items: flex-end; gap: 26px">${fig(iconSvg(dir, palettes.icon, 60, 'ios'), '60 · home')}${fig(iconSvg(dir, palettes.icon, 48, 'circle'), '48 · Android')}${fig(iconSvg(dir, palettes.icon, 40, 'ios'), '40 · search')}${fig(iconSvg(dir, palettes.icon, 29, 'ios'), '29 · settings')}</div></div>
</div>
<div style="display: flex; flex-direction: column; gap: 14px; padding-top: 4px">
${label('On a home screen')}
${homeStrip(dir, false)}
${homeStrip(dir, true)}
${label('With the name')}
${dir.key === 'a' ? `
<div style="display: flex; align-items: center; height: 92px; box-sizing: border-box; padding: 0 20px; border-radius: 20px; border: 1px solid ${LINE}">${lockupA(40, NAVY, NAVY, WHITE)}</div>
<div style="display: flex; align-items: center; height: 92px; box-sizing: border-box; padding: 0 20px; border-radius: 20px; background: ${NAVY}">${lockupA(40, SKY, WHITE, NAVY)}</div>
${cap('The road already draws "Co", so the name reads mark + USJ')}` : dir.key === 'c' ? `
<div style="display: flex; align-items: center; height: 92px; box-sizing: border-box; padding: 0 20px; border-radius: 20px; border: 1px solid ${LINE}">${wordmark(34, NAVY, NAVY)}</div>
<div style="display: flex; align-items: center; height: 92px; box-sizing: border-box; padding: 0 20px; border-radius: 20px; background: ${NAVY}">${wordmark(34, SKY, WHITE)}</div>
${cap('The mark is already the name, so the wordmark stands alone')}` : `
<div style="display: flex; align-items: center; gap: 14px; padding: 18px 20px; border-radius: 20px; border: 1px solid ${LINE}">${iconSvg(dir, palettes.icon, 56, 'ios')}${wordmark(34, NAVY, NAVY)}</div>
<div style="display: flex; align-items: center; gap: 10px; padding: 14px 20px; border-radius: 20px; background: ${NAVY}">${darkGlyph(dir)}${wordmark(34, SKY, WHITE)}</div>`}
</div>
</section>`;
}

const today = { key: 't', name: 'Converge (today)', fn: converge, scale: 0.86 };
const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ logo options</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&amp;display=swap" rel="stylesheet">
<style>body{margin:0}</style>
</helmet>
<div style="width: 1440px; height: ${H}px; box-sizing: border-box; padding: 56px; display: flex; flex-direction: column; gap: 32px; background: #F6F7FB; font-family: Inter, system-ui, sans-serif; color: ${INK}">

<header style="display: flex; align-items: flex-end; justify-content: space-between; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 2 of 13 · Foundations · Logo</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Logo: three directions</h1>
<p style="margin: 0; max-width: 900px; font-size: 17px; line-height: 26px; color: ${MUTED}">Pick one. Each is drawn by hand as a vector in USJ navy, white and sky, with no teal, and shown the way phones will show it.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08)"><i-con name="pencil-outline" size="18" color="${NAVY}"></i-con>Options · Wed 7 Oct 2026 · S0-49</span>
</header>

<div style="display: flex; align-items: center; gap: 24px; padding: 24px 32px; border-radius: 24px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">
${iconSvg(today, palettes.icon, 88, 'ios')}
<div style="display: flex; flex-direction: column; gap: 4px">
<p style="margin: 0; font-size: 17px; line-height: 24px; font-weight: 800; color: ${NAVY}">Today: Converge</p>
<p style="margin: 0; max-width: 980px; font-size: 15px; line-height: 23px; color: ${MUTED}">Two routes meet and climb into a square. You asked for something that says car, or university, more clearly.</p>
</div>
</div>
${DIRECTIONS.map(option).join('\n')}
</div>
</x-dc>
</body>
</html>
`;
writeFileSync(SRC, body);
mkdirSync(DIRS, { recursive: true });
for (const d of DIRECTIONS) {
  const svg = iconSvg(d, palettes.icon, 1024, 'square').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  writeFileSync(join(DIRS, `${d.key}-${d.name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')}.svg`), svg);
}
console.log('wrote', SRC, 'and', DIRECTIONS.length, 'direction SVGs');
