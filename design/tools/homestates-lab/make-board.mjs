// Section 5, sub-section D: Home's states (Step 0, Mon 12 Oct 2026; A by S0-84/S0-85, B by S0-86, C by S0-87).
//   node make-board.mjs -> design/canvas-src/S5-States.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided: 05 M11 (no illustration, no empty card on Home; "Map unavailable" over a plain background with the card still
// working; the map framed on the member's latest pin, else every campus, never asking for location, 04 §4.5, Q12), S0-70 (offline
// is the grey StatusStrip "You're offline. Showing what was last loaded (updated 07:12)." in a map screen's sheet head; skeletons
// shaped like the screen after 300 ms; actions that need the server are greyed inside the screens that hold them). Open:
//   H how a new member learns how CoUSJ works (05's three steps were in More, removed by S0-87).
// CHOSEN (same day, S0-88): the student: "H2 but make it mandatory at the onboarding not a button to press": H2's sheet, opened by
// itself once, right after the first-run page (M06's Continue lands on Home with the sheet up; only "Got it" closes it); no strip
// on Home. And "No bottom line (Recommended)" for the offline strip. The options generator is kept outside the repo in the S0-88
// backup as homestates-lab-options-v1.mjs (H1, H3 and H2's strip stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TINT, ON_TINT, ROBOTO, SFT } from '../phone-kit/kit.mjs';
import * as L from '../list-lab/make-board.mjs';
import { mapImg, bell, statusOver, field, offerRow, circle } from '../home-lab/make-board.mjs';
import { st, RIDE, slab, line, gap } from '../nextride-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S5-States.src.html');
const H = Number(process.env.BOARD_H || 2402);   // the measured height (measure.sh S5-States 1840)
const W = 1840;
const SK = '#E6E7EE', OUTLINE = '#767680';

// the strips of the card's first line: S0-87's info strip (no bottom line); S0-70's neutral offline strip, drawn the same way
const strip = (ios, text, { icon = 'information-outline', bg = TINT, fg = ON_TINT, act = true } = {}) => `<span ${act ? 'role="button" ' : 'role="status" '}style="min-height: ${act ? 48 : 0}px; flex-shrink: 0; box-sizing: border-box; padding: ${act ? '0 8px 0 12px' : '8px 12px'}; display: flex; align-items: center; gap: 8px; border-radius: 8px; background: ${bg}; color: ${fg}; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 600"><i-con name="${icon}" size="16" color="${fg}"></i-con><span style="flex-grow: 1">${text}</span>${act ? `<i-con name="chevron-right" size="20" color="${fg}"></i-con>` : ''}</span>`;
const OFF_TEXT = "You're offline. Showing what was last loaded (updated 07:12).";
const STEPS = [
  ['Find or offer', 'Choose your campus to see the drivers already going there, or offer the trip you make.'],
  ['Request or invite', 'Ask for a seat, or invite a passenger whose request matches your trip. Unanswered requests and invites expire on their own before departure.'],   // S0-109
  ['Ride together', 'Meet at the pickup point and ride to campus together.'],
];
const num = (n, ios) => `<span aria-hidden="true" style="width: 28px; height: 28px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${ios ? SFT : ROBOTO}; font-size: 14px; line-height: 28px; font-weight: 600; text-align: center">${n}</span>`;
const stepRow = (ios, [t, d], i, small) => `<span style="display: flex; align-items: flex-start; gap: 12px">${num(i + 1, ios)}<span style="display: flex; flex-direction: column; gap: 2px"><span style="${st(ios).name}; color: ${INK}">${t}</span>${small ? '' : `<span style="${st(ios).sec}; color: ${MUTED}">${d}</span>`}</span></span>`;

// the cards
const CARD = {
  H1: (ios) => `${field(ios)}${line}${offerRow(ios)}`,
  H2: (ios) => `${strip(ios, 'New here? See how CoUSJ works')}${gap(8)}${field(ios)}${line}${offerRow(ios)}`,
  H3: (ios) => `<span style="${st(ios).cap}; color: ${MUTED}; padding-bottom: 8px">How CoUSJ works</span><div style="display: flex; flex-direction: column; gap: 10px">${STEPS.map((s, i) => stepRow(ios, s, i, true)).join('')}</div>${gap(14)}${field(ios)}${line}${offerRow(ios)}`,
  OFF: (ios) => `${strip(ios, OFF_TEXT, { icon: 'cloud-off-outline', bg: '#E3E1EC', fg: INK, act: false })}${gap(8)}${RIDE.pass(ios).replace(/<span style="display: flex; align-items: center; gap: 6px;[^]*?Open trip day<\/span>/, '')}${gap(12)}${field(ios)}${line}${offerRow(ios)}`,
  LOAD: (ios) => `<div style="box-sizing: border-box; padding: 14px; border-radius: 16px; border: 1px solid ${LINE}; display: flex; flex-direction: column; gap: 12px"><span style="width: 180px; height: 14px; border-radius: 7px; background: ${SK}"></span><span style="display: flex; justify-content: space-between"><span style="width: 130px; height: 22px; border-radius: 8px; background: ${SK}"></span><span style="width: 48px; height: 22px; border-radius: 8px; background: ${SK}"></span></span><span style="display: flex; align-items: center; gap: 12px"><span style="width: 40px; height: 40px; border-radius: 999px; background: ${SK}"></span><span style="width: 120px; height: 14px; border-radius: 7px; background: ${SK}"></span></span></div>${gap(12)}${field(ios)}${line}${offerRow(ios)}`,
  NOMAP: (ios) => `${RIDE.drive(ios)}${gap(12)}${field(ios)}${line}${offerRow(ios)}`,
};
// the map offset per drawing [Android, iPhone]: the campuses stay in view, the picture's own credit line hides behind the card
// H1 and H2 have short cards: the picture's own credit line sits just above them (as S5-Card), so no second line is drawn
const OFF = { H1: [43, 43], H2: [-13, 6], H3: [-60, -40], OFF: [-140, -110], LOAD: [-50, -20], NOMAP: [0, 0] };
const OWN = ['H1', 'H2', 'NOMAP'];
const noMap = (ios) => `<div style="position: absolute; inset: 0; background: #F4F3F0"></div><div style="position: absolute; left: 0; right: 0; top: ${ios ? 150 : 130}px; display: flex; flex-direction: column; align-items: center; gap: 8px"><i-con name="map-marker-off-outline" size="28" color="${MUTED}"></i-con><span style="${st(ios).sec}; color: ${MUTED}">Map unavailable</span></div>`;
const home = (ios, k, overlay = '') => {
  const map = k === 'NOMAP' ? noMap(ios) : mapImg(ios, OFF[k][ios ? 1 : 0]);
  const inner = `${map}${statusOver(ios)}${bell(ios)}${slab(ios, CARD[k](ios), !OWN.includes(k))}`;
  return ios ? L.iPhone(`${inner}${L.iTabBar('Home')}${overlay}`) : L.androidPhone(`${inner}${L.aNav('Home')}${overlay}`);
};
// H2's sheet, opened from the strip (S0-67's sheet: a scrim, white, a handle, the title, one button)
const howSheet = (ios) => `<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(0,0,0,0.32)"></div><div role="dialog" aria-label="How CoUSJ works" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 28 : 32}px 24px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 18px"><span style="${ios ? `font-family: ${SFT}; font-size: 22px; line-height: 28px; font-weight: 600; letter-spacing: -0.3px` : `font-family: ${ROBOTO}; font-size: 24px; line-height: 32px; font-weight: 400`}; color: ${INK}">How CoUSJ works</span>${STEPS.map((s, i) => stepRow(ios, s, i, false)).join('')}<span role="button" style="min-height: 56px; margin-top: 6px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; ${ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 18px; line-height: 24px; font-weight: 500`}">Got it</span></div>`;

const H_OPTS = [
  { key: 'H1', name: 'Nothing to explain', k: 'H1',
    says: `A new member gets the card of A as it is: "Where to?" and Offer a ride, nothing else, as in taxi apps, where the first ride teaches the app. The calmest first day; but CoUSJ is not a taxi (drivers only take seats on trips they already make), and nothing says so.` },
  { key: 'H2', name: 'Chosen · "How CoUSJ works", shown once after the first-run page', chosen: true, k: 'H1', sheet: true,
    says: `Your choice (S0-88): no button to press. Right after the first-run page ("Before you start", S0-78), Continue lands on Home with the sheet already up: "How CoUSJ works", the three steps (05: Find or offer, Request or invite, Ride together) and "Got it". It shows once; only "Got it" closes it (the scrim, back and a swipe do nothing), so every new member reads it. After that, Home is the card of A. Not chosen: H1, nothing; H3, the steps in the card; and H2's line "New here? See how CoUSJ works".` },
  { key: 'H3', name: 'The three steps in the card', k: 'H3',
    says: `The three steps written in the card above "Where to?" until the first ride: always visible, no tap needed. But the card is taller on the first day, and the steps push "Where to?" down when it matters most.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const hRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${o.chosen ? `${col('Android · right after the first-run page', home(false, o.k, howSheet(false)))}${col('iPhone · after Got it: the card of A', home(true, o.k))}` : `${col('Android · a new member', home(false, o.k))}${col(o.sheet ? 'iPhone · after tapping the line' : 'iPhone · a new member', home(true, o.k, o.sheet ? howSheet(true) : ''))}`}${says(o.says)}</div>`);
const checks = cardBox(`<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · offline', home(false, 'OFF'))}${col('Android · loading, after 300 ms', home(false, 'LOAD'))}${col('iPhone · the map failed to load', home(true, 'NOMAP'))}${says(`Offline (S0-70): the grey strip "You're offline. Showing what was last loaded (updated 07:12)." takes the card's first line, above the next ride from the last load (the T−60 line and Open trip day wait for the connection). "Where to?" and Offer a ride stay as they are: the steps that need the server inside them (Search, Publish) are greyed there with their reason. The strip has no bottom line, like the attention line of S0-87 (your choice, S0-88). Loading: the next ride's box as a skeleton after 300 ms (S0-70); the map shows its saved tiles. Map unavailable (05): a plain background with "Map unavailable"; the card keeps working, and every campus is in "Where to?".`, 460)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ Home states</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 5 of 13 · Home · D: the states</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">First day, offline, no map</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M11, 04 §4.5, S0-70): no picture and no empty card on Home; the map shows the area of the member's latest pin, else every campus, and never asks for the phone's location (Q12); offline is S0-70's grey strip; loading shows skeletons after 300 ms; "Map unavailable" leaves the card working. Chosen (S0-88): "How CoUSJ works" opens by itself once, right after the first-run page, and only "Got it" closes it; the offline strip has no bottom line.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Mon 12 Oct 2026 · S0-88</span></span>
</header>
${h2('1 · A new member\'s first day (H)', 'No ride yet, nothing waiting')}
${H_OPTS.filter((o) => o.chosen).map(hRow).join('\n')}
${h2('2 · Offline, loading, the map failed', 'Decided (S0-70, 05), with your change to the offline strip (S0-88)')}
${checks}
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
