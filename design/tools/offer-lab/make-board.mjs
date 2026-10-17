// Section 7, sub-section A: the route step of Offer a ride (M16) and the driver's own point (M17) (Step 0, Tue 13 Oct 2026; section 6
// locked by S0-98; the student chose the order A route and start point, B time and repeat, C seats, car and price, D review and
// Published, E find passengers).
//   node make-board.mjs -> design/canvas-src/S7-Route.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M16, M17; S0-68 the route card with the swap button, 05's prompts "Where do you start?" / "Where are you
// heading?"; S0-81 the driver page the first time only; S0-92 the tip open the first 3 times then a row; S0-93 no chevron; the campus
// row opens the same campus list as "Where to?", prefilled with the last campus). The driver is Karim Haddad, the main route of
// tools/map-lab (Zouk Mosbeh to CST Mar Roukoz). New renders (map-lab, Tue 13 Oct 2026): s7-start-pin (zoom 16.6 on the start, no
// route), s7-start-area (zoom 14.5, the route drawn from where it leaves a 250 m area whose centre is 80 m east and 80 m south of
// the start; page.html's new startArea option) and s7-start-exact (the same view, the whole route and the start marker). Open:
//   L whether the route and the time share one page (3 publish steps) or the route stands alone (05's 4 steps);
//   V how people searching see the driver's own point (S0-92 left it `exact` until this section).
// CHOSEN (same day, S0-100): L1 "the route and the time on one page" (recommended) with the student's changes: "the route icon feels
// wrong, it's a bit off" (the start mark is now a plain 24 dp navy circle with the white car, the size of the campus square, no ring)
// and "remove the 'day' text" (the day chips have no caption); and V2 "the exact point" with "make the car badge icon just a bit larger
// instead of drawing a grey circle area too big": the start marker is 28 dp (was 22; map-lab page.html), the driver's pin picker
// shows that circle at the centre (07 PinPlacer), and the tip says people searching see this exact point. The options generator is
// kept outside the repo in the S0-100 backup as offer-lab-options-v1.mjs (L2 and V1 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, T, frame, aStatus, iStatus, back, grabber, bar, BAR, SHADOW_UP, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { RESULTS, firstLine, driverRow, credit, handle } from '../results-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S7-Route.src.html');
const H = Number(process.env.BOARD_H || 2484);   // the measured height (measure.sh S7-Route 1840)
const W = 1840;
const K = RESULTS[0];   // Karim Haddad, the driver here
const START = 'Zouk Mosbeh, main road';
const k = (ios) => (ios ? 393 / 360 : 1);
const s = (ios) => T(ios);

// ---------- the route card, the driver's version (S0-68): the start as the navy car mark of the maps, the campus square ----------
const carMark = (d = 24) => `<span style="width: ${d}px; height: ${d}px; border-radius: 999px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="car" size="${Math.round(d * 0.67)}" color="#FFFFFF"></i-con></span>`;   // S0-100: no ring, the campus square's size
const campMark = `<span style="width: 24px; height: 24px; border-radius: 6px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="school" size="16" color="#FFFFFF"></i-con></span>`;
const routeCard = (ios, { swapped = false, empty = false } = {}) => {
  const row = (cap, val, mark, aria, prompt = false) => `<span role="button" aria-label="${aria}" style="display: flex; align-items: center; gap: 16px; min-height: 64px; box-sizing: border-box; padding: 8px 56px 8px 16px"><span style="width: 24px; flex-shrink: 0; display: flex; justify-content: center">${mark}</span><span style="min-width: 0; display: flex; flex-direction: column"><span style="${s(ios).cap}; color: ${MUTED}">${cap}</span><span style="${s(ios).body}; color: ${prompt ? MUTED : INK}">${val}</span></span></span>`;
  const mine = swapped
    ? row('To · where you\'re heading', empty ? 'Where are you heading?' : START, carMark(), empty ? 'Where are you heading? Choose the point' : `To ${START}. Change the point`, empty)
    : row('From · your start', empty ? 'Where do you start?' : START, carMark(), empty ? 'Where do you start? Choose the point' : `From ${START}. Change the point`, empty);
  const camp = row(swapped ? 'From · campus' : 'To · campus', 'CST Mar Roukoz', campMark, `${swapped ? 'From' : 'To'} CST Mar Roukoz. Change the campus`);
  const ends = swapped ? [camp, mine] : [mine, camp];
  return `<span style="position: relative; display: flex; flex-direction: column; flex-shrink: 0; border-radius: 16px; border: 1px solid ${F.OUT}">${ends[0]}<span style="height: 1px; background: ${F.SOFT}; margin: 0 56px"></span>${ends[1]}<span aria-hidden="true" style="position: absolute; left: 27px; top: 44px; height: 42px; border-left: 2px dotted ${F.OUT}"></span><span role="button" aria-label="Swap the direction: ${swapped ? 'to' : 'from'} CST Mar Roukoz" style="position: absolute; right: 4px; top: 50%; margin-top: -24px; width: 48px; height: 48px; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 1px solid ${LINE}; box-shadow: 0px 2px 6px 0px rgba(17,26,85,0.10); display: flex; align-items: center; justify-content: center"><i-con name="swap-vertical" size="24" color="${NAVY}"></i-con></span></span>`;
};

// ---------- M16: the page (the small top bar with the step count, Next in the bar) ----------
const nextBar = (ios, on = true) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${on ? button(ios, 'Next', 'arrow-right') : `<span aria-disabled="true" style="height: 56px; border-radius: 999px; background: rgba(27,27,33,0.12); color: rgba(27,27,33,0.38); display: flex; align-items: center; justify-content: center; gap: 8px; ${s(ios).button}"><i-con name="arrow-right" size="18" color="rgba(27,27,33,0.38)"></i-con>Next</span>`}</div>`;
const stepOf = (ios, t) => `<span style="position: absolute; right: 16px; top: ${ios ? 54 + 15 : 24 + 22}px; ${s(ios).sec}; color: ${MUTED}">${t}</span>`;
const page = (ios, steps, body, on = true) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Offer a ride')}${stepOf(ios, steps)}<div style="position: absolute; left: 0; right: 0; top: ${ios ? 118 : 100}px; bottom: ${BAR(ios)}px; overflow: hidden; box-sizing: border-box; padding: 4px 16px 0; display: flex; flex-direction: column; gap: 16px">${body}</div>${nextBar(ios, on)}`);
// the time, drawn with the passenger's controls (S0-68) until B settles it
const repeat = (ios) => `<span role="switch" aria-checked="false" style="display: flex; align-items: center; gap: 16px; min-height: 56px; flex-shrink: 0"><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s(ios).body}; color: ${INK}">Every week</span><span style="${s(ios).sec}; color: ${MUTED}">Repeats every Monday until you stop it</span></span>${F.sw(ios)}</span>`;
const usual = (ios) => `<span style="flex-shrink: 0; margin-top: -8px; display: flex; align-items: center; gap: 6px; ${s(ios).sec}; color: ${MUTED}"><i-con name="car-clock" size="18" color="${MUTED}"></i-con>Usually 22 min at this hour</span>`;
const dayChips = (ios) => `<span style="display: flex; gap: 8px; flex-shrink: 0; overflow: hidden; margin-right: -16px">${F.chipEl(ios, 'Today')}${F.chipEl(ios, 'Tomorrow')}${F.chipEl(ios, 'Mon 12 Oct', true)}${F.chipEl(ios, 'Tue 13 Oct')}</span>`;   // S0-100: no "Day" caption
const timeTo = (ios) => `${dayChips(ios)}${F.field(ios, 'Leave at', '07:30', 'clock-outline')}${F.field(ios, 'At CST Mar Roukoz by', '07:55', 'clock-outline')}${usual(ios)}${repeat(ios)}`;
const timeFrom = (ios) => `${dayChips(ios)}${F.field(ios, 'Leave CST Mar Roukoz at', '17:30', 'clock-outline')}${repeat(ios)}`;

const L_OPTS = [
  { key: 'L1', name: 'Chosen · the route and the time on one page', chosen: true,
    a: (ios) => page(ios, '1 of 3', `${routeCard(ios)}${timeTo(ios)}`), al: 'Android · to the campus',
    i: (ios) => page(ios, '1 of 3', `${routeCard(ios, { swapped: true, empty: true })}${timeFrom(ios)}`, false), il: 'iPhone · after the swap, the end not set yet',
    says: `Your choice (S0-100), with your two changes: the start is a plain navy circle with the white car, the size of the campus square (it had a ring and looked off), and the day chips have no "Day" caption. The route card (S0-68) and the time on one page, like the passenger's trip step (S0-90): your start, the campus, the swap button for the way back; then the day, "Leave at" and "At CST Mar Roukoz by" (the promise passengers see), with the usual drive time under them as soon as the route is set. Publishing becomes 3 steps: this page, then seats, car and price, then review. B settles how the time and the weekly repeat look; they are drawn here with the passenger's controls. iPhone: after the swap, from the campus, with the end still to choose; Next stays off until the point, the day and the time are set. Not chosen: L2, the route alone.` },
  { key: 'L2', name: 'The route alone (05)',
    a: (ios) => page(ios, '1 of 4', `${routeCard(ios)}`), al: 'Android · to the campus',
    i: (ios) => page(ios, '1 of 4', `${routeCard(ios, { empty: true })}`, false), il: 'iPhone · the start not set yet',
    says: `05 as written: the route alone (your start, the campus, the swap), then Next to the time on its own page. 4 steps: route, time, seats, review. One question per page; but this page is mostly empty, and the drive time only shows on the next one.` },
];

// ---------- M17 for the driver: the start (S0-92's tip rule, S0-93 no chevron, N2 no nudge) ----------
const pinMap = (ios, pinY) => `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:s7-start-pin" alt="" style="position: absolute; left: 0; top: ${Math.round(pinY - 500 * k(ios))}px; width: ${ios ? 393 : 360}px; height: ${Math.round(1000 * k(ios))}px; display: block">`;
// the fixed centre pin: the navy teardrop with the car glyph (the driver's start marker of the maps, as a pin)
const carPinTeardrop = (ios, y) => { const x = (ios ? 393 : 360) / 2; return `<span aria-hidden="true" style="position: absolute; left: ${x - 28}px; top: ${y - 54}px; width: 56px; height: 56px"><i-con name="map-marker" size="56" color="${NAVY}"></i-con><span style="position: absolute; left: 16px; top: 9px; width: 24px; height: 24px; border-radius: 999px; background: #FFFFFF; display: flex; align-items: center; justify-content: center"><i-con name="car" size="16" color="${NAVY}"></i-con></span></span><span aria-hidden="true" style="position: absolute; left: ${x - 6}px; top: ${y - 3}px; width: 12px; height: 6px; border-radius: 999px; background: rgba(0,0,0,0.25)"></span>`; };
// S0-100: 07 PinPlacer for a driver's point is the DepartureMarker: the navy circle with the white car, 28 dp, a white 2.5 dp ring,
// centred on the point, with its shadow ellipse on the map
const carPin = (ios, y) => { const x = (ios ? 393 : 360) / 2; return `<span aria-hidden="true" style="position: absolute; left: ${x - 9}px; top: ${y + 16}px; width: 18px; height: 6px; border-radius: 999px; background: rgba(0,0,0,0.22)"></span><span aria-hidden="true" style="position: absolute; left: ${x - 14}px; top: ${y - 14}px; width: 28px; height: 28px; box-sizing: border-box; border-radius: 999px; background: ${NAVY}; border: 2.5px solid #FFFFFF; box-shadow: 0px 3px 8px rgba(17,26,85,0.35); display: flex; align-items: center; justify-content: center"><i-con name="car" size="16" color="#FFFFFF"></i-con></span>`; };
const zoomBtn = (icon, label) => `<span role="button" aria-label="${label}" style="width: 48px; height: 48px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 4px 14px 0px rgba(17,26,85,0.12); display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${NAVY}"></i-con></span>`;
const zoom = (top) => `<span style="position: absolute; right: 12px; top: ${top - 36 - 104}px; display: flex; flex-direction: column; gap: 8px">${zoomBtn('plus', 'Zoom in')}${zoomBtn('minus', 'Zoom out')}</span>`;
const TIP = {
  V1: 'Choose a nearby corner or landmark rather than your front door. Passengers you accept see this exact point; people searching for your trip see only an approximate area around it.',
  V2: 'Choose a nearby corner or landmark rather than your front door. People searching for your trip see this exact point.',   // S0-100 (the options board said: "Signed-in USJ members searching for your trip can see this point.")
};
const tipOpen = (ios, v) => `<span role="note" style="flex-shrink: 0; display: flex; flex-direction: column; gap: 6px; padding: 12px; border-radius: 12px; background: ${BG}"><span style="display: flex; align-items: center; gap: 8px; ${s(ios).name}; font-size: ${ios ? 15 : 14}px; color: ${INK}"><i-con name="shield-account-outline" size="20" color="${NAVY}"></i-con>About this point</span><span style="${s(ios).sec}; color: ${INK}">Tip: ${TIP[v].charAt(0).toLowerCase() + TIP[v].slice(1)}</span><span role="button" style="align-self: flex-end; ${s(ios).sec}; font-weight: 600; color: ${NAVY}">Got it</span></span>`;
const startPicker = (ios, v) => {
  const fh = ios ? 852 : 800, r = ios ? 34 : 28;
  const sheetH = (ios ? 30 : 48) + (v === 'V1' ? 156 : 136) + 10 + 44 + 24, top = fh - BAR(ios) - sheetH, pinY = Math.round((ios ? 54 : 24) + (top - 28 - (ios ? 54 : 24)) / 2 + 20);
  const place = `<span style="display: flex; flex-direction: column; gap: 2px"><span style="${s(ios).name}; color: ${INK}">Near Zouk Mosbeh, main road</span><span style="${s(ios).sec}; color: ${MUTED}">22 min to CST Mar Roukoz</span></span>`;
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show more')}<div style="padding: ${ios ? 30 : 48}px 16px 0; display: flex; flex-direction: column; gap: 10px">${tipOpen(ios, v)}${place}</div></div>`;
  return frame(ios, `${pinMap(ios, pinY)}${ios ? iStatus : aStatus}${back(ios)}${carPin(ios, pinY)}${zoom(top)}${credit(ios, top)}${sheet}${bar(ios, 'S1', false, 'Confirm this point', 'map-marker-check-outline')}`);
};

// ---------- what people searching see: Karim's trip (M26), zoomed in on his start ----------
const carBadge = (x, y) => `<span aria-hidden="true" style="position: absolute; left: ${x - 14}px; top: ${y - 14}px; width: 28px; height: 28px; box-sizing: border-box; border-radius: 999px; background: ${NAVY}; border: 2px solid #FFFFFF; box-shadow: 0px 2px 6px rgba(17,26,85,0.3); display: flex; align-items: center; justify-content: center"><i-con name="car" size="16" color="#FFFFFF"></i-con></span>`;
const chipL = (ios, x, y, t) => `<span style="position: absolute; left: ${x}px; top: ${y - 12}px; height: 24px; box-sizing: border-box; padding: 0 10px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 2px 6px rgba(17,26,85,0.18); display: flex; align-items: center; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 600; color: ${INK}; white-space: nowrap">${t}</span>`;
const SA = { x: 230, y: 270, r: 89 };   // __info.startArea of the s7-start-area render (1x, Android width)
const startArea = (ios) => { const q = k(ios), x = Math.round(SA.x * q), y = Math.round(SA.y * q), r = Math.round(SA.r * q); return `<span aria-hidden="true" style="position: absolute; left: ${x - r}px; top: ${y - r}px; width: ${2 * r}px; height: ${2 * r}px; box-sizing: border-box; border-radius: 999px; background: rgba(35,44,105,0.12); border: 1.5px solid rgba(35,44,105,0.45)"></span>${carBadge(x, y)}${chipL(ios, x - 62, y + r + 18, 'Near Zouk Mosbeh')}`; };
const peekH = (ios) => (ios ? 26 : 44) + 24 + 8 + 44 + 8 + 52 + 12;
const searcherView = (ios, v) => {
  const fh = ios ? 852 : 800, r = ios ? 34 : 28, top = fh - BAR(ios) - peekH(ios);
  const img = `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:${v === 'V1' ? 's7-start-area' : 's7-start-exact'}" alt="" style="position: absolute; left: 0; top: 0; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k(ios))}px; display: block">`;
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show more')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column; gap: 8px"><span style="${st(ios).name}; color: ${INK}">Mon 12 Oct · To CST Mar Roukoz</span>${firstLine(ios, K)}${driverRow(ios, K)}</div></div>`;
  return frame(ios, `${img}${v === 'V1' ? startArea(ios) : ''}${ios ? iStatus : aStatus}${back(ios)}${credit(ios, top)}${sheet}${bar(ios, 'S1', false, 'Request a seat', 'seat-passenger')}`);
};

const V_OPTS = [
  { key: 'V1', name: 'An approximate area, like passengers\' stops', rec: true,
    says: `Your start gets the rule of the stops (S0-95): people searching see a 250 m area whose centre is shifted off your real point, with a car badge and "Near Zouk Mosbeh", and your route is drawn only from where it leaves the area (iPhone, zoomed in on the trip). Passengers you accept see the exact point. When you leave the campus, the same applies to where you're heading. The tip says so (Android, the first 3 times you set the point). 08 V-9: the driver's point gets the area mode, like the stops.` },
  { key: 'V2', name: 'Chosen · the exact point, a larger car marker', chosen: true,
    says: `Your choice (S0-100): people searching see your exact start and the whole route (APP-CONCEPT's default; 08 V-9's departure switch stays exact), and, in your words, "make the car badge icon just a bit larger instead of drawing a grey circle area too big": the start marker is 28 dp (was 22), the size of the stop badges. When you set the point, the pin is that circle (Android), and the tip, open the first 3 times, says: "Choose a nearby corner or landmark rather than your front door. People searching for your trip see this exact point." Leaving the campus, the same goes for where you're heading. Not chosen: V1, an approximate area.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const lRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col(o.al, o.a(false))}${col(o.il, o.i(true))}${says(o.says)}</div>`);
const vRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · you set your start (the first time)', startPicker(false, o.key))}${col('iPhone · someone searching, zoomed in on your trip', searcherView(true, o.key))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ offer a ride route</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 7 of 13 · Offer a ride · A: the route and your start</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Where do you start, and which campus?</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M16, M17; S0-68, S0-81, S0-92, S0-93): Offer a ride on Home opens this flow (the driver page comes first, the first time only); the route card holds your point and the campus, its swap button flips the direction; the campus row opens the same campus list as "Where to?", prefilled with your last campus; your point opens the map picker with the centre pin, the tip open the first 3 times then a row, no nudge buttons, no chevron. Chosen (S0-100): L1, the route and the time on one page (3 publish steps), the start as a plain navy circle, no "Day" caption; V2, people searching see your exact start, with a larger car marker (28 dp).</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Tue 13 Oct 2026 · S0-100</span></span>
</header>
${h2('1 · The route step (L)', 'Offer a ride, step 1')}
${L_OPTS.filter((o) => o.chosen).map(lRow).join('\n')}
${h2('2 · Your start, to people searching (V)', 'Your point, and Karim\'s trip as a passenger finds it')}
${V_OPTS.filter((o) => o.chosen).map(vRow).join('\n')}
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
export { carMark, campMark, routeCard, page, nextBar, carPin, carBadge, startArea, searcherView, startPicker };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
