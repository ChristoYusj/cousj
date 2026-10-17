// Section 8, sub-section D: the trip page (M26) for the driver and a booked passenger, and the person card (M35) (Step 0, Thu 15 Oct 2026;
// A to C by S0-106 to S0-108).
//   node make-board.mjs -> design/canvas-src/S8-TripPage.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M26, M35; S0-66 the map sheet and its bar; S0-67 the title and state strip; S0-93 no chevron; S0-95 a prospect's
// view (section 6); S0-100 the 28 dp start marker; S0-106 "Every Monday" on a weekly trip; 05: booked viewers see the riders' exact stops
// and names; Trip day and Emergency come with section 9; X1 car, X4 rating). The trip: Karim Haddad, Mon 12 Oct, leaves Zouk Mosbeh
// 07:30, at CST Mar Roukoz by 07:55, every Monday; booked: Maya Khoury (stop 1, Jal el Dib, 07:41) and Rami Fares (stop 2, near
// Dekwaneh, 07:47). New render s8-m26 (map-lab, the main route, start and campus; the stops drawn by the board at the probe px). Open:
//   T where the role's other actions go (Edit trip, the weekly trip, Cancel): rows at the foot of the sheet, or a "⋯" menu on the map.
// CHOSEN (same day, S0-110): T1 "Rows in the sheet" (recommended) with the student's change: "just remove weekly trip card so it's not
// overwhelming": no Weekly trip / Weekly seat row; the "Every Monday" line stays as information. The options generator is kept outside
// the repo in the S0-110 backup (T2 stays below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, T, frame, back, BAR, SHADOW_UP, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { RESULTS, firstLine, driverRow, credit, handle } from '../results-lab/make-board.mjs';
import { scrim, sheetGrab } from '../detail-lab/make-board.mjs';
import { statusOver } from '../home-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S8-TripPage.src.html');
const H = Number(process.env.BOARD_H || 2458);   // the measured height (measure.sh S8-TripPage 1840)
const W = 1840;
const FILL = '#EBECF2', RED = '#BA1A1A', SOFT = '#ECECF2';
const k = (ios) => (ios ? 393 / 360 : 1);
const s = (ios) => T(ios);
const K = RESULTS[0];
const STOPS = [{ x: 192, y: 228, n: 1 }, { x: 107, y: 311, n: 2 }];   // __info.probe of s8-m26

// ---------- the map and its stops ----------
const stopCircle = (ios, p) => { const x = Math.round(p.x * k(ios)), y = Math.round(p.y * k(ios)); return `<span aria-hidden="true" style="position: absolute; left: ${x - 12}px; top: ${y - 12}px; width: 24px; height: 24px; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 2.5px solid ${NAVY}; box-shadow: 0px 1px 4px rgba(17,26,85,0.25); display: flex; align-items: center; justify-content: center; font-family: Roboto, Arial, sans-serif; font-size: 12px; font-weight: 700; color: ${NAVY}">${p.n}</span>`; };
const myPin = (ios, p) => { const x = Math.round(p.x * k(ios)), y = Math.round(p.y * k(ios)); return `<span aria-hidden="true" style="position: absolute; left: ${x - 20}px; top: ${y - 40}px; width: 40px; height: 40px"><i-con name="map-marker" size="40" color="${TEAL}"></i-con><span style="position: absolute; left: 11px; top: 6px; width: 18px; height: 18px; border-radius: 999px; background: #FFFFFF; display: flex; align-items: center; justify-content: center"><i-con name="account" size="13" color="${TEAL}"></i-con></span></span>`; };
const mapPic = (ios, passenger) => `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:s8-m26" alt="" style="position: absolute; left: 0; top: 0; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k(ios))}px; display: block">${passenger ? `${myPin(ios, STOPS[0])}${stopCircle(ios, STOPS[1])}` : STOPS.map((p) => stopCircle(ios, p)).join('')}`;

// ---------- the sheet's pieces ----------
const check = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="16" color="${TEAL}"></i-con></span>`;
const repeat = (ios, t) => `<span style="display: flex; align-items: center; gap: 4px; ${s(ios).sec}; color: ${MUTED}"><i-con name="repeat" size="16" color="${MUTED}"></i-con>${t}</span>`;
const head = (ios, t) => `<span style="padding-top: 6px; ${ios ? `font-family: ${SFT}; font-size: 13px; line-height: 18px; font-weight: 600` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500`}; color: ${MUTED}">${t}</span>`;
const numDot = (n) => `<span aria-hidden="true" style="width: 24px; height: 24px; flex-shrink: 0; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 2.5px solid ${NAVY}; display: flex; align-items: center; justify-content: center; font-family: Roboto, Arial, sans-serif; font-size: 12px; font-weight: 700; color: ${NAVY}">${n}</span>`;
const riderRow = (ios, n, name, v, where) => `<span role="button" style="display: flex; align-items: center; gap: 12px; min-height: 52px; border-bottom: 1px solid ${SOFT}">${numDot(n)}<span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${st(ios).name}; color: ${INK}">${name}${v ? check : ''}</span><span style="${s(ios).sec}; color: ${MUTED}">${where}</span></span><i-con name="chevron-right" size="22" color="${MUTED}"></i-con></span>`;
const actRow = (ios, icon, t, sub = '', red = false) => `<span role="button" style="display: flex; align-items: center; gap: 14px; min-height: 52px; border-bottom: 1px solid ${SOFT}"><span aria-hidden="true" style="width: 36px; height: 36px; flex-shrink: 0; border-radius: 999px; background: ${red ? '#FFDAD6' : FILL}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="20" color="${red ? RED : INK}"></i-con></span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s(ios).body}; color: ${red ? RED : INK}">${t}</span>${sub ? `<span style="${s(ios).sec}; color: ${MUTED}">${sub}</span>` : ''}</span>${red ? '' : `<i-con name="chevron-right" size="22" color="${MUTED}"></i-con>`}</span>`;
const title = (ios) => `<span style="${st(ios).name}; color: ${INK}">Mon 12 Oct · To CST Mar Roukoz</span>`;

const driverBody = (ios, t) => `${title(ios)}<span style="${s(ios).sec}; color: ${INK}">Leaves 07:30 · at CST by 07:55</span>${repeat(ios, 'Every Monday')}${head(ios, 'Passengers · 1 seat left')}${riderRow(ios, 1, 'Maya Khoury', true, 'Jal el Dib, by the bus stop · 07:41')}${riderRow(ios, 2, 'Rami Fares', false, 'Dekwaneh, by the pharmacy · 07:47')}${t === 'T1' ? `${actRow(ios, 'pencil-outline', 'Edit trip')}${actRow(ios, 'close-circle-outline', 'Cancel trip', '', true)}` : ''}`;
const passengerBody = (ios, t) => `${title(ios)}${firstLine(ios, K)}${driverRow(ios, K)}${repeat(ios, 'Your weekly seat · every Monday')}${head(ios, 'Also in the car')}${riderRow(ios, 2, 'Rami Fares', false, 'Dekwaneh, by the pharmacy · 07:47')}${t === 'T1' ? `${actRow(ios, 'close-circle-outline', 'Cancel my seat', '', true)}` : ''}`;
const bodyH = (role, t) => role === 'driver' ? 24 + 20 + 20 + 30 + 2 * 52 + (t === 'T1' ? 2 * 52 : 0) + (t === 'T1' ? 8 : 6) * 6 : 24 + 44 + 52 + 20 + 30 + 52 + (t === 'T1' ? 1 * 52 : 0) + (t === 'T1' ? 7 : 6) * 6;

// T2: a "⋯" button on the map, its menu
const moreBtn = (ios) => `<span role="button" aria-label="More" style="position: absolute; right: 16px; top: ${ios ? 62 : 32}px; width: ${ios ? 44 : 48}px; height: ${ios ? 44 : 48}px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 4px 14px 0px rgba(17,26,85,0.14); display: flex; align-items: center; justify-content: center"><i-con name="dots-horizontal" size="24" color="${INK}"></i-con></span>`;
const menu = (ios, role) => { const it = (t, red = false) => `<span role="menuitem" style="display: flex; align-items: center; min-height: 48px; padding: 0 16px; ${s(ios).body}; color: ${red ? RED : INK}">${t}</span>`; return `<div role="menu" style="position: absolute; right: 16px; top: ${ios ? 112 : 86}px; width: 200px; padding: 8px 0; border-radius: ${ios ? 14 : 4}px; background: #FFFFFF; box-shadow: 0px 8px 24px rgba(17,26,85,0.2)">${role === 'driver' ? `${it('Edit trip')}${it('Weekly trip')}${it('Cancel trip', true)}` : `${it('Weekly seat')}${it('Cancel my seat', true)}`}</div>`; };

const page = (ios, role, t, { menuOpen = false, overlay = '' } = {}) => {
  const fh = ios ? 852 : 800, r = ios ? 34 : 28, top = fh - BAR(ios) - ((ios ? 26 : 44) + bodyH(role, t) + 24);
  const body = role === 'driver' ? driverBody(ios, t) : passengerBody(ios, t);
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show less')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column; gap: 6px">${body}</div></div>`;
  const barEl = `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${role === 'driver' ? button(ios, 'Find passengers', 'account-search-outline') : button(ios, 'Message Karim', 'message-text-outline')}</div>`;
  return frame(ios, `${mapPic(ios, role !== 'driver')}${statusOver(ios)}${back(ios)}${t === 'T2' ? moreBtn(ios) : ''}${credit(ios, top)}${sheet}${barEl}${menuOpen ? menu(ios, role) : ''}${overlay}`);
};

// M35: the person card, as 05 has it (a sheet)
const personSheet = (ios) => `${scrim}<div role="dialog" aria-label="Karim Haddad" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 14px">${sheetGrab(ios)}<span style="display: flex; align-items: center; gap: 14px"><span aria-hidden="true" style="width: 56px; height: 56px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${st(ios).f}; font-size: 20px; font-weight: 500; display: flex; align-items: center; justify-content: center">KH</span><span style="display: flex; flex-direction: column"><span style="font-family: ${ios ? SFT : ROBOTO}; font-size: 22px; line-height: 28px; font-weight: ${ios ? 600 : 400}; color: ${INK}">Karim Haddad</span><span style="display: flex; align-items: center; gap: 4px; ${s(ios).secStrong}; color: ${TEAL}"><i-con name="check-decagram" size="18" color="${TEAL}"></i-con>Verified</span></span></span><span style="display: flex; flex-direction: column; gap: 10px">${[['check-decagram-outline', 'Has completed a trip on CoUSJ'], ['school-outline', 'Signed in with a USJ account'], ['car-side', 'Toyota Yaris · Grey'], ['repeat', 'Drives this trip every Monday']].map(([i, t]) => `<span style="display: flex; align-items: center; gap: 12px; ${s(ios).sec}; font-size: ${ios ? 15 : 14}px; color: ${INK}"><i-con name="${i}" size="20" color="${MUTED}"></i-con>${t}</span>`).join('')}</span></div>`;

const T_OPTS = [
  { key: 'T1', name: 'Chosen · rows at the foot of the sheet', chosen: true,
    says: `Your choice (S0-110), with your change: no Weekly trip or Weekly seat row ("so it's not overwhelming"); "Every Monday" stays as a line. The page's main action stays in the bar: Find passengers for the driver, Message Karim for a passenger (Trip day takes it over from an hour before, section 9). The other actions are rows at the foot of the sheet, under the people: Edit trip for the driver, then Cancel trip or Cancel my seat last, in red (it asks first, S0-67). How a weekly trip is changed or stopped is settled in E. Everything is visible when the sheet is pulled up; nothing hides behind a menu. Not chosen: T2, a ⋯ menu.` },
  { key: 'T2', name: 'A "⋯" menu on the map', chosen: false,
    says: `The sheet shows only the trip and the people; the other actions sit behind a "⋯" button at the top end of the map (iPhone: open), as many apps do. The sheet is shorter and the map shows more; but the actions are hidden, and you removed "More" from Home for the same reason (S0-88).` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const tRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · the driver, at half', page(false, 'driver', o.key))}${col(o.key === 'T2' ? 'iPhone · Maya, booked, the menu open' : 'iPhone · Maya, booked, at half', page(true, 'passenger', o.key, { menuOpen: o.key === 'T2' }))}${says(o.says)}</div>`);
const personRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: the person card' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('iPhone · Maya taps Karim', page(true, 'passenger', 'T1', { overlay: personSheet(true) }))}${says(`05 M35, opened from a driver or a rider row: the full name, the Verified check with "Has completed a trip on CoUSJ" (only when earned, S0-35), "Signed in with a USJ account" for everyone, the X1 car, and "Drives this trip every Monday" for a weekly trip (S0-58). No role, and the faculty only if the member added it. Report and Block are drawn with safety, section 11.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ trip page</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 8 of 13 · Requests and trips · D: the trip page</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Your trip, and who's in it</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M26, M35; S0-66, S0-67, S0-93, S0-95, S0-106): the map with the route, the start, the numbered stops and the campus; the sheet's title is the day and the campus; the driver sees the passengers with their stops and times, a booked passenger the pickup range, the driver and the other riders; the weekly trip shows "Every Monday"; one main action in the bar. Chosen (S0-110): T1, Edit trip and Cancel as rows at the foot of the sheet; no weekly row.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Thu 15 Oct 2026 · S0-110</span></span>
</header>
${h2('1 · The other actions (T)', 'Edit, weekly, cancel')}
${T_OPTS.filter((o) => o.chosen).map(tRow).join('\n')}
${h2('2 · The person card', 'For checking')}
${personRow}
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
export { page, personSheet, stopCircle, myPin, actRow, riderRow };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
