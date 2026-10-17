// Section 6, sub-section C: the search results (M23), a passenger going to CST Mar Roukoz (Step 0, Mon 12 Oct 2026; A by S0-90/S0-91,
// B by S0-92/S0-93).
//   node make-board.mjs -> design/canvas-src/S6-Results.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M23; S0-58, S0-63 … S0-65 the TripCard; S0-66 the sheet and the bar; S0-93 no chevron, the handle is the
// button): the server ranks by extra detour, then time fit within ±30 min; the map shows the campus, my pickup and each driver's
// start; peek = "3 drivers going to CST Mar Roukoz" and the best match's driver row; half = the ranked TripCards; Post my request in
// the bar at every height; not on a row: the car, the weekly days, the detour, the time fit, a status line. The map picture is a
// new render (tools/map-lab, results routes, no chips: the old drafts carried "≈" and "+4 min", both retired by S0-58). Open:
//   R whether each card carries 05's RouteSketch (the stops in a line) under the driver;
//   H whether the list says how it is ranked (05: "Ranked by the driver's detour, then the closest time." with an info button).
// CHOSEN (same day, S0-94): R2 "No sketch" and H2 "No line" (both recommended); the board is redrawn as chosen; the options
// generator is kept outside the repo in the S0-94 backup as results-lab-options-v1.mjs (R1 and H1 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, frame, aStatus, iStatus, back, grabber, bar, BAR, SHADOW_UP } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S6-Results.src.html');
const H = Number(process.env.BOARD_H || 2376);   // the measured height (measure.sh S6-Results 1840)
const W = 1840;
const TILE_SHADOW = 'box-shadow: 0px 1px 2px 0px rgba(17,26,85,0.14), 0px 2px 6px 0px rgba(17,26,85,0.08)';

// ---------- the TripCard (S0-58, S0-63 … S0-65): F3's two rows, the driver row with the seats chip at its end ----------
const RESULTS = [
  { ini: 'KH', name: ['Karim', 'Haddad'], v: true, range: '07:39', to: '07:43', by: '07:55', left: 2, from: 'Jounieh' },
  { ini: 'RS', name: ['Rita', 'Saad'], v: false, range: '07:50', to: '07:54', by: '08:05', left: 1, from: 'Zouk Mosbeh', tight: true },
  { ini: 'GA', name: ['Georges Abi', 'Nader'], v: true, range: '07:24', to: '07:28', by: '07:45', left: 3, from: 'Antelias' },
];
const seats = (ios, n) => `<span style="display: flex; align-items: center; gap: 4px; flex-shrink: 0; min-height: 24px; box-sizing: border-box; padding: 3px 10px 3px 8px; border-radius: 999px; background: #E8FAF7; color: ${TEAL}; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: ${ios ? 600 : 500}"><i-con name="seat-passenger" size="18" color="${TEAL}"></i-con><span>${n} left</span></span>`;
const check = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="18" color="${TEAL}"></i-con></span>`;
const firstLine = (ios, r) => { const s = st(ios); return `<span style="display: flex; flex-direction: column"><span style="display: flex; justify-content: space-between; ${s.cap}; color: ${MUTED}"><span>Pickup</span><span>Arrives by</span></span><span style="display: flex; align-items: baseline; justify-content: space-between"><span style="${s.time}; color: ${NAVY}; white-space: nowrap">${r.range}&thinsp;–&thinsp;${r.to}</span><span style="${s.promise}; color: ${NAVY}">${r.by}</span></span></span>`; };
const driverRow = (ios, r, top = true) => { const s = st(ios); return `<span style="display: flex; align-items: center; gap: 12px; min-height: 48px; ${top ? 'border-top: 1px solid #ECECF2; padding-top: 4px' : ''}"><span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${s.f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">${r.ini}</span><span style="flex-grow: 1; min-width: 0; ${s.name}; color: ${INK}">${r.name[0]} <span style="white-space: nowrap">${r.name[1]}${r.v ? check : ''}</span></span>${seats(ios, r.left)}<i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span>`; };
// 05's RouteSketch: the driver's start, my pickup, the campus, in a line
const sketch = (ios, r) => { const s = st(ios); const dot = (c, sq = false) => `<span style="width: 10px; height: 10px; flex-shrink: 0; border-radius: ${sq ? 3 : 999}px; background: ${c}"></span>`; const lineEl = `<span style="flex-grow: 1; height: 2px; background: ${NAVY}; opacity: 0.35"></span>`; return `<span aria-hidden="true" style="display: flex; flex-direction: column; gap: 4px; padding: 6px 0 2px"><span style="display: flex; align-items: center; gap: 6px">${dot(NAVY)}${lineEl}${dot(TEAL)}${lineEl}${dot(NAVY, true)}</span><span style="display: flex; justify-content: space-between; ${s.cap}; color: ${MUTED}"><span>${r.from}</span><span>You</span><span>CST</span></span></span>`; };
const tight = (ios) => `<span style="align-self: flex-start; display: flex; align-items: center; gap: 4px; height: 24px; padding: 0 10px 0 8px; border-radius: 999px; background: #FFDEA6; color: #281800; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 600"><i-con name="clock-alert-outline" size="16" color="#281800"></i-con>Might be tight for the driver's promise</span>`;
const card = (ios, r, withSketch) => `<div role="button" style="flex-shrink: 0; box-sizing: border-box; padding: 12px 12px 6px 14px; border-radius: 16px; border: 1px solid ${LINE}; display: flex; flex-direction: column; gap: 8px">${firstLine(ios, r)}${r.tight ? tight(ios) : ''}${withSketch ? sketch(ios, r) : ''}${driverRow(ios, r)}</div>`;

// ---------- the screen ----------
const mapPic = (ios, empty = false) => `<img src="asset:${empty ? 's6-results-empty' : 's6-results'}" alt="" style="position: absolute; left: 0; top: 0; width: ${ios ? 393 : 360}px; height: ${ios ? 873 : 800}px; display: block">`;
const credit = (ios, top) => `<span style="position: absolute; right: 8px; top: ${top - 28}px; height: 20px; box-sizing: border-box; padding: 2px 6px; border-radius: 4px; background: rgba(255,255,255,0.82); font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; color: ${INK}; white-space: nowrap">OpenFreeMap © OpenMapTiles Data from OpenStreetMap</span>`;
const handle = (ios, label) => `${grabber(ios)}<span role="button" aria-label="${label}" style="position: absolute; left: 50%; margin-left: -40px; top: 0; width: 80px; height: ${ios ? 24 : 48}px"></span>`;
const summary = (ios) => `<span style="${st(ios).name}; color: ${INK}">3 drivers going to CST Mar Roukoz</span>`;
const rankLine = (ios) => `<span style="display: flex; align-items: center; gap: 6px; ${st(ios).sec}; color: ${MUTED}"><span>Ranked by the driver's detour, then the closest time.</span><span role="button" aria-label="How the list is ranked" style="display: flex"><i-con name="information-outline" size="18" color="${NAVY}"></i-con></span></span>`;
const screen = (ios, { level = 'half', sketchOn = false, rank = false, empty = false }) => {
  const fh = ios ? 852 : 800, r = ios ? 34 : 28;
  const top = level === 'peek' ? fh - BAR(ios) - ((ios ? 30 : 48) + 24 + 8 + 52 + 10) : empty ? fh - BAR(ios) - 300 : (ios ? 360 : 330);
  let inner;
  if (empty) inner = `<div style="display: flex; flex-direction: column; align-items: center; gap: 14px; padding-top: 8px; text-align: center"><span aria-hidden="true" style="width: 48px; height: 48px; border-radius: 14px; background: #FFFFFF; ${TILE_SHADOW}; display: flex; align-items: center; justify-content: center"><i-con name="car-off" size="24" color="${NAVY}"></i-con></span><span style="${st(ios).sec}; font-size: ${ios ? 17 : 16}px; line-height: ${ios ? 22 : 24}px; color: ${INK}">No driver matches yet for 07:30&thinsp;–&thinsp;08:30 to CST Mar Roukoz.</span><span role="button" style="display: flex; align-items: center; gap: 6px; ${st(ios).button}; color: ${NAVY}"><i-con name="bell-outline" size="20" color="${NAVY}"></i-con>Alert me about new matches</span><span style="${st(ios).cap}; color: ${MUTED}">X7</span></div>`;
  else if (level === 'peek') inner = `${summary(ios)}<div style="height: 6px"></div>${driverRow(ios, RESULTS[0], false)}`;
  else inner = `${summary(ios)}${rank ? `<div style="height: 2px"></div>${rankLine(ios)}` : ''}<div style="height: 10px"></div><div style="display: flex; flex-direction: column; gap: 10px">${RESULTS.map((x) => card(ios, x, sketchOn)).join('')}</div>`;
  return frame(ios, `${mapPic(ios, empty)}${ios ? iStatus : aStatus}${back(ios)}${credit(ios, top)}<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, level === 'half' ? 'Show more' : 'Show more')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column">${inner}</div></div>${bar(ios, 'S1', false, 'Post my request', 'map-marker-plus-outline')}`);
};

const R_OPTS = [
  { key: 'R2 · H2', name: 'Chosen · no route sketch, no ranking line', chosen: true, a: { sketchOn: false }, i: { sketchOn: false },
    says: `Your choice (S0-94). Each result is the TripCard as decided (S0-58 … S0-65): "Pickup" over the range, "Arrives by" over the time, then the driver with the seats chip; a "Might be tight for the driver's promise" chip when adding you would break it (the driver decides). The route itself is on the map above (the best match in navy, the others in grey), and every stop is on Trip detail, so the card stays short and three fit at half. The list opens with "3 drivers going to CST Mar Roukoz" and the best match first, with no line about the ranking (the server's order, never re-sorted). Not chosen: R1, 05's route sketch; H1, the ranking line with its info button.` },
  { key: 'R1', name: 'With 05\'s route sketch', a: { sketchOn: true }, i: { sketchOn: true },
    says: `05's RouteSketch under the times: the driver's start, your pickup and the campus as dots on a line, each named. It tells where the driver comes from without the map; but it adds a row to every card, two fit at half instead of three, and the map already shows it.` },
];
const H_OPTS = [
  { key: 'H2', name: 'No ranking line', rec: true, o: { rank: false },
    says: `The list starts with "3 drivers going to CST Mar Roukoz" and the best match first. The order is the server's (the smallest detour, then the closest time, 05) and is never re-sorted; the app does not need to say so, as taxi apps don't.` },
  { key: 'H1', name: 'As 05: "Ranked by the driver\'s detour, then the closest time."', o: { rank: true },
    says: `05's header line under the summary, with an info button that explains the ranking. Honest about why Karim comes first; but a sentence most members will not need, on every search.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const rRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · at half', screen(false, o.a))}${col('iPhone · at half', screen(true, o.i))}${says(o.says)}</div>`);
const hRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · at half', screen(false, o.o))}${col('iPhone · at half', screen(true, o.o))}${says(o.says)}</div>`);
const checks = cardBox(`<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · at peek', screen(false, { level: 'peek' }))}${col('iPhone · no driver yet', screen(true, { empty: true }))}${says(`At peek (S0-66's fitted peek): the summary and the best match's driver row, with the seats chip. With no driver (05 S-EMPTY): the sheet's empty state, an icon tile and one line, "No driver matches yet for 07:30 – 08:30 to CST Mar Roukoz.", and X7's "Alert me about new matches"; Post my request stays in the bar, now the obvious next step (E).`, 460)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ search results</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 6 of 13 · Find a ride · C: the results</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Drivers already going your way</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M23; S0-58 … S0-66, S0-93): the drivers who already make the trip, ranked by the server (the smallest detour, then the closest time, ±30 min), each as the TripCard; the map with your pickup, the campus and each driver's start; peek shows the summary and the best match; Post my request in the bar at every height; the handle is the sheet's button. Chosen (S0-94): R2, no route sketch on the cards; H2, no ranking line.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Mon 12 Oct 2026 · S0-94</span></span>
</header>
${h2('1 · The cards and the list (R, H)', 'At half: the ranked list')}
${R_OPTS.filter((o) => o.chosen).map(rRow).join('\n')}
${h2('2 · Peek, and no driver yet', 'Already decided (05, S0-66)')}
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
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { writeFileSync(SRC, body); console.log('wrote', SRC); }
export { RESULTS, seats, firstLine, driverRow, credit, handle };
