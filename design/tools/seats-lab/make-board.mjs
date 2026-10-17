// Section 7, sub-section C: seats, car and price of Offer a ride (M19; +X1 car, X3 price, X7 instant booking) (Step 0, Tue 13 Oct 2026;
// A by S0-100, B by S0-101).
//   node make-board.mjs -> design/canvas-src/S7-Seats.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M19, M20, M57; 07 SeatStepper 1-4, default 3; X1 the default car, "Add a car" -> M47; X3 the server's suggested
// price per seat, which the driver can lower (min $1.00) or make free, never raise, and "How is this calculated?" -> M57; X7 the
// instant booking switch; S0-66 the map sheet and its bar, S0-93 no chevron). The trip is Karim Haddad's from S0-100/S0-101. New
// renders (map-lab, Tue 13 Oct 2026): s7-review-full and s7-review-card, the driver's route before any passenger (routes=direct, a new
// OSRM route Zouk Mosbeh -> CST Mar Roukoz; the main route of the other boards goes through a pickup). Open:
//   P where seats, car and price go: their own page then a review (05: 3 steps), or on the last page with Publish (2 steps);
//   Q how the price shows: one row that opens a sheet, or the suggestion inline with Lower it and Free.
// CHOSEN (same day, S0-102): P1 "Own page + review" (05: 3 steps; not the recommended P2) and Q1 "One row + sheet" (recommended);
// Q1 is redrawn on P1's page. The review (step 3) is drawn as 05 has it; its details come with D. The options generator is kept
// outside the repo in the S0-102 backup as seats-lab-options-v1.mjs (P2 and Q2 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, T, frame, aStatus, iStatus, back, BAR, SHADOW_UP, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { credit, handle } from '../results-lab/make-board.mjs';
import { scrim, sheetGrab, titleStyle, outlinedBtn } from '../detail-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { statusOver } from '../home-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S7-Seats.src.html');
const H = Number(process.env.BOARD_H || 2458);   // the measured height (measure.sh S7-Seats 1840)
const W = 1840;
const FILL = '#EBECF2';
const k = (ios) => (ios ? 393 / 360 : 1);
const s = (ios) => T(ios);

// ---------- the controls ----------
const roundBtn = (icon, label, off = false) => `<span role="button" aria-label="${label}" ${off ? 'aria-disabled="true"' : ''} style="width: 40px; height: 40px; box-sizing: border-box; border-radius: 999px; border: 1px solid ${off ? 'rgba(27,27,33,0.12)' : F.OUT}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="20" color="${off ? 'rgba(27,27,33,0.38)' : NAVY}"></i-con></span>`;
const lead = (icon) => `<span aria-hidden="true" style="width: 36px; height: 36px; flex-shrink: 0; border-radius: 999px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="20" color="${INK}"></i-con></span>`;
const rowShell = (inner, role = 'button', last = false) => `<span role="${role}" style="flex-shrink: 0; min-height: 56px; display: flex; align-items: center; gap: 14px; ${last ? '' : 'border-bottom: 1px solid #F0F0F4'}">${inner}</span>`;
const twoLines = (ios, t1, t2) => `<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column"><span style="${s(ios).body}; color: ${INK}">${t1}</span>${t2 ? `<span style="${s(ios).sec}; color: ${MUTED}">${t2}</span>` : ''}</span>`;
const seatsRow = (ios, n = 3) => rowShell(`${lead('seat-passenger')}${twoLines(ios, 'Seats', '')}<span role="adjustable" aria-label="Seats, ${n}" style="display: flex; align-items: center; gap: 14px">${roundBtn('minus', 'One seat less')}<span style="min-width: 16px; text-align: center; ${s(ios).name}; font-size: ${ios ? 20 : 22}px; color: ${INK}">${n}</span>${roundBtn('plus', 'One seat more')}</span>`, 'group');
const carRow = (ios) => rowShell(`${lead('car-side')}${twoLines(ios, 'Toyota Yaris', 'Grey · your default car')}<i-con name="chevron-right" size="24" color="${MUTED}"></i-con>`);
const priceRow = (ios) => rowShell(`${lead('cash')}${twoLines(ios, '$1.65 per seat', 'Drops as more join')}<i-con name="chevron-right" size="24" color="${MUTED}"></i-con>`);
const instantRow = (ios, last = true) => rowShell(`${lead('flash-outline')}${twoLines(ios, 'Instant booking', 'Passengers book without waiting for you')}${F.sw(ios)}`, 'switch', last);
const summary = (ios) => `<span style="flex-shrink: 0; display: flex; flex-direction: column; gap: 2px; padding-bottom: 6px"><span style="${st(ios).name}; color: ${INK}">Mon 12 Oct · To CST Mar Roukoz</span><span style="${s(ios).sec}; color: ${MUTED}">Leave 07:30 · at CST by 07:55 · every Monday</span></span>`;

// Q2: the price inline: the suggestion large, Lower it and Free, the link
const smallOut = (ios, t, on = false) => `<span role="button" style="height: 40px; box-sizing: border-box; padding: 0 16px; border-radius: 999px; border: 1px solid ${on ? TINT : F.OUT}; background: ${on ? TINT : '#FFFFFF'}; display: flex; align-items: center; gap: 6px; font-family: ${ios ? SFT : ROBOTO}; font-size: ${ios ? 15 : 14}px; font-weight: ${ios ? 600 : 500}; color: ${on ? ON_TINT : NAVY}">${on ? `<i-con name="check" size="18" color="${ON_TINT}"></i-con>` : ''}${t}</span>`;
const link = (ios, t) => `<span role="link" style="align-self: flex-start; min-height: 44px; display: flex; align-items: center; ${s(ios).sec}; font-weight: 600; color: ${NAVY}">${t}</span>`;
const priceInline = (ios, open = false) => `<span style="flex-shrink: 0; display: flex; flex-direction: column; gap: 8px; padding: 8px 0 4px; border-bottom: 1px solid #F0F0F4"><span style="${s(ios).cap}; color: ${MUTED}">Price per seat</span><span style="display: flex; align-items: baseline; gap: 8px"><span style="font-family: ${ios ? SFT : ROBOTO}; font-size: 28px; line-height: 34px; font-weight: ${ios ? 600 : 500}; color: ${INK}">$1.65</span><span style="${s(ios).sec}; color: ${MUTED}">with 1 passenger · drops as more join</span></span>${open ? F.field(ios, 'Your price (up to $1.65)', '$1.40', '') : ''}<span style="display: flex; gap: 8px">${smallOut(ios, 'Lower it', open)}${smallOut(ios, 'Free')}</span>${link(ios, 'How is this calculated?')}</span>`;

// ---------- P1: its own page (05), then the review ----------
const barWith = (ios, lab, icon) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${button(ios, lab, icon)}</div>`;
const stepOf = (ios, t) => `<span style="position: absolute; right: 16px; top: ${ios ? 54 + 15 : 24 + 22}px; ${s(ios).sec}; color: ${MUTED}">${t}</span>`;
const whitePage = (ios, steps, body, lab, icon, overlay = '') => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Offer a ride')}${stepOf(ios, steps)}<div style="position: absolute; left: 0; right: 0; top: ${ios ? 118 : 100}px; bottom: ${BAR(ios)}px; overflow: hidden; box-sizing: border-box; padding: 4px 16px 0; display: flex; flex-direction: column">${body}</div>${barWith(ios, lab, icon)}${overlay}`);
const seatsPage = (ios, overlay = '') => whitePage(ios, '2 of 3', `${seatsRow(ios)}${carRow(ios)}${priceRow(ios)}${instantRow(ios)}`, 'Next', 'arrow-right', overlay);
const fact = (ios, icon, t1, t2 = '', last = false) => rowShell(`${lead(icon)}${twoLines(ios, t1, t2)}`, 'text', last);
const reviewPage = (ios, overlay = '') => { const w = ios ? 361 : 328; return whitePage(ios, '3 of 3', `<span style="flex-shrink: 0; width: ${w}px; height: ${Math.round(168 * w / 328)}px; border-radius: 16px; overflow: hidden; margin-bottom: 6px"><img src="asset:s7-review-card" alt="Your route from Zouk Mosbeh to CST Mar Roukoz" style="width: ${w}px; height: ${Math.round(168 * w / 328)}px; display: block"></span>${fact(ios, 'map-marker-path', 'Zouk Mosbeh, main road', 'To CST Mar Roukoz')}${fact(ios, 'calendar-blank-outline', 'Mon 12 Oct, then every Monday', 'Leave 07:30 · at CST by 07:55')}${fact(ios, 'seat-passenger', '3 seats · $1.65 per seat', 'Instant booking off')}${fact(ios, 'car-side', 'Toyota Yaris', 'Grey', true)}`, 'Publish', 'check', overlay); };

// ---------- P2: the last page: the map, and a sheet with the trip, seats, car, price and Publish ----------
const sheetH = (ios, inner) => (ios ? 26 : 44) + 52 + inner + 12;
const mapPage = (ios, body, innerH, overlay = '') => {
  const fh = ios ? 852 : 800, r = ios ? 34 : 28, top = fh - BAR(ios) - sheetH(ios, innerH);
  const img = `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:s7-review-full" alt="" style="position: absolute; left: 0; top: 0; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k(ios))}px; display: block">`;
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show more')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column">${summary(ios)}${body}</div></div>`;
  return frame(ios, `${img}${statusOver(ios)}${back(ios)}${credit(ios, top)}${sheet}${barWith(ios, 'Publish', 'check')}${overlay}`);
};
const lastPage = (ios) => mapPage(ios, `${seatsRow(ios)}${carRow(ios)}${priceRow(ios)}${instantRow(ios)}`, 4 * 56);
const lastPageQ2 = (ios, open = false) => mapPage(ios, `${seatsRow(ios)}${carRow(ios)}${priceInline(ios, open)}${instantRow(ios)}`, 3 * 56 + (open ? 232 : 168));

// Q1: the price sheet (over the last page)
const priceSheet = (ios) => `${scrim}<div role="dialog" aria-label="Price per seat" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 14px">${sheetGrab(ios)}<span style="display: flex; flex-direction: column; gap: 2px"><span style="${titleStyle(ios)}; color: ${INK}">Price per seat</span><span style="${st(ios).sec}; color: ${MUTED}">Suggested $1.65 with 1 passenger. It drops as more join.</span></span>${F.field(ios, 'Your price (up to $1.65)', '$1.65', '')}<span style="display: flex; gap: 8px">${smallOut(ios, 'Free')}</span>${link(ios, 'How is this calculated?')}${button(ios, 'Done', 'check')}</div>`;
const q1SheetP1 = (ios) => seatsPage(ios, priceSheet(ios));   // S0-102: Q1 on P1's page
const q1Sheet = (ios) => mapPage(ios, `${seatsRow(ios)}${carRow(ios)}${priceRow(ios)}${instantRow(ios)}`, 4 * 56, priceSheet(ios));

const P_OPTS = [
  { key: 'P1', name: 'Chosen · their own page, then a review (05)', chosen: true,
    a: () => seatsPage(false), al: 'Android · step 2 of 3', i: () => reviewPage(true), il: 'iPhone · step 3 of 3, the review',
    says: `Your choice (S0-102), 05 as written: step 2 of 3 holds the seats (− 3 +), the car (X1), the price (X3) and instant booking (X7), then Next; step 3 is the review: a small map of your route, the facts, and Publish (its details come with D: the review, the live-location consent before the first publish, and Published). Until the extras are built (the car, the price and instant booking have their own build steps), step 2 holds the seats alone. Not chosen: P2, all of it on the last page.` },
  { key: 'P2', name: 'On the last page, with Publish', rec: true,
    a: () => lastPage(false), al: 'Android · step 2 of 2', i: () => lastPage(true), il: 'iPhone · step 2 of 2',
    says: `Like a ride app's confirm screen: the last page is your route on the map, with a sheet: the trip in one line ("Mon 12 Oct · To CST Mar Roukoz", then the times and "every Monday"), then the seats, the car, the price and instant booking, and Publish in the bar. Publishing becomes 2 steps; there is no separate review, because this page is the review (back goes to step 1 to change the route or the time). 05's line "Accepted passengers will be added as stops on your route." is left out, as you trim explainers. The live-location consent before the first publish (S0-58) comes with D.` },
];
const Q_OPTS = [
  { key: 'Q1', name: 'Chosen · one row, a sheet to change it', chosen: true,
    a: () => q1SheetP1(false), al: 'Android · after tapping the price row', i: () => seatsPage(true), il: 'iPhone · the row, step 2 of 3',
    says: `Your choice (S0-102): the price is one row like the car, "$1.65 per seat", "Drops as more join" (iPhone). Most drivers keep the suggestion, so it stays small. Tapping it opens a short sheet (Android): "Suggested $1.65 with 1 passenger. It drops as more join.", your price (up to $1.65, at least $1.00), Free, "How is this calculated?" (M57) and Done. Not chosen: Q2, the price inline.` },
  { key: 'Q2', name: 'The suggestion inline, Lower it and Free',
    a: () => lastPageQ2(false), al: 'Android · the price inline', i: () => lastPageQ2(true, true), il: 'iPhone · after Lower it',
    says: `The price as its own block in the sheet: "Price per seat", "$1.65" large, "with 1 passenger · drops as more join", then Lower it and Free, and "How is this calculated?". Lower it opens the amount field in place (iPhone). The price is more visible; the sheet is taller, and the map shows less of your route.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col(o.al, o.a())}${col(o.il, o.i())}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ offer a ride seats</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 7 of 13 · Offer a ride · C: seats, car and price</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">How many seats, and for how much?</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M19, M57; 07 SeatStepper; S0-66, S0-93): seats from 1 to 4, 3 by default, with − and +; the car is your default car (X1; "Add a car" if you have none); the price per seat is the server's suggestion, which you can lower (not under $1.00) or make free, never raise, with "How is this calculated?" (X3); instant booking is a switch, off by default (X7). Chosen (S0-102): P1, their own page (step 2 of 3), then the review; Q1, the price as one row that opens a short sheet.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Tue 13 Oct 2026 · S0-102</span></span>
</header>
${h2('1 · Where seats, car and price go (P)', 'After the route and the time')}
${P_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · The price (Q)', 'On step 2')}
${Q_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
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
export { seatsRow, carRow, priceRow, instantRow, summary, mapPage, lastPage, priceSheet, reviewPage, whitePage, barWith };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
