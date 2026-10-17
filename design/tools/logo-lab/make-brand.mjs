// The Brand board redrawn around the chosen logo (S0-51 U3 · Road; S0-53, Thu 8 Oct 2026; splash = USJ's logo alone, S0-57;
// sign-in M02 = USJ's full logo alone at the top of its sheet, no CoUSJ wordmark, and empty states without a headline, S0-59, Fri 9 Oct 2026;
// the small "by USJ" mark in the Home header (S0-27) retired, so USJ's full logo is on the splash, sign-in and About only, S0-62, Fri 9 Oct 2026):
//   node make-brand.mjs -> design/canvas-src/Brand.src.html (static; <i-con> and asset: are resolved by canvas-build)
// USJ's colours only (navy, white, banyan taupe, a touch of burgundy); no cyan or teal. The USJ letters are USJ's
// public logo images, read as canvas assets (never committed to the repo, 07 §2.2).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { u3Tile, setIdPrefix, NAVY, TAUPE, RED, WHITE } from './u3.mjs';
import { plainLogoSvg } from './full.mjs';
setIdPrefix('br');

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SRC = join(DESIGN, 'canvas-src', 'Brand.src.html');
const OLD = readFileSync(SRC, 'utf8');
const H = Number(process.env.BOARD_H || 2760);
const SPLASH_DP = Number(process.env.SPLASH_DP || 170);   // the splash logo's width on a 360 dp screen: Android's 192 dp splash circle (S0-57, 07 §7.3)   // the measured height (measure.sh Brand 1440)
const IMG = { href150: 'asset:usj-logo-150-colour', hrefWhite: 'asset:usj-logo-white-en' };
const u = (size, o = {}) => u3Tile(size, { ...IMG, ...o });

const wm = readFileSync(join(DESIGN, 'brand', 'cousj-wordmark.svg'), 'utf8');
const [coD, usjD] = [...wm.matchAll(/<path[^>]* d="([^"]*)"/g)].map((m) => m[1]);
const wordmark = (h, fill, label = 'CoUSJ') => `<svg height="${h}" width="${((h * 315) / 79).toFixed(1)}" viewBox="2 -76 315 79" role="img" aria-label="${label}" style="display: block; flex-shrink: 0"><path d="${coD}" fill="${fill}" fill-rule="evenodd"/><path d="${usjD}" fill="${fill}" fill-rule="evenodd"/></svg>`;

const INK = '#1B1B21', MUTED = '#46464F', BG = '#F6F7FB';
const TILE_SH = 'box-shadow: 0px 1px 2px rgba(17,26,85,0.14), 0px 2px 6px rgba(17,26,85,0.08)';
const h2 = (icon, text) => `<h2 style="margin: 0; display: flex; align-items: center; gap: 12px; font-size: 24px; line-height: 30px; font-weight: 800; color: ${NAVY}"><span style="width: 44px; height: 44px; border-radius: 14px; background: #FFFFFF; ${TILE_SH}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${NAVY}"></i-con></span>${text}</h2>`;
const card = 'border-radius: 24px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)';
const iconShadow = (svg, r) => `<span style="display: block; width: fit-content; border-radius: ${r}px; box-shadow: 0px 6px 18px rgba(17,26,85,0.18); line-height: 0">${svg}</span>`;
const fig = (inner, title, sub) => `<figure style="margin: 0; display: flex; flex-direction: column; align-items: center; gap: 12px">${inner}<figcaption style="text-align: center; font-size: 13px; line-height: 18px; color: ${MUTED}"><b style="font-weight: 600; color: ${INK}">${title}</b><br>${sub}</figcaption></figure>`;
const swatch = (c, name, hex, border = false) => `<span style="display: flex; align-items: center; gap: 8px"><span style="width: 22px; height: 22px; border-radius: 6px; background: ${c};${border ? ' border: 1px solid #DCDCE6; box-sizing: border-box;' : ''}"></span><span style="font-size: 13px; line-height: 18px; color: ${MUTED}"><b style="color: ${INK}; font-weight: 600">${name}</b> ${hex}</span></span>`;

// keep the "Type in the brand" section as it is, with its teal labels turned navy
const typeStart = OLD.indexOf('<!-- Type in the brand (S0-40) -->');
const typeEnd = OLD.indexOf('</section>', typeStart) + '</section>'.length;
if (typeStart < 0) throw new Error('type section not found');
const typeSection = OLD.slice(typeStart, typeEnd).replace(/color: #007A74/g, `color: ${NAVY}`).replace(/#212D6A/g, NAVY).replace(/About\. The splash shows USJ's full logo with the car \((?:<span style="white-space: nowrap">)?S0-54(?:<\/span>)?\)\./, 'About. The splash shows USJ\x27s full logo alone (S0-57).').replace('About. The splash shows the mark alone.', 'About. The splash shows USJ\x27s full logo with the car (S0-54).').replace('About. The splash shows the logo with the CoUSJ name (proposed, S0-53).', 'About. The splash shows USJ\x27s full logo with the car (S0-54).')
  // S0-59 (Fri 9 Oct 2026): empty states have no title any more, so they leave the brand moments
  .replace('the welcome and sign-in headline, onboarding and empty-state headlines, and About.', 'the welcome and sign-in headline, the onboarding headlines and About; empty states have no title (S0-59).');

const hero = `
<section style="display: grid; grid-template-columns: 520px minmax(0, 1fr); gap: 32px">
<div style="min-height: 420px; border-radius: 32px; background: ${NAVY}; display: flex; align-items: center; justify-content: center">
${iconShadow(u(260), 58)}
</div>
<div style="${card}; border-radius: 32px; box-sizing: border-box; padding: 40px; display: flex; flex-direction: column; gap: 18px">
<h2 style="margin: 0; font-size: 32px; line-height: 38px; font-weight: 800; letter-spacing: -0.8px; color: ${NAVY}">The logo: the USJ letters, a car on the road</h2>
<p style="margin: 0; font-size: 17px; line-height: 27px; color: ${INK}; max-width: 640px">USJ's own letters, unaltered, with a small car driving on a taupe line laid over them: the ground line of the banyan square becomes the road. A ride to any USJ campus, in USJ's own colours.</p>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-top: 6px">
<div style="display: flex; flex-direction: column; gap: 8px; padding: 16px; border-radius: 20px; background: ${BG}"><span style="font-size: 15px; line-height: 20px; font-weight: 800; color: ${NAVY}">USJ's letters</span><span style="font-size: 13px; line-height: 19px; color: ${MUTED}">Cut from USJ's own logo file, never redrawn; only the phone's themed icons tint it</span></div>
<div style="display: flex; flex-direction: column; gap: 8px; padding: 16px; border-radius: 20px; background: ${BG}"><span style="font-size: 15px; line-height: 20px; font-weight: 800; color: ${NAVY}">The banyan's ground line</span><span style="font-size: 13px; line-height: 19px; color: ${MUTED}">The taupe bar under the banyan, laid out as the road</span></div>
<div style="display: flex; flex-direction: column; gap: 8px; padding: 16px; border-radius: 20px; background: ${BG}"><span style="font-size: 15px; line-height: 20px; font-weight: 800; color: ${NAVY}">A small car</span><span style="font-size: 13px; line-height: 19px; color: ${MUTED}">A compact hatchback with taupe rims and a burgundy tail-light</span></div>
</div>
<div style="display: flex; flex-wrap: wrap; gap: 20px; margin-top: 4px">${swatch(NAVY, 'Navy', '#232C69')}${swatch(WHITE, 'White', '#FFFFFF', true)}${swatch(TAUPE, 'Banyan taupe', '#A49382')}${swatch(RED, 'Burgundy', '#AB1D38 (the tail-light only)')}</div>
<p style="margin: 0; font-size: 14px; line-height: 21px; color: ${MUTED}"><b style="color: ${NAVY}">Needs USJ's written OK</b> (07 B-5) and USJ's vector logo files. Until then the app ships the fallback mark of the Logo board (S0-51).</p>
</div>
</section>`;

const lockups = `
<section style="display: flex; flex-direction: column; gap: 16px">
${h2('check-decagram', 'Lockups')}
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px">
<figure style="margin: 0; display: flex; flex-direction: column; gap: 10px"><div style="height: 200px; ${card}; display: flex; align-items: center; justify-content: center; gap: 18px">${iconShadow(u(84), 19)}${wordmark(50, NAVY)}</div><figcaption style="font-size: 14px; line-height: 20px; color: ${MUTED}"><b style="font-weight: 600; color: ${INK}">On white</b> · the icon and a navy wordmark</figcaption></figure>
<figure style="margin: 0; display: flex; flex-direction: column; gap: 10px"><div style="height: 200px; border-radius: 24px; background: ${NAVY}; display: flex; align-items: center; justify-content: center; gap: 18px">${u(84, { mode: 'dark', clip: 'square' })}${wordmark(50, WHITE)}</div><figcaption style="font-size: 14px; line-height: 20px; color: ${MUTED}"><b style="font-weight: 600; color: ${INK}">On USJ blue</b> · the dark icon and a white wordmark</figcaption></figure>
<figure style="margin: 0; display: flex; flex-direction: column; gap: 10px"><div style="height: 200px; border-radius: 24px; background: #ECEAE6; display: flex; align-items: center; justify-content: center; gap: 18px">${iconShadow(u(84), 19)}${wordmark(50, NAVY)}</div><figcaption style="font-size: 14px; line-height: 20px; color: ${MUTED}"><b style="font-weight: 600; color: ${INK}">On a warm light ground</b> · as on paper or the deck</figcaption></figure>
</div>
<div style="display: flex; align-items: center; gap: 40px; padding: 24px 32px; ${card}">
${wordmark(44, NAVY, 'CoUSJ wordmark')}
<span style="display: block; padding: 12px 18px; border-radius: 14px; background: ${NAVY}">${wordmark(44, WHITE, 'CoUSJ wordmark on navy')}</span>
<p style="margin: 0 0 0 auto; max-width: 420px; font-size: 14px; line-height: 21px; color: ${MUTED}">Wordmark: Inter ExtraBold, tracking −3.5 %, outlined to vectors so the logo never depends on a font. One colour: navy on light grounds, white on navy (no teal "Co" since S0-51).</p>
</div>
</section>`;

const ring = (s) => `<span style="position: absolute; left: ${((s - s * 0.917) / 2).toFixed(1)}px; top: ${((s - s * 0.917) / 2).toFixed(1)}px; width: ${(s * 0.917).toFixed(1)}px; height: ${(s * 0.917).toFixed(1)}px; box-sizing: border-box; border-radius: 999px; border: 2px dashed #D9A400"></span>`;
const appIcon = `
<section style="display: flex; flex-direction: column; gap: 16px">
${h2('cellphone', 'App icon')}
<div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 24px; padding: 32px; ${card}">
${fig(iconShadow(u(160), 36), 'iOS', '1024 px, white tile')}
${fig(iconShadow(u(160, { mode: 'dark' }), 36), 'iOS dark', 'navy tile, white letters')}
${fig(u(160, { mode: 'mono', tint: '#E9E9EE', tintBg: '#3A3A40' }), 'iOS tinted', 'one colour on dark')}
${fig(`<span style="position: relative; display: block; width: 160px; height: 160px">${u(160, { clip: 'circle', k: 0.86 })}${ring(160)}</span>`, 'Android adaptive', 'inside the 66 dp safe zone')}
${fig(u(160, { mode: 'mono', clip: 'circle', k: 0.86 }), 'Android themed', 'one-colour layer')}
</div>
<div style="display: flex; align-items: center; gap: 28px; padding: 20px 32px; border-radius: 24px; background: #303036">
<span style="display: flex; flex-direction: column; align-items: center; gap: 6px">${u(48)}<span style="font-size: 12px; line-height: 16px; color: #F3F0F7">CoUSJ</span></span>
${['#4CAF50', '#FFFFFF', '#E53935', '#1E88E5', '#FFB300'].map((c) => `<span style="display: flex; flex-direction: column; align-items: center; gap: 6px"><span style="width: 48px; height: 48px; border-radius: 12px; background: ${c}; display: block"></span><span style="font-size: 12px; line-height: 16px; color: #F3F0F7">App</span></span>`).join('\n')}
<p style="margin: 0 0 0 auto; max-width: 420px; font-size: 14px; line-height: 21px; color: #F3F0F7">48 dp check next to busy neighbours. The real test (D8) runs on the borrowed Android phone and the iOS simulator. Test builds add a yellow "TEST" ribbon.</p>
</div>
</section>`;

const endorsedAndSplash = `
<section style="display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 16px">
${h2('school', 'Endorsed by USJ')}
<div style="height: 220px; border-radius: 24px; background: ${NAVY}; box-sizing: border-box; padding: 0 48px; display: flex; align-items: center; gap: 40px">
${wordmark(64, WHITE)}
<span style="width: 2px; height: 104px; background: rgba(255,255,255,0.25)"></span>
<span style="display: flex; flex-direction: column; gap: 12px"><span style="font-size: 15px; line-height: 20px; font-weight: 600; color: #D9D1C6">For the USJ community</span><img src="asset:usj-logo-white-en" alt="Saint Joseph University of Beirut" style="height: 88px; display: block"></span>
</div>
<p style="margin: 0; font-size: 13px; line-height: 18px; color: ${MUTED}">The wide form, for the console's sign-in and footer and the deck; on the phone, About (M66b) uses the stacked form (07 §2.2), and sign-in (M02) shows USJ's full logo alone, without the CoUSJ wordmark (S0-59). The product uses USJ's French logo (S0-56); this lockup shows the English white file, the only white one we have, until USJ sends the French one (B-3).</p>
<ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font-size: 15px; line-height: 22px; color: ${INK}">
<li>The full USJ logo alone on the splash (S0-57) and at the top of the sign-in sheet (M02, S0-59: no CoUSJ wordmark and no lockup line there); in the lockup in About (stacked form) and on the console's sign-in and footer (wide form). On the phone these three are its only places: the small "by USJ" mark in the Home header (S0-27) is retired, and Home's header row holds only the bell (S0-62). The endorsement lockup uses the wordmark alone, since the icon already carries USJ's letters.</li>
<li>The full USJ logo is USJ's own public file: never recoloured, cropped, animated or rebuilt. With USJ's OK (S0-51), the app icon uses its letters cut from it (the iPhone tinted and Android themed icons recolour them, as the system does); the splash shows it whole and alone (S0-57). The charte files replace them when USJ sends them.</li>
<li>Clear space around each logo of at least a quarter of its height. The app icon uses USJ's letters only with USJ's written OK (S0-51), and never the banyan.</li>
</ul>
</div>
<div style="display: flex; flex-direction: column; gap: 16px">
${h2('timer-sand', 'Splash')}
<div style="position: relative; width: 180px; height: 400px; margin: 0 auto; border-radius: 30px; background: #FFFFFF; border: 8px solid ${INK}; box-sizing: content-box; display: flex; align-items: center; justify-content: center; box-shadow: 0px 12px 28px 0px rgba(17,26,85,0.20)">
${plainLogoSvg('asset:usj-logo-fr-colour', SPLASH_DP / 2)}
</div>
<p style="margin: 0; text-align: center; font-size: 14px; line-height: 20px; color: ${MUTED}">USJ's full logo alone, on white: no CoUSJ name, no car (S0-57). ${SPLASH_DP} dp wide, to fit Android's splash circle (07 §7.3). Until USJ sends the file, the builds show plain white. <span style="white-space: nowrap">Half size: 360 × 800 dp</span>.</p>
</div>
</section>`;

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ brand</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
${(() => { const h = OLD.slice(OLD.indexOf('<helmet>') + 8, OLD.indexOf('</helmet>')).trim().replace('{ text-wrap: pretty }', '{ text-wrap-style: pretty }'); return h.includes('text-wrap-style: pretty') ? h : h + '\n<style>p, span, li { text-wrap-style: pretty }</style>'; })()}
</helmet>
<div style="width: 1440px; height: ${H}px; box-sizing: border-box; padding: 56px; display: flex; flex-direction: column; gap: 32px; background: ${BG}; font-family: Inter, system-ui, sans-serif; color: ${INK}">

<header style="display: flex; align-items: flex-end; justify-content: space-between; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 2 of 13 · Foundations</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Brand</h1>
<p style="margin: 0; max-width: 900px; font-size: 17px; line-height: 26px; color: ${MUTED}">The CoUSJ logo, its lockups and app icons, and where the USJ logo appears. In USJ's own colours: navy, white, the banyan's taupe and a touch of burgundy.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; white-space: nowrap; flex-shrink: 0; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08)"><i-con name="pencil-outline" size="18" color="${NAVY}"></i-con><span>v2.4 · Fri 9 Oct 2026 · S0-51 … S0-62</span></span>
</header>
${hero}
${lockups}

${typeSection}
${appIcon}
${endorsedAndSplash}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1440,"height":${H}}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
`;
const nowrapIds = (html) => html.replace(/<span style="white-space: nowrap">(S0-\d+)<\/span>/g, '$1').replace(/>([^<]*)</g, (m, t) => '>' + t.replace(/(S0-\d+)/g, '<span style="white-space: nowrap">$1</span>') + '<');
writeFileSync(SRC, nowrapIds(body));
console.log('wrote', SRC);
