// Welcome visual, chosen (Step 0, section 2, sub-section "welcome visual", Fri 9 Oct 2026; S0-59, was S0-49 (6)):
//   node make-board.mjs -> design/canvas-src/S2-Welcome.src.html (static; <i-con> and asset: are resolved by canvas-build)
// The student found the hill-road illustration "a lot AI generated" (S0-49 (6)), chose the direction "real map of
// campuses" for the welcome screen (M02) and "no art: icon + one line" for the empty states, then picked W2 of three
// layouts (W1 navy panel, W2 full-screen map under a white sheet, W3 all nine campuses; the options generator is kept in
// AppData/Local/cousj-design/backups/2026-10-09-before-S0-59) with "remove cousj at the top": the sheet starts with
// USJ's full logo, no CoUSJ wordmark and no lockup line. The board shows the chosen screen, the same screen with its
// keylines and spacing, what is on it, and the empty states. Drawn on Android (360 x 800, Roboto; the headline is Inter
// ExtraBold, a brand moment of S0-40); the iPhone is the same in SF Pro.
// Amended Fri 9 Oct 2026 (S0-60, button text B3): the 48 dp buttons (sign-in, empty states) take the button role,
// Android titleMedium 16/24 500, letter-spacing 0.15 (was labelLarge 14/20 500, 0.1); heights stay 48 dp. The links stay
// 14/20. Before: cousj-design/backups/2026-10-09-before-S0-60/tools/welcome-lab.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { plainLogoSvg } from '../logo-lab/full.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SRC = join(DESIGN, 'canvas-src', 'S2-Welcome.src.html');
const H = Number(process.env.BOARD_H || 1831);   // the measured height (measure.sh S2-Welcome 1440)

const NAVY = '#232C69', INK = '#1B1B21', MUTED = '#46464F', LINE = '#DCDCE6', BG = '#F6F7FB', TEAL = '#007A74';
const GUIDE = '#C2185B';   // the keyline drawing only, never in the app
const ROBOTO = "Roboto, 'Noto Sans', Arial, sans-serif";

const T = {
  headline: `font-family: Inter, system-ui, sans-serif; font-size: 36px; line-height: 44px; font-weight: 800; letter-spacing: -0.6px`,   // font.brand.display (07 §3.3, M02)
  body: `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; letter-spacing: 0.25px`,       // bodyMedium
  caption: `font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; letter-spacing: 0.4px`,     // bodySmall
  button: `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px`,   // button role, titleMedium (S0-60; was labelLarge 14/20 0.1)
  link: `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px`,
};

// the sheet's vertical rhythm, top to bottom (dp); the bottom is 16 above the 24 dp gesture-navigation area
const PAD = { top: 24, side: 24, bottom: 16, nav: 24 };
const GAP = { logoHeadline: 20, headlineLine: 8, lineButton: 24, buttonHelper: 12, helperLinks: 12 };

// guides: in the keyline copy each gap is drawn as a tinted band with its value
const gap = (h, guides, label = String(h)) => guides
  ? `<div style="position: relative; height: ${h}px; flex-shrink: 0; background: rgba(194,24,91,0.14)"><span style="position: absolute; right: -20px; top: 50%; transform: translateY(-50%); font-family: ${ROBOTO}; font-size: 10px; line-height: 12px; font-weight: 700; color: ${GUIDE}">${label}</span></div>`
  : `<div style="height: ${h}px; flex-shrink: 0"></div>`;

const sheetContent = (guides) => `${gap(PAD.top, guides)}
${plainLogoSvg('asset:usj-logo-fr-colour', 132)}
${gap(GAP.logoHeadline, guides)}
<h1 style="margin: 0; ${T.headline}; color: ${NAVY}">Carpool with the USJ community</h1>
${gap(GAP.headlineLine, guides)}
<p style="margin: 0; ${T.body}; color: ${MUTED}">Only USJ members can see and offer rides.</p>
${gap(GAP.lineButton, guides)}
<span style="height: 48px; flex-shrink: 0; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; ${T.button}; display: flex; align-items: center; justify-content: center; gap: 8px"><i-con name="login-variant" size="18" color="#FFFFFF"></i-con><span>Sign in with your USJ account</span></span>
${gap(GAP.buttonHelper, guides)}
<p style="margin: 0; ${T.caption}; text-align: center; color: ${MUTED}">You'll continue on the USJ Microsoft sign-in page</p>
${gap(GAP.helperLinks, guides)}
<span style="display: flex; justify-content: center; gap: 24px; ${T.link}; color: ${TEAL}"><span>Privacy</span><span>Charter</span><span>Help</span></span>
${gap(PAD.bottom, guides)}
${guides ? `<div style="position: relative; height: ${PAD.nav}px; flex-shrink: 0; background: rgba(27,27,33,0.06)"><span style="position: absolute; left: 0; top: 50%; transform: translateY(-50%); font-family: ${ROBOTO}; font-size: 10px; line-height: 12px; font-weight: 700; color: ${MUTED}">nav 24</span></div>` : `<div style="height: ${PAD.nav}px; flex-shrink: 0"></div>`}`;

// the status bar over the map (as on Foundations-Colour's M26 phone) and the gesture handle
const statusBar = `<div style="position: absolute; left: 0; right: 0; top: 0; height: 24px; box-sizing: border-box; padding: 0 16px; background: linear-gradient(rgba(255,255,255,0.55), rgba(255,255,255,0)); display: flex; align-items: center; justify-content: space-between; font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; color: ${INK}"><span>7:12</span><span style="display: flex; align-items: center; gap: 4px"><i-con name="wifi" size="16" color="${INK}"></i-con><i-con name="network-strength-4" size="16" color="${INK}"></i-con><i-con name="battery" size="16" color="${INK}"></i-con></span></div>`;
const handle = `<span style="position: absolute; left: 126px; bottom: 10px; width: 108px; height: 4px; border-radius: 2px; background: ${INK}; opacity: 0.4"></span>`;
const keylines = `<span style="position: absolute; left: ${PAD.side}px; top: 0; bottom: 0; width: 0; border-left: 1px dashed ${GUIDE}; opacity: 0.7"></span><span style="position: absolute; right: ${PAD.side}px; top: 0; bottom: 0; width: 0; border-left: 1px dashed ${GUIDE}; opacity: 0.7"></span>`;

const phone = (guides) => `<div style="position: relative; width: 360px; height: 800px; border-radius: 28px; overflow: hidden; background: #FFFFFF; box-shadow: 0px 1px 2px rgba(17,26,85,0.10), 0px 6px 20px rgba(17,26,85,0.10); flex-shrink: 0">
<img src="asset:welcome-full" alt="Map of Beirut with the USJ campuses: CFDSS Huvelin, CSM, CSH and CIS on Rue de Damas, CST Mar Roukoz" style="position: absolute; left: 0; top: 0; width: 360px; height: 800px; object-fit: cover; object-position: top; display: block">
${statusBar}
<div data-sheet style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 0 ${PAD.side}px; background: #FFFFFF; border-radius: 28px 28px 0 0; box-shadow: 0px -6px 24px 0px rgba(17,26,85,0.14); display: flex; flex-direction: column; align-items: stretch">
${sheetContent(guides)}
</div>
${guides ? keylines : ''}${handle}
</div>`;

// what is on the screen, row by row
const SPEC = [
  ['Map', 'A still picture of the real map, rendered from our map style (D, S0-21) and bundled in the app: the Beirut campuses (CFDSS, CSM, CSH, CIS, CST) with their pins and names. It opens instantly, works offline and asks no map server anything before the member signs in. Not interactive; decorative to screen readers (the headline carries the meaning). The map credit is real text over the picture, just above the sheet, as on every map: OpenStreetMap links to its licence page.'],
  ['Sheet', 'White, 28 dp top corners (radius.xl), the bottom-sheet shadow, 24 dp sides; it does not move, so no handle. It ends 16 dp above the gesture area.'],
  ['USJ logo', 'The French colour logo, unaltered, 132 dp of artwork (120 dp minimum, 07 §2.2), on the left keyline. No CoUSJ wordmark and no lockup line on this screen: the app\'s name is on its icon and in About (M66b).'],
  ['Headline', '"Carpool with the USJ community", Inter ExtraBold 36/44 (font.brand.display), navy, two lines.'],
  ['Line', '"Only USJ members can see and offer rides." 14/20, muted.'],
  ['Button', '"Sign in with your USJ account", primary, full width, 48 dp, the sign-in icon (login-variant). Its label is the button role, 16/24 on Android (S0-60); it fits on one line up to about 110 % text size, then wraps to two lines and the button grows, never cut.'],
  ['Helper', '"You\'ll continue on the USJ Microsoft sign-in page", 12/16, centred under the button. Non-production builds add "Test sign-in: fictitious accounts only" under it.'],
  ['Links', 'Privacy · Charter · Help, teal 14/20, centred; each gets a 48 dp touch area.'],
];
const specRows = SPEC.map(([k, v]) => `<div style="display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 12px; padding: 10px 0; border-top: 1px solid ${LINE}"><span style="font-size: 14px; line-height: 21px; font-weight: 700; color: ${NAVY}">${k}</span><span style="font-size: 14px; line-height: 21px; color: ${INK}">${v}</span></div>`).join('\n');

// empty states: no art, an icon tile and one line, then the action (07 §5.11's title and body merged into one line,
// without the illustration; M12's line is 05 M12 S-EMPTY, since the map-first Home has no empty card, S0-31). The tile
// glyph is the tab's own (07 §4: tab.trips, tab.chats, tab.requests); the line is the body role (Android bodyLarge 16/24, 0.5).
const tile = (icon) => `<span style="width: 48px; height: 48px; flex-shrink: 0; border-radius: 14px; background: #FFFFFF; box-shadow: 0px 1px 2px rgba(17,26,85,0.14), 0px 2px 6px rgba(17,26,85,0.08); display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${NAVY}"></i-con></span>`;
const btn = (label, primary) => `<span style="height: 48px; padding: 0 20px; border-radius: 999px; ${primary ? `background: ${NAVY}; color: #FFFFFF` : `border: 1px solid #767680; color: ${NAVY}; box-sizing: border-box`}; ${T.button}; display: flex; align-items: center; justify-content: center">${label}</span>`;
const EMPTY = [
  { where: 'My trips, Upcoming (M12)', icon: 'calendar-outline', line: 'No trips in the next 7 days.', actions: [['Find a ride', true], ['Offer a ride', false]] },
  { where: 'Chats (M14)', icon: 'message-text-outline', line: 'No chats yet. A chat opens when a driver accepts a request.', actions: [['Find a ride', true]] },
  { where: 'My requests (M13)', icon: 'inbox-outline', line: 'No requests. Requests you send and invites you receive appear here.', actions: [['Find a ride', true]] },
];
const emptyCard = (e) => `<div style="display: flex; flex-direction: column; gap: 10px">
<p style="margin: 0; font-size: 13px; line-height: 18px; font-weight: 600; letter-spacing: 0.2px; color: ${MUTED}">${e.where}</p>
<div style="flex: 1; box-sizing: border-box; width: 360px; padding: 40px 24px; border-radius: 24px; background: #FFFFFF; border: 1px solid ${LINE}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; text-align: center">
${tile(e.icon)}
<p style="margin: 0; max-width: 280px; font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; letter-spacing: 0.5px; color: ${INK}">${e.line}</p>
<span style="display: flex; gap: 12px">${e.actions.map(([l, p]) => btn(l, p)).join('')}</span>
</div>
</div>`;

const h2 = (t) => `<h2 style="margin: 0; font-size: 26px; line-height: 32px; font-weight: 800; letter-spacing: -0.5px; color: ${NAVY}">${t}</h2>`;
const box = 'padding: 32px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)';
const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ welcome</title>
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
<div style="width: 1440px; height: ${H}px; box-sizing: border-box; padding: 56px; display: flex; flex-direction: column; gap: 32px; background: ${BG}; font-family: Inter, system-ui, sans-serif; color: ${INK}">
<header style="display: flex; align-items: flex-end; justify-content: space-between; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 2 of 13 · Foundations · Welcome visual</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Welcome: the real map of your campuses</h1>
<p style="margin: 0; max-width: 1000px; font-size: 17px; line-height: 26px; color: ${MUTED}">Chosen: W2. The welcome screen (M02) shows the Beirut campuses on the real map, full screen, under a white sheet that starts with USJ's logo: no CoUSJ wordmark and no lockup line here. The hill-road illustration is retired; the first-run screens (M05–M07) keep their headline and content without art, and the empty states are an icon and one line, then the action.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 9 Oct 2026 · S0-59</span></span>
</header>
<section style="display: grid; grid-template-columns: 360px 360px minmax(0, 1fr); gap: 40px; ${box}">
<div style="display: flex; flex-direction: column; gap: 16px">
${h2('W2 (chosen)')}
${phone(false)}
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}"><b style="font-weight: 600; color: ${INK}">Read aloud:</b> "Saint Joseph University of Beirut." "Carpool with the USJ community, heading." "Only USJ members can see and offer rides." "Sign in with your USJ account, button: opens your browser." Then the helper and the three links. The map is skipped.</p>
</div>
<div style="display: flex; flex-direction: column; gap: 16px">
${h2('Keylines')}
${phone(true)}
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}">Everything starts on the 24 dp keylines; the gaps (dp) are on a 4 dp grid: 24 · 20 · 8 · 24 · 12 · 12 · 16, then the 24 dp gesture area. The logo, the headline and the line share the left keyline; the button spans both; the helper and the links are centred under it.</p>
</div>
<div style="display: flex; flex-direction: column; gap: 12px">
${h2('What is on it')}
<div style="display: flex; flex-direction: column">${specRows}</div>
</div>
</section>
<section style="display: flex; flex-direction: column; gap: 20px; ${box}">
<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px">${h2('Empty states: an icon and one line (chosen)')}<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">The first-run screens (M05–M07) drop the art too and keep their content</p></div>
<div style="display: grid; grid-template-columns: repeat(3, 360px); justify-content: space-between; gap: 28px">${EMPTY.map(emptyCard).join('\n')}</div>
</section>
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}">The map is a real render (OpenFreeMap © OpenMapTiles, data from OpenStreetMap, the credit always visible), never under the logo or the text. The app is English and light only in v1 (S0-25), so one picture serves both platforms; later languages and dark mode add renders, not code. The keyline colour is for this drawing only.</p>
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
writeFileSync(SRC, body);
console.log('wrote', SRC);
