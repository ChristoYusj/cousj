// Section 5, sub-section C: "Needs your attention" and More on Home's card (Step 0, Mon 12 Oct 2026; A by S0-84/S0-85, B by S0-86).
//   node make-board.mjs -> design/canvas-src/S5-Attention.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M11): a "Needs your attention" row only when a count is non-zero ("2 requests to answer · 1 trip changed"),
// its counts equal to the Requests and Trips badges; More (a button, never drag-only) expands the card upwards to the attention
// list, "Your ride requests" (the member's active passenger request pins, M25), X3 Impact USJ and X7 Saved rides; Less
// collapses it [I: to confirm here, Q12]. Open:
//   A how waiting things show on the card (a strip at the top, a row, or nothing beyond the badges);
//   M whether More stays, or each of its parts goes to the screen it belongs to.
// CHOSEN (same day, S0-87): the student chose "strip at the top but remove the undershadow of the card of it" (A1 without the
// strip's 2 dp bottom line, as S0-74's refused box) and "M2 · No More (Recommended)". The board is redrawn as chosen; the options
// generator is kept outside the repo in the S0-87 backup as attention-lab-options-v1.mjs (A2, A3 and M1 stay below, unused).
// S0-91 (Mon 12 Oct 2026): the student: "instead of saved searches, make it saved rides"; the X7 label reads "Saved rides".
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TINT, ON_TINT, ROBOTO, SFT } from '../phone-kit/kit.mjs';
import * as L from '../list-lab/make-board.mjs';
import { mapImg, bell, statusOver, field, offerRow, circle, RED } from '../home-lab/make-board.mjs';
import { st, RIDE, slab, line, gap } from '../nextride-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S5-Attention.src.html');
const H = Number(process.env.BOARD_H || 1750);   // the measured height (measure.sh S5-Attention 1840)
const W = 1840;

// the waiting things, per phone: Android a passenger whose driver changed a trip; iPhone a driver with two requests to answer
const WAIT = { a: 'Karim Haddad changed Tuesday\'s trip', i: '2 requests to answer' };
// A1: S0-67's info strip, the whole strip a button
const strip = (ios, text) => `<span role="button" style="min-height: 48px; flex-shrink: 0; box-sizing: border-box; padding: 0 8px 0 12px; display: flex; align-items: center; gap: 8px; border-radius: 8px; background: ${TINT}; color: ${ON_TINT}; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 600"><i-con name="bell-ring-outline" size="16" color="${ON_TINT}"></i-con><span style="flex-grow: 1">${text}</span><i-con name="chevron-right" size="20" color="${ON_TINT}"></i-con></span>`;
// A2: a row like Offer a ride, with the count in the red badge
const count = (n, ios) => `<span aria-hidden="true" style="min-width: 20px; height: 20px; box-sizing: border-box; padding: 0 6px; border-radius: 999px; background: ${RED}; color: #FFFFFF; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 20px; font-weight: 600; text-align: center">${n}</span>`;
const attnRow = (ios, text, n) => `<span role="button" style="min-height: 56px; display: flex; align-items: center; gap: 14px">${circle('bell-ring-outline', TINT, ON_TINT)}<span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${st(ios).name}; color: ${NAVY}">Needs your attention</span><span style="${st(ios).sec}; color: ${MUTED}">${text}</span></span>${count(n, ios)}<i-con name="chevron-right" size="20" color="${MUTED}"></i-con></span>`;
const ride = (ios) => RIDE[ios ? 'drive' : 'pass'](ios);
const more = (ios, label = 'More', icon = 'chevron-up') => `<span role="button" style="height: 40px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; gap: 4px; ${st(ios).button}; color: ${NAVY}"><i-con name="${icon}" size="20" color="${NAVY}"></i-con>${label}</span>`;

const CARD = {
  A1: (ios) => `${strip(ios, WAIT[ios ? 'i' : 'a'])}${gap(8)}${ride(ios)}${gap(12)}${field(ios)}${line}${offerRow(ios)}`,
  A2: (ios) => `${ride(ios)}${gap(12)}${field(ios)}${gap(6)}${attnRow(ios, WAIT[ios ? 'i' : 'a'], ios ? 2 : 1)}${line}${offerRow(ios)}`,
  A3: (ios) => `${ride(ios)}${gap(12)}${field(ios)}${line}${offerRow(ios)}`,
  M1: (ios) => `${strip(ios, WAIT[ios ? 'i' : 'a'])}${gap(8)}${ride(ios)}${gap(12)}${field(ios)}${line}${offerRow(ios)}${more(ios)}`,
};
// the map offset per drawing [Android, iPhone]: the campuses stay in view, the picture's own credit line hides behind the card
const OFF = { A1: [-170, -110], A2: [-170, -110], A3: [-150, -60], M1: [-190, -110] };
const home = (ios, k) => {
  const inner = `${mapImg(ios, OFF[k][ios ? 1 : 0])}${statusOver(ios)}${bell(ios)}${slab(ios, CARD[k](ios))}`;
  return ios ? L.iPhone(`${inner}${L.iTabBar('Home')}`) : L.androidPhone(`${inner}${L.aNav('Home')}`);
};
// M1 expanded (iPhone): the card grown to the top, scrolled to its expanded part
const label = (ios, t) => `<span style="${ios ? `font-family: ${SFT}; font-size: 13px; line-height: 18px; font-weight: 600` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px`}; color: ${MUTED}; padding: 8px 0 2px">${t}</span>`;
const listRow = (ios, icon, t1, t2 = '') => `<span role="button" style="min-height: 52px; display: flex; align-items: center; gap: 14px">${circle(icon)}<span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${st(ios).sec}; font-size: ${ios ? 17 : 16}px; line-height: ${ios ? 22 : 24}px; color: ${INK}">${t1}</span>${t2 ? `<span style="${st(ios).sec}; color: ${MUTED}">${t2}</span>` : ''}</span><i-con name="chevron-right" size="20" color="${MUTED}"></i-con></span>`;
const impact = (ios) => `<span style="box-sizing: border-box; padding: 12px 14px; border-radius: 16px; background: ${BG}; display: flex; flex-direction: column; gap: 2px"><span style="${st(ios).name}; color: ${NAVY}">Impact USJ</span><span style="${st(ios).sec}; color: ${INK}">Together: 12,400 km shared · 1.9 t CO₂ avoided · $3,100 saved</span></span>`;
const expanded = (ios) => {
  const inner = `${more(ios, 'Less', 'chevron-down')}${label(ios, 'Needs your attention')}${listRow(ios, 'bell-ring-outline', '2 requests to answer')}${listRow(ios, 'star-outline', 'Rate your trip with Rana Nassar', 'X4')}${label(ios, 'Your ride requests')}${listRow(ios, 'map-marker-account-outline', 'To CSM Medical Sciences · Wed 14 Oct', 'Shown to drivers until 07:45')}${gap(10)}${impact(ios)}${gap(4)}${listRow(ios, 'bookmark-outline', 'Saved rides', 'X7')}${line}${ride(ios)}`;
  const card = ios
    ? `<div style="position: absolute; left: 0; right: 0; top: 112px; bottom: 0; box-sizing: border-box; padding: 4px 16px 0; border-radius: 34px 34px 0 0; background: #FFFFFF; box-shadow: 0px -2px 14px 0px rgba(17,26,85,0.12); overflow: hidden; display: flex; flex-direction: column">${inner}</div>`
    : '';
  return L.iPhone(`${mapImg(true, -110)}${statusOver(true)}${bell(true)}${card}${L.iTabBar('Home')}`);
};

const A_OPTS = [
  { key: 'A1 · M2', name: 'Chosen · a strip at the top of the card, no bottom line; no More', chosen: true, k: 'A1',
    says: `Your choice (S0-87): what waits for the member shows in S0-67's info strip without its bottom line (your change, as for the sign-in page's red box, S0-74): one tinted line, first on the card, above the next ride. It only appears when something waits, and it reads the same counts as the Requests and Trips badges. Tapping it goes straight there when there is one kind of thing (the Requests tab, or the changed trip), or to a short list when there are several. There is no More and no Less: the card is only what A, B and this line make it. Not chosen: A2, a row in the card; A3, nothing beyond the badges; M1, More.` },
  { key: 'A2', name: 'A row in the card', k: 'A2',
    says: `"Needs your attention" as a row like Offer a ride, with what waits in grey under it and the count in the red badge, between "Where to?" and Offer a ride. It reads as part of the card's menu, but a badge-and-chevron row is easy to skip, and it sits under the search.` },
  { key: 'A3', name: 'Nothing beyond the badges', k: 'A3',
    says: `No line on Home: the red badges on the Requests tab (and Trips) and the bell's count already say something waits. The calmest Home, as in taxi apps; but a driver may miss a request that expires before departure (requests expire 15 minutes before it, 03 DL-11).` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const aRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · riding today; the driver changed a trip', home(false, o.k))}${col('iPhone · driving tomorrow; two requests to answer', home(true, o.k))}${says(o.says)}</div>`);
const li = (t) => `<li style="margin: 0 0 6px">${t}</li>`;
const M1 = cardBox(`${keyHead({ key: 'M1', name: 'Keep More, as 05 has it' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · More at the bottom of the card', home(false, 'M1'))}${col('iPhone · after More: the card grown upwards', expanded(true))}${says(`05's More: a button under the card that grows it upwards to the attention list, your ride requests (the pins you posted for drivers, M25), Impact USJ (X3) and Saved rides (X7); Less shrinks it back. Everything stays one tap from Home, but the card becomes a second menu over the map, and with a ride coming the grown card covers almost the whole screen.`)}</div>`);
const M2 = cardBox(`${keyHead({ key: 'M2', name: 'Chosen · no More: each part where it belongs', chosen: true })}<div style="display: flex; gap: 48px; align-items: flex-start">${says(`The card stays as A, B and the attention line make it, with no More and no Less. Each part of More moves to the screen it belongs to, where the member already looks for it:`, 520)}<ul style="margin: 0; padding-left: 20px; max-width: 900px; font-size: 15px; line-height: 23px; color: ${INK}">${li('<b style="font-weight: 600">What needs attention</b>: the line chosen in A, and the badges.')}${li('<b style="font-weight: 600">Your ride requests</b> (the pins you posted for drivers, M25): the Requests tab, in "Sent", with their expiry. Added to M13 by S0-87.')}${li('<b style="font-weight: 600">Impact USJ</b> (X3): Profile, which already has the Impact card (07 §12.2, M11 / M15).')}${li('<b style="font-weight: 600">Saved rides</b> (X7): the "Where to?" screen, under Recent (M22).')}${li('<b style="font-weight: 600">How CoUSJ works</b>, for a new member: decided with the first day, in D.')}</ul></div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ Home attention</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 5 of 13 · Home · C: what needs your attention, and More</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Something is waiting</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M11): when something waits for the member (requests to answer, a trip the driver changed, an invite, a rating to give), Home says so, with the same counts as the Requests and Trips badges; nothing shows when nothing waits. 05 also has More, a button that grows the card to the attention list, your ride requests, Impact USJ (X3) and Saved rides (X7), marked "to confirm" here (Q12). Chosen (S0-87): A1, a strip at the top of the card without its bottom line; M2, no More, each of its parts where it belongs.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Mon 12 Oct 2026 · S0-87</span></span>
</header>
${h2('1 · How waiting things show (A)', 'Drawn with the next ride of B')}
${A_OPTS.filter((o) => o.chosen).map(aRow).join('\n')}
${h2('2 · No More (M)', 'Q12 settled')}
${M2}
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
