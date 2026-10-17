// The logo board after the student's choice (Wed 7 Oct 2026, S0-51; splash S0-57, Thu 8 Oct 2026):
//   node make-board.mjs -> design/canvas-src/S2-Logo.src.html (static, no runtime JS)
//                        + design/brand/directions/r2-c-road-usj.svg (the fallback mark, our own vector)
// Chosen: U3 · Road, the USJ letters with a car on the banyan's taupe line (needs USJ's written OK, 07 B-5).
// Fallback until then: R2, the C road and the capped pin, in USJ's colours.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconSvg, roadC } from './marks.mjs';
import { u3Tile, setIdPrefix, NAVY, TAUPE, WHITE } from './u3.mjs';
import { plainLogoSvg } from './full.mjs';
setIdPrefix('lg');

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SRC = join(DESIGN, 'canvas-src', 'S2-Logo.src.html');
const H = Number(process.env.BOARD_H || 1887);   // the measured height (measure.sh S2-Logo 1440)
const IMG = { href150: 'asset:usj-logo-150-colour', hrefWhite: 'asset:usj-logo-white-en' };

const wm = readFileSync(join(DESIGN, 'brand', 'cousj-wordmark.svg'), 'utf8');
const [coD, usjD] = [...wm.matchAll(/<path[^>]* d="([^"]*)"/g)].map((m) => m[1]);
const wordmark = (h, fill) => `<svg height="${h}" width="${((h * 315) / 79).toFixed(1)}" viewBox="2 -76 315 79" role="img" aria-label="CoUSJ" style="display: block; flex-shrink: 0"><path d="${coD}" fill="${fill}" fill-rule="evenodd"/><path d="${usjD}" fill="${fill}" fill-rule="evenodd"/></svg>`;

const INK = '#1B1B21', MUTED = '#46464F', LINE = '#E3E4EC', TINT = '#DFE0FF', ON_TINT = '#111A55';
const IOS = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', Inter, sans-serif";
const label = (t) => `<p style="margin: 0; font-size: 13px; line-height: 18px; font-weight: 600; letter-spacing: 0.2px; color: ${MUTED}">${t}</p>`;
const cap = (t) => `<span style="font-size: 12px; line-height: 16px; color: ${MUTED}">${t}</span>`;
const fig = (svg, t) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 8px">${svg}${cap(t)}</div>`;
// a drop-shadow on the icon itself follows its clipped shape (the teardrop shows as a teardrop) and needs no wrapper
// box, so nothing stretches and figures stay centred (S0-53 audit fixes)
const shadow = (svg) => svg.replace('style="display: block; flex-shrink: 0"', 'style="display: block; flex-shrink: 0; filter: drop-shadow(0px 1px 3px rgba(35,44,105,0.22))"');
// keep decision ids like S0-51 on one line. Inside a flex chip the text must sit in ONE inner <span>: a bare text run
// next to an id span becomes separate flex items, which eats spaces and adds the gap (S0-55 audit fix)
const nowrapIds = (html) => html.replace(/<span style="white-space: nowrap">(S0-\d+)<\/span>/g, '$1').replace(/>([^<]*)</g, (m, t) => '>' + t.replace(/(S0-\d+)/g, '<span style="white-space: nowrap">$1</span>') + '<');

const others = [
  { name: 'Calendar', icon: 'calendar-blank-outline', bg: '#6B7A99' },
  { name: 'Notes', icon: 'note-text-outline', bg: '#A08F6C' },
  { name: 'Weather', icon: 'weather-partly-cloudy', bg: '#5E8C84' },
];
const otherTile = (o) => `<div style="width: 60px; height: 60px; border-radius: 14px; background: ${o.bg}; display: flex; align-items: center; justify-content: center"><i-con name="${o.icon}" size="30" color="#FFFFFF"></i-con></div>`;
function homeStrip(ours, dark) {
  const apps = [others[0], { ours: true }, others[1], others[2]];
  return `<div style="display: flex; justify-content: space-between; padding: 18px 20px 14px; border-radius: 24px; background: ${dark ? '#15171C' : '#E9E5DE'}">
${apps.map((a) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 6px; width: 72px">${a.ours ? ours : otherTile(a)}<span style="font-family: ${IOS}; font-size: 12px; line-height: 14px; color: ${dark ? '#FFFFFF' : INK}">${a.ours ? 'CoUSJ' : a.name}</span></div>`).join('')}
</div>`;
}

const u = (size, o = {}) => u3Tile(size, { ...IMG, ...o });
const R2 = { name: 'C road (fallback)', fn: roadC, scale: 0.86 };
const R2PAL = { bg: WHITE, main: NAVY, accent: TAUPE, knock: WHITE, ink: WHITE };
const R2THEMED = { bg: '#D8E2FF', main: '#1F2D5C', accent: '#1F2D5C', knock: '#D8E2FF', ink: '#D8E2FF' };

const chosen = `
<section style="display: grid; grid-template-columns: 340px minmax(0, 1fr) 400px; gap: 40px; padding: 40px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">
<div style="display: flex; flex-direction: column; gap: 20px">
<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 10px">
<h2 style="margin: 0; font-size: 28px; line-height: 34px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">The USJ letters, a car on the road</h2>
<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center; white-space: nowrap"><span>Chosen · Wed 7 Oct 2026 · S0-51</span></span>
</div>
<div style="align-self: flex-start; line-height: 0">${shadow(u(240))}</div>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="color: ${NAVY}">Says.</b> USJ's own letters and colours. The taupe ground line of the banyan square becomes the road, and a small car drives on it.</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${MUTED}"><b style="color: ${NAVY}">Needs.</b> USJ's permission to use its logo in the app icon, and its vector logo files for a sharp icon. The letters are cut from USJ's public logo image, never redrawn.</p>
</div>
<div style="display: flex; flex-direction: column; gap: 28px; padding-top: 4px">
<div style="display: flex; flex-direction: column; gap: 12px">${label('Android launcher shapes (kept inside the safe zone)')}
<div style="display: flex; gap: 22px">${['circle', 'squircle', 'rounded', 'teardrop'].map((c) => fig(shadow(u(84, { clip: c, k: 0.86 })), c[0].toUpperCase() + c.slice(1))).join('')}</div></div>
<div style="display: flex; flex-direction: column; gap: 12px">${label('One colour and dark: Android themed icons, iPhone dark')}
<div style="display: flex; gap: 22px">${fig(u(84, { mode: 'mono', clip: 'circle', k: 0.86 }), 'Themed, light')}${fig(u(84, { mode: 'mono', clip: 'circle', k: 0.86, tint: '#D8E2FF', tintBg: '#1F2D5C' }), 'Themed, dark')}${fig(u(84, { mode: 'dark' }), 'iPhone dark')}</div></div>
<div style="display: flex; flex-direction: column; gap: 12px">${label('Real size, in pt / dp')}
<div style="display: flex; align-items: flex-end; gap: 26px">${fig(shadow(u(60)), '60 · home')}${fig(shadow(u(48, { clip: 'circle', k: 0.86 })), '48 · Android')}${fig(shadow(u(40)), '40 · search')}${fig(shadow(u(29)), '29 · settings')}</div></div>
</div>
<div style="display: flex; flex-direction: column; gap: 14px; padding-top: 4px">
${label('On a home screen')}
${homeStrip(u(60), false)}
${homeStrip(u(60), true)}
${label('With the name')}
<div style="display: flex; align-items: center; gap: 14px; padding: 18px 20px; border-radius: 20px; border: 1px solid ${LINE}">${shadow(u(56))}${wordmark(34, NAVY)}</div>
<div style="display: flex; align-items: center; gap: 14px; padding: 18px 20px; border-radius: 20px; background: ${NAVY}">${u(56, { mode: 'dark' })}${wordmark(34, WHITE)}</div>
${cap('One-colour wordmark: navy on white, white on navy')}
</div>
</section>`;

const FULL = 'asset:usj-logo-fr-colour';
// S0-57 (Thu 8 Oct 2026): the splash is USJ's full logo alone; the builds show plain white until USJ sends the file
const SPLASH_DP = Number(process.env.SPLASH_DP || 170);   // the logo's width on a 360 dp screen: Android 12+ masks the splash image to a 192 dp circle (07 §7.3)
const phone = (inner, t) => `<div style="display: flex; flex-direction: column; gap: 12px; align-items: center">${label(t)}<div style="width: 180px; height: 400px; border-radius: 30px; background: #FFFFFF; border: 8px solid ${INK}; box-sizing: content-box; display: flex; align-items: center; justify-content: center; box-shadow: 0px 12px 28px 0px rgba(17,26,85,0.20)">${inner}</div></div>`;
const splash = `
<section style="display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 40px; align-items: start; padding: 40px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">
<div style="display: flex; flex-direction: column; gap: 14px">
<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 10px">
<h2 style="margin: 0; font-size: 28px; line-height: 34px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">Splash: USJ's logo alone</h2>
<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center; white-space: nowrap"><span>Chosen · Thu 8 Oct 2026 · S0-57</span></span>
</div>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="color: ${NAVY}">Says.</b> USJ's full logo, unaltered, alone on white: no CoUSJ name and no car. It replaces the S0-54 splash, which put our car on the logo.</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${MUTED}"><b style="color: ${NAVY}">Needs.</b> USJ's logo file (B-3), like sign-in and About. Until it arrives the builds show a plain white splash with nothing on it; our fallback mark stands in for the icon only.</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${MUTED}"><b style="color: ${NAVY}">Size.</b> ${SPLASH_DP} dp wide on a 360 dp screen. Android shows the splash image inside a 192 dp circle and hides the rest, so a wider logo would lose its ends (07 §7.3). Check that the university's name still reads on a real phone.</p>
</div>
<div style="display: flex; gap: 56px; justify-content: center">
${phone(plainLogoSvg(FULL, SPLASH_DP / 2), "With USJ's file (half size)")}
${phone('', 'Until then: plain white')}
</div>
</section>`;

const fallback = `
<section style="display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 40px; padding: 40px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">
<div style="display: flex; flex-direction: column; gap: 20px">
<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 10px">
<h2 style="margin: 0; font-size: 28px; line-height: 34px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">Fallback: the C road</h2>
<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: #F1EEEA; color: #5C5246; font-size: 13px; font-weight: 600; display: flex; align-items: center">Until USJ says yes</span>
</div>
<div style="align-self: flex-start; line-height: 0">${shadow(iconSvg(R2, R2PAL, 200, 'ios'))}</div>
</div>
<div style="display: flex; flex-direction: column; gap: 24px; padding-top: 4px">
<p style="margin: 0; max-width: 760px; font-size: 15px; line-height: 23px; color: ${INK}"><b style="color: ${NAVY}">Says.</b> A road from where you are picked up bends into a C and stops under a campus pin wearing the cap. Our own drawing, in the same colours as the chosen icon, so the switch to the USJ letters changes nothing else. It stands in for the icon only: the splash stays plain white until USJ's file arrives (S0-57).</p>
<p style="margin: 0; max-width: 760px; font-size: 15px; line-height: 23px; color: ${MUTED}"><b style="color: ${NAVY}">Watch.</b> Careem's logo until 2016 was a C with a pin. Fine as a stand-in; the USJ letters remain the plan.</p>
<div style="display: flex; gap: 40px; flex-wrap: wrap">
<div style="display: flex; flex-direction: column; gap: 12px">${label('Android shapes')}<div style="display: flex; gap: 18px">${['circle', 'squircle', 'rounded', 'teardrop'].map((c) => fig(shadow(iconSvg(R2, R2PAL, 72, c)), c[0].toUpperCase() + c.slice(1))).join('')}${fig(iconSvg(R2, R2THEMED, 72, 'circle'), 'Themed')}</div></div>
<div style="display: flex; flex-direction: column; gap: 12px">${label('Real size, in pt / dp')}<div style="display: flex; align-items: flex-end; gap: 26px">${fig(shadow(iconSvg(R2, R2PAL, 60, 'ios')), '60 · home')}${fig(shadow(iconSvg(R2, R2PAL, 48, 'circle')), '48 · Android')}${fig(shadow(iconSvg(R2, R2PAL, 40, 'ios')), '40 · search')}${fig(shadow(iconSvg(R2, R2PAL, 29, 'ios')), '29 · settings')}</div></div>
</div>
</div>
</section>`;

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ logo</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&amp;display=swap" rel="stylesheet">
<style>body{margin:0} p, span, li { text-wrap-style: pretty }</style>
</helmet>
<div style="width: 1440px; height: ${H}px; box-sizing: border-box; padding: 56px; display: flex; flex-direction: column; gap: 32px; background: #F6F7FB; font-family: Inter, system-ui, sans-serif; color: ${INK}">

<header style="display: flex; align-items: flex-end; justify-content: space-between; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 2 of 13 · Foundations · Logo</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Logo</h1>
<p style="margin: 0; max-width: 900px; font-size: 17px; line-height: 26px; color: ${MUTED}">The app icon is the USJ letters with a car on the road; the splash is USJ's full logo alone. USJ's own colours only: navy, white, the banyan's taupe and a touch of the anniversary burgundy. No cyan.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · icon S0-51 (Wed 7 Oct) · splash S0-57 (Thu 8 Oct 2026)</span></span>
</header>
${chosen}
${splash}
${fallback}
</div>
</x-dc>
</body>
</html>
`;
writeFileSync(SRC, nowrapIds(body));
const dirs = join(DESIGN, 'brand', 'directions');
mkdirSync(dirs, { recursive: true });
writeFileSync(join(dirs, 'r2-c-road-usj.svg'), iconSvg(R2, R2PAL, 1024, 'square', 'CoUSJ fallback mark').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
console.log('wrote', SRC);
