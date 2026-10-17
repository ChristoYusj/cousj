// Section 6, sub-section D: trip detail for a prospect (M26) and "Request a seat" (M27) (Step 0, Tue 13 Oct 2026; A by S0-90/S0-91,
// B by S0-92/S0-93, C by S0-94).
//   node make-board.mjs -> design/canvas-src/S6-Detail.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M26, M27; S0-58 … S0-66 the TripCard and the sheet; S0-67 the sheet's title row and state strip; S0-78 the
// notifications sheet at the first request; S0-92 a prospect gets the other riders' stops snapped; S0-93 no chevron): peek = the trip's
// date and campus, the card's two rows, the driver row; Request a seat in the bar; after sending, "Request pending · expires 07:10" and
// Withdraw request. The map is a new render (tools/map-lab, the main route, the driver's start, my pickup and the campus, no stops,
// no chips), uploaded as s6-m26-prospect; the other rider's stop is drawn over it where the render with stops put it. Open:
//   S how a snapped stop looks to a prospect (a soft area, or a dot);
//   Q what "Request a seat" opens (a sheet over the trip, or a page).
// CHOSEN (same day, S0-95): Q1, a sheet; and the student's own rule for the stops, after two rounds of questions: "an area but make it
// look better with a badge on it", 250 m, shrinking when stops are close ("never below 100"), merging when they would still overlap,
// no zoom cap beyond the map's own; the area's centre shifted from the real point (fixed per stop), the driver sees exact points.
// The options generator is kept outside the repo in the S0-95 backup as detail-lab-options-v1.mjs.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, frame, aStatus, iStatus, back, bar, BAR, SHADOW_UP, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { RESULTS, firstLine, driverRow, credit, handle } from '../results-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S6-Detail.src.html');
const H = Number(process.env.BOARD_H || 3757);   // the measured height (measure.sh S6-Detail 1840)
const W = 1840;
const K = RESULTS[0];   // Karim Haddad, the best match of C
const OUT = '#767680';

// ---------- the map and the other rider's stop ----------
const k = (ios) => (ios ? 393 / 360 : 1);
const LIFT = 80;   // the map sits 80 px higher, so the snapped stop and the campus clear the sheet
const mapPic = (ios) => `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:s6-m26-prospect" alt="" style="position: absolute; left: 0; top: ${-Math.round(LIFT * k(ios))}px; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k(ios))}px; display: block">`;
const STOP = { x: 40, y: 452, label: 'Near Dekwaneh' };   // route.geojson stop 2 (35.53694, 33.87250), near Dekwaneh   // where the render with stops put stop 2 (1x, Android width)
const chipL = (ios, x, y, t) => `<span style="position: absolute; left: ${x}px; top: ${y - 12}px; height: 24px; box-sizing: border-box; padding: 0 10px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 2px 6px rgba(17,26,85,0.18); display: flex; align-items: center; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 600; color: ${INK}; white-space: nowrap">${t}</span>`;
// S0-95: the badge (a navy disc with a white edge and the person glyph, or the count when stops merge) and the area (navy at 12 %, a
// thin navy edge at 45 %); at the overview zoom 250 m is ~4 px, so only the badge shows
const badge = (x, y, n = 0) => `<span aria-hidden="true" style="position: absolute; left: ${x - 14}px; top: ${y - 14}px; width: 28px; height: 28px; box-sizing: border-box; border-radius: 999px; background: ${NAVY}; border: 2px solid #FFFFFF; box-shadow: 0px 2px 6px rgba(17,26,85,0.3); display: flex; align-items: center; justify-content: center; color: #FFFFFF; font-family: Roboto, Arial, sans-serif; font-size: 13px; font-weight: 700">${n ? n : '<i-con name="account" size="16" color="#FFFFFF"></i-con>'}</span>`;
const area = (x, y, r, n = 0) => `<span aria-hidden="true" style="position: absolute; left: ${x - r}px; top: ${y - r}px; width: ${2 * r}px; height: ${2 * r}px; box-sizing: border-box; border-radius: 999px; background: rgba(35,44,105,0.12); border: 1.5px solid rgba(35,44,105,0.45)"></span>${badge(x, y, n)}`;
// S1: a soft area, dashed edge, no pin; S2: a small grey dot
const stopMark = (ios, s) => { const x = Math.round(STOP.x * k(ios)), y = Math.round((STOP.y - LIFT) * k(ios));
  if (s === 'AREA') return `${badge(x + 4, y)}${chipL(ios, Math.max(4, x - 14), y + 26, STOP.label)}`;
  return s === 'S1'
    ? `<span aria-hidden="true" style="position: absolute; left: ${x - 18}px; top: ${y - 18}px; width: 36px; height: 36px; box-sizing: border-box; border-radius: 999px; background: rgba(35,44,105,0.16); border: 1.5px dashed rgba(35,44,105,0.6)"></span>${chipL(ios, Math.max(4, x - 14), y + 36, `${STOP.label} · approx.`)}`
    : `<span aria-hidden="true" style="position: absolute; left: ${x - 6}px; top: ${y - 6}px; width: 12px; height: 12px; box-sizing: border-box; border-radius: 999px; background: ${OUT}; border: 2px solid #FFFFFF; box-shadow: 0px 1px 3px rgba(0,0,0,0.3)"></span>${chipL(ios, Math.max(4, x - 14), y + 22, STOP.label)}`; };

// ---------- zoomed in on the stop (s6-m26-zoom, zoom 15) ----------
// Fixed Tue 13 Oct 2026 (section 7 A): the area was drawn at r 63 px, half of 250 m; at zoom 15 (512 px tiles, lat 33.87) a pixel is
// 1.98 m, so 250 m is 126 px; the centre moved to 57 px (45 %) from the real point, inside S0-95's proposed 30-70 % range.
const zoomMap = (ios) => { const q = k(ios); const real = { x: 160, y: 362 }, c = { x: 200, y: 322 }, R = 126; return `<img src="asset:s6-m26-zoom" alt="" style="position: absolute; left: 0; top: 0; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * q)}px; display: block">${area(Math.round(c.x * q), Math.round(c.y * q), Math.round(R * q))}${chipL(ios, Math.round((c.x - 48) * q), Math.round((c.y + R) * q) + 16, STOP.label)}`; };
// ---------- the sheet ----------
const title = (ios) => `<span style="${st(ios).name}; color: ${INK}">Mon 12 Oct · To CST Mar Roukoz</span>`;
const pendingStrip = (ios) => `<span role="status" style="flex-shrink: 0; display: flex; align-items: center; gap: 8px; min-height: 40px; box-sizing: border-box; padding: 0 12px; border-radius: 8px; background: ${TINT}; border-bottom: 2px solid ${NAVY}; color: ${ON_TINT}; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 600"><i-con name="clock-outline" size="16" color="${ON_TINT}"></i-con>Request pending</span>`;   // S0-110: no deadline (S0-109)
const peekH = (ios, pending) => (ios ? 26 : 44) + 24 + 8 + 44 + 8 + 52 + 12 + (pending ? 48 : 0);
const outlinedBtn = (ios, lab, color = NAVY) => `<span style="height: 56px; box-sizing: border-box; border-radius: 999px; border: 1px solid ${OUT}; background: #FFFFFF; color: ${color}; display: flex; align-items: center; justify-content: center; gap: 8px; ${st(ios).button}">${lab}</span>`;
const m26 = (ios, { s = 'AREA', pending = false, overlay = '', barLabel = 'Request a seat', barIcon = 'seat-passenger', barOut = '', zoom = false } = {}) => {
  const fh = ios ? 852 : 800, r = ios ? 34 : 28, top = fh - BAR(ios) - peekH(ios, pending);
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show more')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column; gap: 8px">${title(ios)}${pending ? pendingStrip(ios) : ''}${firstLine(ios, K)}${driverRow(ios, K)}</div></div>`;
  const barEl = barOut ? `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${barOut}</div>` : bar(ios, 'S1', false, barLabel, barIcon);
  return frame(ios, `${zoom ? zoomMap(ios) : `${mapPic(ios)}${stopMark(ios, s)}`}${ios ? iStatus : aStatus}${back(ios)}${credit(ios, top)}${sheet}${barEl}${overlay}`);
};

// ---------- Q: what "Request a seat" opens ----------
const titleStyle = (ios) => ios ? `font-family: ${SFT}; font-size: 22px; line-height: 28px; font-weight: 600; letter-spacing: -0.3px` : `font-family: ${ROBOTO}; font-size: 24px; line-height: 32px; font-weight: 400`;
const pickupRow = (ios) => `<span style="display: flex; align-items: flex-start; gap: 12px"><span aria-hidden="true" style="margin-top: 5px; width: 14px; height: 14px; flex-shrink: 0; border-radius: 999px; background: ${TEAL}; box-shadow: 0px 0px 0px 4px rgba(0,122,116,0.16)"></span><span style="display: flex; flex-direction: column"><span style="${st(ios).cap}; color: ${MUTED}">Your pickup</span><span style="${st(ios).sec}; font-size: ${ios ? 17 : 16}px; line-height: ${ios ? 22 : 24}px; color: ${INK}">Jal el Dib, by the bus stop</span><span style="${st(ios).sec}; color: ${MUTED}">07:39&thinsp;–&thinsp;07:43 · adds 4 min for the driver</span></span></span>`;
const noteField = (ios) => `<span style="display: flex; flex-direction: column; gap: 4px"><span style="position: relative; display: flex; align-items: center; min-height: 56px; box-sizing: border-box; padding: 0 16px; border-radius: 16px; border: 1px solid ${OUT}"><span style="${st(ios).sec}; font-size: ${ios ? 17 : 16}px; color: ${MUTED}">Note to the driver (optional)</span></span><span style="align-self: flex-end; ${st(ios).cap}; color: ${MUTED}">0 / 200</span></span>`;
const expiry = (ios) => `<span style="display: flex; align-items: center; gap: 6px; ${st(ios).sec}; color: ${MUTED}"><i-con name="clock-outline" size="18" color="${MUTED}"></i-con>Expires at 07:10 if Karim doesn't answer.</span>`;
const requestBody = (ios) => `${pickupRow(ios)}${noteField(ios)}${expiry(ios)}`;
const scrim = `<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(0,0,0,0.32)"></div>`;
const sheetGrab = (ios) => ios ? `<span aria-hidden="true" style="position: absolute; left: 50%; margin-left: -18px; top: 5px; width: 36px; height: 5px; border-radius: 999px; background: rgba(60,60,67,0.30)"></span>` : `<span aria-hidden="true" style="position: absolute; left: 50%; margin-left: -16px; top: 22px; width: 32px; height: 4px; border-radius: 999px; background: ${MUTED}"></span>`;
const requestSheet = (ios) => `${scrim}<div role="dialog" aria-label="Request a seat" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 16px">${sheetGrab(ios)}<span style="display: flex; flex-direction: column; gap: 2px"><span style="${titleStyle(ios)}; color: ${INK}">Request a seat</span><span style="${st(ios).sec}; color: ${MUTED}">Karim Haddad · Mon 12 Oct · To CST Mar Roukoz</span></span>${requestBody(ios)}${button(ios, 'Request a seat', 'seat-passenger')}</div>`;
const requestPage = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Request a seat')}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 122 : 104}px; display: flex; flex-direction: column; gap: 18px"><span style="${st(ios).sec}; color: ${MUTED}">Karim Haddad · Mon 12 Oct · To CST Mar Roukoz</span>${requestBody(ios)}</div><div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${button(ios, 'Request a seat', 'seat-passenger')}</div>`);

// ---------- after sending: the notifications sheet (S0-78), once ----------
const notifSheet = (ios) => `${scrim}<div role="dialog" aria-label="Get told when Karim Haddad answers" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 14px">${sheetGrab(ios)}<span style="${titleStyle(ios)}; color: ${INK}">Get told when Karim Haddad answers</span><span style="${st(ios).sec}; color: ${MUTED}">A notification when your request is accepted or declined. You can change this in Settings.</span><span style="display: flex; flex-direction: column; gap: 12px; margin-top: 6px">${button(ios, 'Turn on notifications', 'bell-outline')}${outlinedBtn(ios, 'Not now')}</span></div>`;

const panel = (title, inner, note) => `<div style="display: flex; flex-direction: column; gap: 8px; width: 260px"><span style="font-size: 13px; font-weight: 700; color: ${NAVY}">${title}</span><div style="position: relative; width: 260px; height: 170px; border-radius: 16px; background: #F4F3F0; overflow: hidden">${inner}</div><span style="font-size: 13px; line-height: 19px; color: ${MUTED}">${note}</span></div>`;
const dot = (x, y) => `<span style="position: absolute; left: ${x - 4}px; top: ${y - 4}px; width: 8px; height: 8px; border-radius: 999px; background: #BA1A1A"></span>`;
const rule = `<div style="display: flex; gap: 28px; align-items: flex-start">${panel('Far apart: 250 m each', `${area(70, 85, 48)}${area(190, 85, 48)}${dot(80, 70)}${dot(178, 100)}`, 'Each stop gets a 250 m area, its centre shifted from the real point (red, never shown).')}${panel('Close: smaller, never under 100 m', `${area(105, 85, 30)}${area(165, 85, 30)}${dot(112, 78)}${dot(160, 92)}`, 'The areas shrink to half the distance between the stops, so they don\'t overlap; never below 100 m.')}${panel('Too close: one area', `${area(130, 85, 38, 2)}${dot(122, 80)}${dot(140, 94)}`, 'If they would still overlap at 100 m, the stops merge into one area with their count.')}</div>`;
const S_OPTS = [
  { key: 'S1', name: 'A soft area', rec: true, s: 'S1',
    says: `Your change of S0-92 on the map: the other rider's stop is a soft navy area with a dashed edge and no pin, labelled "Near Hazmieh · approx.", because it is not where they really are (snapped to a public place, or a ~500 m grid point). Your own pickup stays the exact teal pin; the driver's start, the route and the campus as before. In the stop list at half, the same stop reads "Near Hazmieh (approximate)". The car's passengers see exact stops once you are accepted.` },
  { key: 'S2', name: 'A small dot', s: 'S2',
    says: `The snapped stop as a small grey dot with its label, as the map draws a stop today. Lighter, but a dot looks exact: a member could read it as the rider's real spot, which is what S0-92 avoids.` },
];
const Q_OPTS = [
  { key: 'Q1', name: 'Chosen · a sheet over the trip', chosen: true, draw: (ios) => m26(ios, { overlay: requestSheet(ios) }),
    says: `Your choice (S0-95): "Request a seat" opens a sheet from the bottom over the trip (S0-67's sheet), as taxi apps confirm a ride: who and when, your pickup with its times and "adds 4 min for the driver", the optional note (200 characters), when the request expires, and "Request a seat" again to send it. The trip stays behind it; swipe down or back to change your mind. For a weekly trip the "Every week" switch of S0-90 joins it; X3's price and X6's balance line too, when those extras are on.` },
  { key: 'Q2', name: 'A page', draw: requestPage,
    says: `The same content on its own page (05's own route for M27), the button in the bar. More room for the extras (price, balance, top-up); but you leave the trip and the map to confirm one seat.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const sRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · a prospect, at peek', m26(false, { s: o.s }))}${col('iPhone · a prospect, at peek', m26(true, { s: o.s }))}${says(o.says)}</div>`);
const chosenS = cardBox(`${keyHead({ key: 'S', name: 'Chosen · approximate areas with a badge', chosen: true })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · at peek, zoomed out: the badge', m26(false, { s: 'AREA' }))}${col('iPhone · zoomed in on the stop (zoom 15)', m26(true, { zoom: true }))}${says(`Your rule (S0-95). Before you join, each other rider's stop is an approximate area: a light navy circle with a thin edge and a person badge in the middle, labelled "Near Dekwaneh". It has a 250 m radius, drawn to scale, so zoomed out it is just the badge and zoomed in it is a circle; there is no zoom limit other than the map's own. Its centre is shifted from the real point by a fixed amount for that stop (the real point is inside, never at the middle), so repeated searches cannot find it. Close stops get smaller areas, never under 100 m; stops still too close merge into one area with their count. The driver, and the passengers once accepted, see exact points. In the stop list: "Near Dekwaneh (approximate)".`, 460)}</div>${rule}`);
const qRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', o.draw(false))}${col('iPhone', o.draw(true))}${says(o.says)}</div>`);
const checks = cardBox(`<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · request sent', m26(false, { pending: true, barOut: outlinedBtn(false, 'Withdraw request') }))}${col('iPhone · the first request: notifications', m26(true, { pending: true, barOut: outlinedBtn(true, 'Withdraw request'), overlay: notifSheet(true) }))}${says(`After sending (S0-67): the sheet's title, then the strip "Request pending · expires 07:10"; the bar now reads Withdraw request. The first time a member sends a request, and only while notifications are off and were never asked (S0-78), the sheet "Get told when Karim Haddad answers" asks once: Turn on notifications (the phone's own prompt) or Not now (the inbox still fills).`, 460)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ trip detail and request</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 6 of 13 · Find a ride · D: trip detail and "Request a seat"</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Karim's trip, before you join</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M26, M27; S0-58 … S0-67, S0-78, S0-92, S0-93): a prospect sees the route, the driver's start, their own exact pickup and the campus; the other riders' stops approximate, with no names; peek shows the trip's date and campus, the card's two rows and the driver; Request a seat in the bar; after sending, "Request pending" and Withdraw request; the notifications question once. Chosen (S0-95): other riders' stops as approximate areas with a badge (250 m, never under 100 m, merged when too close); "Request a seat" opens a sheet.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Tue 13 Oct 2026 · S0-95</span></span>
</header>
${h2('1 · Another rider\'s stop, approximate (S)', 'S0-92 made precise by S0-95')}
${chosenS}
${h2('2 · "Request a seat" (Q)', 'M27')}
${Q_OPTS.filter((o) => o.chosen).map(qRow).join('\n')}
${h2('3 · Already decided, for checking', 'After sending')}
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
export { scrim, sheetGrab, titleStyle, noteField, outlinedBtn, badge, area, chipL };
