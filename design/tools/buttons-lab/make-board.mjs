// Button label size, chosen (Step 0, section 2, sub-section "button text size", Fri 9 Oct 2026; S0-60, was S0-49 (7)):
//   node make-board.mjs -> design/canvas-src/S2-Buttons.src.html (static; <i-con> is resolved by canvas-build)
// The student found the button labels too small ("Accept 48, Publish trip 56", S0-49 (7)). Four columns were drawn at a
// phone's true width (today 14; B1 bottom bar 16; B2 16 everywhere; B3 16 and 18 at the bottom; the options generator
// is kept in AppData/Local/cousj-design/backups/2026-10-09-before-S0-60/tools/buttons-lab). The student chose B3: on
// Android the `button` role (48 dp buttons) is titleMedium 16/24 500 and the new `buttonLarge` role (the 56 dp
// ActionBar button) is 18/24 500, set by hand (Uber's large size; no MD3 role); text buttons and segmented buttons keep
// labelLarge 14/20 (`buttonText`). The iPhone keeps Apple's Headline 17/22 Semibold everywhere. A label that does not
// fit wraps to two lines and the button grows; it is never cut.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SRC = join(DESIGN, 'canvas-src', 'S2-Buttons.src.html');
const H = Number(process.env.BOARD_H || 1677);   // the measured height (measure.sh S2-Buttons 1440)
const W = 1440;

const NAVY = '#232C69', INK = '#1B1B21', MUTED = '#46464F', LINE = '#DCDCE6', BG = '#F6F7FB', OUTLINE = '#767680', TEAL = '#007A74';
const ROBOTO = "Roboto, 'Noto Sans', Arial, sans-serif";
const IOS = "'SF Pro Text', -apple-system, system-ui, sans-serif";

// Android label styles: `button` (48 dp) and `buttonLarge` (56 dp); `s` draws a larger phone text size
const LBL = {
  button: (s = 1) => `font-size: ${+(16 * s).toFixed(1)}px; line-height: ${+(24 * s).toFixed(1)}px; font-weight: 500; letter-spacing: 0.15px`,     // titleMedium
  buttonLarge: (s = 1) => `font-size: ${+(18 * s).toFixed(1)}px; line-height: ${+(24 * s).toFixed(1)}px; font-weight: 500; letter-spacing: 0px`,   // set by hand
};
const btn = (label, role, o = {}) => {
  const h = role === 'buttonLarge' ? 56 : 48;
  const look = o.kind === 'outlined'
    ? `background: #FFFFFF; color: ${NAVY}; border: 1px solid ${OUTLINE}; box-sizing: border-box`
    : `background: ${NAVY}; color: #FFFFFF`;
  const icon = o.icon ? `<i-con name="${o.icon}" size="18" color="${o.kind === 'outlined' ? NAVY : '#FFFFFF'}"></i-con>` : '';
  // min-height, not height: a label that does not fit wraps and the button grows (07 §5.1)
  return `<span style="${o.fill ? 'flex: 1; ' : ''}min-width: 0; min-height: ${h}px; box-sizing: border-box; padding: ${o.wrap ? '10px' : '0'} 24px; border-radius: ${o.wrap ? '28px' : '999px'}; ${look}; font-family: ${ROBOTO}; ${LBL[role](o.scale)}; display: flex; align-items: center; justify-content: center; gap: 8px; text-align: ${o.wrap ? 'left' : 'center'}">${icon}<span>${label}</span></span>`;
};
const requestCard = `<div style="border-radius: 16px; background: #FFFFFF; box-sizing: border-box; padding: 16px; display: flex; flex-direction: column; gap: 12px; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08)">
<span style="display: flex; align-items: center; gap: 12px">
<span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: #D9F6FF; color: #00525E; font-family: ${ROBOTO}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">MK</span>
<span style="flex-grow: 1; display: flex; flex-direction: column"><span style="display: flex; align-items: center; gap: 4px; font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px; color: ${INK}">Maya Khoury <i-con name="check-decagram" size="18" color="${TEAL}" label="Verified"></i-con></span><span style="font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; letter-spacing: 0.25px; color: ${MUTED}">Wants a seat · near Dbayeh</span></span>
</span>
<span style="font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; letter-spacing: 0.25px; color: ${MUTED}">+3 min for you · at CST about 07:47</span>
<span style="display: flex; gap: 12px">${btn('Accept', 'button', { fill: true })}${btn('Decline', 'button', { fill: true, kind: 'outlined' })}</span>
</div>`;
const signIn = (scale) => `<div style="border-radius: 16px; background: #FFFFFF; box-sizing: border-box; padding: 16px 8px; display: flex; flex-direction: column; gap: 8px">
<span style="font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; letter-spacing: 0.4px; color: ${MUTED}; padding: 0 8px">${scale ? 'At a larger phone text size (about 130 %)' : 'The longest label (welcome, M02)'}</span>
<div style="width: 312px; align-self: center; display: flex">${btn('Sign in with your USJ account', 'button', { fill: true, icon: 'login-variant', scale, wrap: !!scale })}</div>
</div>`;
const actionBar = (scale) => `<div style="margin: 0 -16px -16px; background: #FFFFFF; box-sizing: border-box; padding: 12px 16px 16px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0px -2px 10px 0px rgba(17,26,85,0.08)">
<span style="font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; letter-spacing: 0.25px; color: ${MUTED}">Mon 12 Oct · leaves 07:30 · 3 seats</span>
${btn('Publish trip', 'buttonLarge', { scale })}
</div>`;
const strip = (inner, w = 360) => `<div style="width: ${w}px; box-sizing: border-box; padding: 16px; background: ${BG}; border-radius: 20px; overflow: hidden; display: flex; flex-direction: column; gap: 12px; outline: 1px solid ${LINE}">${inner}</div>`;

const iosBtn = (label, o = {}) => `<span style="${o.fill ? 'flex: 1; ' : ''}height: ${o.lg ? 56 : 48}px; box-sizing: border-box; padding: 0 20px; border-radius: 999px; ${o.kind === 'outlined' ? `background: #FFFFFF; color: ${NAVY}; border: 1px solid ${OUTLINE}` : `background: ${NAVY}; color: #FFFFFF`}; font-family: ${IOS}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px; display: flex; align-items: center; justify-content: center; white-space: nowrap">${label}</span>`;
const iosStrip = strip(`<span style="display: flex; gap: 12px">${iosBtn('Accept', { fill: true })}${iosBtn('Decline', { fill: true, kind: 'outlined' })}</span>
<div style="margin: 0 -16px -16px; background: #FFFFFF; box-sizing: border-box; padding: 12px 16px 16px; display: flex; flex-direction: column; box-shadow: 0px -2px 10px 0px rgba(17,26,85,0.08)">${iosBtn('Publish trip', { lg: true })}</div>`, 393);

// which button uses which text role (07 §3.3, §5.1)
const ROLES = [
  ['button', 'Filled, tonal, outlined, destructive and Emergency buttons at 48 dp ("Accept", "Decline", "Sign in with your USJ account")', 'titleMedium 16/24 500', 'Headline 17/22 Semibold'],
  ['buttonLarge', 'The one button of the bottom bar at 56 dp ("Publish trip", "Request seat")', '18/24 500, set by hand', 'Headline 17/22 Semibold'],
  ['buttonText', 'Text buttons in dialogs and banners ("Not now"), segmented buttons (unchanged)', 'labelLarge 14/20 500', 'Headline 17/22 Semibold'],
];
const code = (t) => `<code style="font-family: ui-monospace, Consolas, monospace; font-size: 13px; color: ${NAVY}">${t}</code>`;
const COLS = 'grid-template-columns: 140px minmax(0, 1fr) 220px 220px';
const roleTable = `<div style="display: flex; flex-direction: column">
<div style="display: grid; ${COLS}; gap: 12px; padding: 0 0 8px; font-size: 13px; line-height: 18px; font-weight: 700; color: ${MUTED}"><span>Role</span><span>Where</span><span>Android</span><span>iPhone</span></div>
${ROLES.map(([r, w, a, i]) => `<div style="display: grid; ${COLS}; gap: 12px; padding: 10px 0; border-top: 1px solid ${LINE}; font-size: 14px; line-height: 21px; color: ${INK}"><span>${code(r)}</span><span>${w}</span><span style="font-weight: 600">${a}</span><span>${i}</span></div>`).join('\n')}
</div>`;

const h2 = (t) => `<h2 style="margin: 0; font-size: 26px; line-height: 32px; font-weight: 800; letter-spacing: -0.5px; color: ${NAVY}">${t}</h2>`;
const box = 'padding: 32px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)';
const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ buttons</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&amp;display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&amp;display=swap" rel="stylesheet">
<style>body{margin:0} p, span, li { text-wrap-style: pretty }</style>
</helmet>
<div style="width: ${W}px; height: ${H}px; box-sizing: border-box; padding: 56px; display: flex; flex-direction: column; gap: 32px; background: ${BG}; font-family: Inter, system-ui, sans-serif; color: ${INK}">
<header style="display: flex; align-items: flex-end; justify-content: space-between; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 2 of 13 · Foundations · Button text</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Buttons: a label you can read</h1>
<p style="margin: 0; max-width: 960px; font-size: 17px; line-height: 26px; color: ${MUTED}">Chosen: B3. On Android, buttons at 48 dp take 16 and the bottom-bar button at 56 dp takes 18; the iPhone keeps Apple's 17 Semibold. Text buttons in dialogs, chips, segmented buttons and tabs are unchanged. Heights stay 48 and 56 dp.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 9 Oct 2026 · S0-60</span></span>
</header>
<section style="display: grid; grid-template-columns: 360px 393px minmax(0, 1fr); gap: 40px; align-items: start; ${box}">
<div style="display: flex; flex-direction: column; gap: 16px">
${h2('Android (chosen)')}
${strip(`${requestCard}\n${signIn()}\n${actionBar()}`)}
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}">Drawn at a phone's true width (360 dp): 48 dp buttons at 16, the bottom bar at 18.</p>
</div>
<div style="display: flex; flex-direction: column; gap: 16px">
${h2('iPhone (unchanged)')}
${iosStrip}
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}">Apple's Headline, 17/22 Semibold, on every button, drawn at 393 pt. It grows with Dynamic Type.</p>
</div>
<div style="display: flex; flex-direction: column; gap: 12px; padding-top: 48px">
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}">Only the label grows: heights stay 48 and 56 dp, and the bottom bar still holds one button.</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}">Android now matches the iPhone's weight of text on buttons: 16 against Apple's 17 at 48 dp, and the bottom bar a step bigger (18).</p>
</div>
</section>
<section style="display: flex; flex-direction: column; gap: 16px; ${box}">
${h2('Which button uses which text')}
${roleTable}
<p style="margin: 0; font-size: 14px; line-height: 21px; color: ${MUTED}">18 is not a Material size, so ${code('buttonLarge')} is set in our theme by hand. Chips, tab labels and the map chips keep their own roles.</p>
</section>
<section style="display: grid; grid-template-columns: 360px minmax(0, 1fr); gap: 40px; align-items: start; ${box}">
<div style="display: flex; flex-direction: column; gap: 16px">
${h2('When a label does not fit')}
${strip(`${signIn(1.3)}\n${actionBar(1.3)}`)}
</div>
<div style="display: flex; flex-direction: column; gap: 12px; padding-top: 48px">
<p style="margin: 0; max-width: 640px; font-size: 15px; line-height: 23px; color: ${INK}">A label that does not fit on one line <b style="font-weight: 600">wraps to two lines and the button grows</b>; it is never cut. Measured: "Sign in with your USJ account" fits on one line up to about 110 % phone text size at 16 (it was about 126 % at 14). Short labels like "Accept", "Decline" and "Publish trip" stay on one line past 170 %.</p>
<p style="margin: 0; max-width: 640px; font-size: 13px; line-height: 19px; color: ${MUTED}">Drawn here at about 130 % (16 and 18 × 1.3). Android scales large text a little less than small text, so a real phone shows slightly smaller labels.</p>
</div>
</section>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${W},"height":${H}}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
`;
writeFileSync(SRC, body);
console.log('wrote', SRC);
