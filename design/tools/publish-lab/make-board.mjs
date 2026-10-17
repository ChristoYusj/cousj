// Section 7, sub-section D: after Publish (M21), with the live-location consent at the first publish (M38) and the notifications sheet
// (S0-78) (Step 0, Tue 13 Oct 2026; A by S0-100, B by S0-101, C by S0-102).
//   node make-board.mjs -> design/canvas-src/S7-Published.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M20, M21, M38; 08 §20.8 `live.disclosure` (`live_location@v2`), S0-58: the consent is a condition of offering
// rides, asked at the first publish, in both directions; S0-78: the notifications sheet the first time a member publishes, while
// notifications are off and never asked; S0-67 the snackbar; S0-99 a short snackbar instead of a screen that repeats a card). Open:
//   D what Publish leads to: 05's Published page (Find passengers now, Add the return trip, Done), or straight to the trip with a
//     snackbar, the actions on the trip itself.
// The trip page drawn in D2 is a first sketch of the driver's M26; section 8 settles it.
// CHOSEN (same day, S0-103): D1 "A Published page" (05; not the recommended D2). The consent check stands as drawn. The options
// generator is kept outside the repo in the S0-103 backup as publish-lab-options-v1.mjs (D2 stays below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, T, frame, aStatus, iStatus, back, BAR, SHADOW_UP, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { credit, handle } from '../results-lab/make-board.mjs';
import { scrim, sheetGrab, titleStyle, outlinedBtn } from '../detail-lab/make-board.mjs';
import { statusOver } from '../home-lab/make-board.mjs';
import { reviewPage, barWith } from '../seats-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S7-Published.src.html');
const H = Number(process.env.BOARD_H || 2432);   // the measured height (measure.sh S7-Published 1840)
const W = 1840;
const FILL = '#EBECF2', INV = '#303036', ON_INV = '#F3F0F7';
const k = (ios) => (ios ? 393 / 360 : 1);
const s = (ios) => T(ios);

// ---------- the sheets ----------
const sheetBox = (ios, label, inner) => `${scrim}<div role="dialog" aria-label="${label}" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 14px">${sheetGrab(ios)}${inner}</div>`;
// M38: 08 §20.8's text as it stands (`live_location@v2`), in a box that scrolls, then the two buttons
const DISCLOSURE = 'To offer rides, you share your live location while you drive. Only the booked passengers of the trip see your position on the map, from when you tap Start trip until the trip ends: arrival at the campus, the last drop-off, or the time limit (30 minutes after the planned arrival, and never more than 2 hours). During the trip only, the app keeps using your location when it is in the background or the screen is off. Your location is sent live and never stored. During the trip your phone also uses your location, on the device only, to detect arrival at the campus; only the \'arrived\' event is sent, never the position. If you don\'t accept, you can still ride as a passenger, but you can\'t offer rides. If your phone\'s location is off during a trip, the trip still goes ahead and your passengers see that your location isn\'t shared. You can withdraw this in the Privacy centre; it then applies from your next trip.';
const consentSheet = (ios) => sheetBox(ios, 'Live location while you drive', `<span style="${titleStyle(ios)}; color: ${INK}">Live location while you drive</span><span role="region" aria-label="About live location" style="position: relative; height: ${ios ? 250 : 236}px; overflow: hidden; box-sizing: border-box; padding: 12px 14px; border-radius: 16px; border: 1px solid #C6C5D0"><span style="display: block; ${s(ios).sec}; font-size: ${ios ? 15 : 14}px; line-height: 20px; color: ${INK}">${DISCLOSURE}</span><span aria-hidden="true" style="position: absolute; left: 0; right: 0; bottom: 0; height: 44px; background: linear-gradient(rgba(255,255,255,0), #FFFFFF)"></span><span aria-hidden="true" style="position: absolute; right: 4px; top: 10px; width: 3px; height: 70px; border-radius: 999px; background: rgba(27,27,33,0.25)"></span></span><span style="display: flex; flex-direction: column; gap: 12px">${button(ios, 'Share my location', 'crosshairs-gps')}${outlinedBtn(ios, 'Not now')}</span>`);
// S0-78: the notifications sheet, the first time a member publishes, while notifications are off and never asked
const notifSheet = (ios) => sheetBox(ios, 'Get told when someone asks for a seat', `<span style="${titleStyle(ios)}; color: ${INK}">Get told when someone asks for a seat</span><span style="${st(ios).sec}; color: ${MUTED}">A notification when a passenger asks for a seat or answers your invite. You can change this in Settings.</span><span style="display: flex; flex-direction: column; gap: 12px; margin-top: 6px">${button(ios, 'Turn on notifications', 'bell-outline')}${outlinedBtn(ios, 'Not now')}</span>`);
const snackbar = (ios, t, bottom = BAR(ios) + 8) => `<div role="status" style="position: absolute; left: 8px; right: 8px; bottom: ${bottom}px; min-height: 48px; box-sizing: border-box; padding: 0 16px; border-radius: 4px; background: ${INV}; color: ${ON_INV}; display: flex; align-items: center; font-family: ${ios ? SFT : ROBOTO}; font-size: 14px; line-height: 20px; box-shadow: 0px 4px 14px 0px rgba(0,0,0,0.2)">${t}</div>`;

// ---------- D1: 05's Published page ----------
const textBtn = (ios, t) => `<span role="button" style="height: 48px; display: flex; align-items: center; justify-content: center; ${s(ios).button}; color: ${NAVY}">${t}</span>`;
const publishedPage = (ios, overlay = '') => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}<div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 230 : 200}px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center"><span aria-hidden="true" style="width: 72px; height: 72px; border-radius: 999px; background: #E8FAF7; display: flex; align-items: center; justify-content: center"><i-con name="check-circle" size="44" color="${TEAL}"></i-con></span><span style="font-family: ${ios ? SFT : ROBOTO}; font-size: 24px; line-height: 32px; font-weight: ${ios ? 600 : 400}; color: ${NAVY}">Your trip is published</span><span style="${s(ios).sec}; color: ${MUTED}">Mon 12 Oct, then every Monday · To CST Mar Roukoz</span></div><div style="position: absolute; left: 16px; right: 16px; bottom: ${ios ? 34 : 24}px; display: flex; flex-direction: column; gap: 12px">${button(ios, 'Find passengers now', 'account-search-outline')}${outlinedBtn(ios, 'Add the return trip')}${textBtn(ios, 'Done')}</div>${overlay}`);

// ---------- D2: straight to the trip (a first sketch of the driver's M26) ----------
const lead = (icon) => `<span aria-hidden="true" style="width: 36px; height: 36px; flex-shrink: 0; border-radius: 999px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="20" color="${INK}"></i-con></span>`;
const returnRow = (ios) => `<span role="button" style="flex-shrink: 0; min-height: 56px; display: flex; align-items: center; gap: 14px; border-top: 1px solid #ECECF2; margin-top: 6px"><span style="display: flex">${lead('swap-horizontal')}</span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s(ios).body}; color: ${INK}">Add the return trip</span><span style="${s(ios).sec}; color: ${MUTED}">From CST Mar Roukoz, every Monday</span></span><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span>`;
const tripPage = (ios, { snack = false, overlay = '' } = {}) => {
  const fh = ios ? 852 : 800, r = ios ? 34 : 28, inner = 24 + 4 + 20 + 20 + 62, top = fh - BAR(ios) - ((ios ? 26 : 44) + inner + 16);
  const img = `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:s7-review-full" alt="" style="position: absolute; left: 0; top: 0px; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k(ios))}px; display: block">`;
  const status = `<span style="display: flex; align-items: center; gap: 6px; ${s(ios).sec}; font-weight: 600; color: ${TEAL}"><i-con name="check-circle" size="18" color="${TEAL}"></i-con>Published · 3 seats free</span>`;
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show more')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column; gap: 4px"><span style="${st(ios).name}; color: ${INK}">Mon 12 Oct · To CST Mar Roukoz</span>${status}<span style="${s(ios).sec}; color: ${MUTED}">Leave 07:30 · at CST by 07:55 · every Monday</span>${returnRow(ios)}</div></div>`;
  return frame(ios, `${img}${statusOver(ios)}${back(ios)}${credit(ios, top)}${sheet}${barWith(ios, 'Find passengers', 'account-search-outline')}${snack ? snackbar(ios, 'Trip published', fh - top + 8) : ''}${overlay}`);
};

const D_OPTS = [
  { key: 'D1', name: 'Chosen · a Published page (05)', chosen: true,
    a: () => publishedPage(false), al: 'Android · after Publish', i: () => publishedPage(true, notifSheet(true)), il: 'iPhone · the first time: the notifications sheet',
    says: `Your choice (S0-103), 05 as written: a page with the teal check (good news), "Your trip is published", the trip in one line, then Find passengers now, Add the return trip (only after a trip to the campus: step 1 prefilled for the way back, the time empty) and Done (to the trip). The first time you publish, while notifications are off and never asked, the notifications sheet comes over it (iPhone, S0-78). Not chosen: D2, straight to the trip with a snackbar.` },
  { key: 'D2', name: 'Straight to your trip, with a snackbar',
    a: () => tripPage(false, { snack: true }), al: 'Android · after Publish', i: () => tripPage(true, { overlay: notifSheet(true) }), il: 'iPhone · the first time: the notifications sheet',
    says: `No screen that only says it worked (as with "Request posted", S0-99): Publish takes you to the trip itself, with a short "Trip published" message just above the trip (anchored to the sheet, so it hides nothing). The trip says "Published · 3 seats free" (the teal check, good news), Find passengers is in the bar, and "Add the return trip" is a row on it (after a trip to the campus). The first time, the notifications sheet comes over it (iPhone). This trip page is a first sketch; section 8 settles the driver's trip page.` },
];

// ---------- the consent at the first Publish (M38) ----------
const consentRow = `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)"><div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">✓</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">Already decided: live location, asked at the first Publish</h3></div><div style="display: flex; gap: 32px; align-items: flex-start"><div style="display: flex; flex-direction: column; gap: 8px"><p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">Android · the review, after tapping Publish</p>${reviewPage(false, consentSheet(false))}</div><div style="display: flex; flex-direction: column; gap: 8px"><p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">iPhone · the same</p>${reviewPage(true, consentSheet(true))}</div><p style="margin: 0; max-width: 640px; font-size: 15px; line-height: 23px; color: ${INK}">S0-58: sharing your live location while you drive is a condition of offering rides, so the first time you tap Publish (and after the text changes) this sheet comes over the review: "Live location while you drive", then 08's text exactly as it stands (live_location@v2), in a box that scrolls, and Share my location / Not now. Not now goes back to the review and publishes nothing. This text is the consent the law and the app stores ask for, so it is not cut down like the other lines; a shorter version would be a change to 08, made deliberately. The phone's own location prompt comes later, at Start trip, never here.</p></div></section>`;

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
<title>CoUSJ offer a ride published</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 7 of 13 · Offer a ride · D: Publish, and after</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Your trip is out there</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M20, M21, M38; 08 §20.8; S0-58, S0-67, S0-78, S0-102): the review (step 3 of 3) holds the map of your route, the facts and Publish; the first time you publish, the live-location consent comes first; after publishing, Find passengers and Add the return trip (after a trip to the campus: step 1 prefilled for the way back, the time empty); the first time, the notifications sheet. Chosen (S0-103): D1, the Published page.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Tue 13 Oct 2026 · S0-103</span></span>
</header>
${h2('1 · After Publish (D)', 'Step 3 of 3, then')}
${D_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · The first Publish: live location', 'For checking')}
${consentRow}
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
export { consentSheet, notifSheet, snackbar, publishedPage, tripPage };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
