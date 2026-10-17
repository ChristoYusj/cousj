// Section 6, sub-section B: the pickup point (M17, the pin picker), for a passenger going to CST Mar Roukoz (Step 0, Mon 12 Oct 2026;
// A by S0-90/S0-91).
//   node make-board.mjs -> design/canvas-src/S6-Pin.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M17; S0-32 the three-height sheet; S0-66 one white slab with the bar, the chevron in the handle row's end
// corner, a fitted peek, Confirm this point in the bar at every height; S0-62 the round back button): a full-screen map that moves
// under a fixed centre pin (the teal pickup teardrop), tap anywhere to recentre, zoom + and −; at peek the place's name and the
// drive time to the campus; at half the tools: Use my location, Common spots, Recent; never the device position without a tap.
// The map picture is a new render (tools/map-lab, variant D, zoom 16.6, no route), uploaded as the asset s6-pin-gemmayzeh. Open:
//   P how the privacy tip shows (05: expanded the first 3 times, then an "About this point" row; or one line, always);
//   N whether the Adjust panel's four nudge buttons stay (05), or tapping the map is the one way to move it without dragging.
// CHOSEN (same day, S0-92): N2 "No arrows" and P1 (05's rule: open the first 3 times, then a row) with the student's change: "people
// searching can see it but not pin point dead on, it will be estimated": 08 V-9's `visibility.stops_before_acceptance` defaults to
// `snapped`, and the tip says so. The options generator is kept outside the repo in the S0-92 backup (P2 and N1 stay below, unused).
// S0-93 (same day): the student: "whats this arrow for, remove it": no chevron in the handle row; the handle itself is a button
// (tap to step the sheet up; at full, back down), so dragging is still never needed.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, T, frame, aStatus, iStatus, back, chevron, grabber, bar, BAR, SHADOW_UP } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S6-Pin.src.html');
const H = Number(process.env.BOARD_H || 2484);   // the measured height (measure.sh S6-Pin 1840)
const W = 1840;
const FILL = '#EBECF2';
const s = (ios) => T(ios);

// ---------- the map, the pin, the controls ----------
const mapPic = (ios, pinY) => { const k = ios ? 393 / 360 : 1; return `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:s6-pin-gemmayzeh" alt="" style="position: absolute; left: 0; top: ${Math.round(pinY - 560 * k)}px; width: ${ios ? 393 : 360}px; height: ${Math.round(1000 * k)}px; display: block">`; };
// the fixed centre pin: the teal pickup teardrop with the person glyph (S0-21 set), its tip on the point
const pin = (ios, y) => { const x = (ios ? 393 : 360) / 2; return `<span aria-hidden="true" style="position: absolute; left: ${x - 28}px; top: ${y - 54}px; width: 56px; height: 56px"><i-con name="map-marker" size="56" color="${TEAL}"></i-con><span style="position: absolute; left: 16px; top: 9px; width: 24px; height: 24px; border-radius: 999px; background: #FFFFFF; display: flex; align-items: center; justify-content: center"><i-con name="account" size="18" color="${TEAL}"></i-con></span></span><span aria-hidden="true" style="position: absolute; left: ${x - 6}px; top: ${y - 3}px; width: 12px; height: 6px; border-radius: 999px; background: rgba(0,0,0,0.25)"></span>`; };
const zoomBtn = (icon, label) => `<span role="button" aria-label="${label}" style="width: 48px; height: 48px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 4px 14px 0px rgba(17,26,85,0.12); display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${NAVY}"></i-con></span>`;
const zoom = (top) => `<span style="position: absolute; right: 12px; top: ${top - 36 - 104}px; display: flex; flex-direction: column; gap: 8px">${zoomBtn('plus', 'Zoom in')}${zoomBtn('minus', 'Zoom out')}</span>`;
const credit = (ios, top) => `<span style="position: absolute; right: 8px; top: ${top - 28}px; height: 20px; box-sizing: border-box; padding: 2px 6px; border-radius: 4px; background: rgba(255,255,255,0.82); font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; color: ${INK}; white-space: nowrap">OpenFreeMap © OpenMapTiles Data from OpenStreetMap</span>`;

// ---------- the sheet's pieces ----------
const place = (ios) => `<span style="display: flex; flex-direction: column; gap: 2px; padding-right: 40px"><span style="${s(ios).name}; color: ${INK}">Near Gemmayzeh, Beirut</span><span style="${s(ios).sec}; color: ${MUTED}">18 min to CST Mar Roukoz</span></span>`;
const TIP = 'Choose a nearby corner or landmark rather than your front door. Your driver and passengers see this exact point; people searching for this trip see only an approximate area around it.';   // S0-92 (was: "… Signed-in USJ members can see this point.")
// P2: one line, always: S0-87's strip without its bottom line, in the info colours
const tipLine = (ios) => `<span role="note" style="flex-shrink: 0; display: flex; align-items: flex-start; gap: 8px; padding: 8px 12px; border-radius: 8px; background: ${TINT}; color: ${ON_TINT}; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 600"><i-con name="shield-account-outline" size="16" color="${ON_TINT}"></i-con><span>${TIP}</span></span>`;
// P1: 05's tip, expanded (the first 3 times), then the collapsed row
const tipOpen = (ios) => `<span role="note" style="flex-shrink: 0; display: flex; flex-direction: column; gap: 6px; padding: 12px; border-radius: 12px; background: ${BG}"><span style="display: flex; align-items: center; gap: 8px; ${s(ios).name}; font-size: ${ios ? 15 : 14}px; color: ${INK}"><i-con name="shield-account-outline" size="20" color="${NAVY}"></i-con>About this point</span><span style="${s(ios).sec}; color: ${INK}">Tip: ${TIP.charAt(0).toLowerCase() + TIP.slice(1)}</span><span role="button" style="align-self: flex-end; ${s(ios).sec}; font-weight: 600; color: ${NAVY}">Got it</span></span>`;
const tipRow = (ios) => `<span role="button" style="flex-shrink: 0; min-height: 44px; display: flex; align-items: center; gap: 10px; ${s(ios).sec}; color: ${INK}"><i-con name="shield-account-outline" size="20" color="${NAVY}"></i-con><span style="flex-grow: 1">About this point</span><i-con name="chevron-right" size="20" color="${MUTED}"></i-con></span>`;
const lead = (icon, bg = FILL, fg = INK) => `<span aria-hidden="true" style="width: 36px; height: 36px; flex-shrink: 0; border-radius: 999px; background: ${bg}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="20" color="${fg}"></i-con></span>`;
const row = (ios, icon, t1, t2 = '', fg = INK) => `<span role="button" style="flex-shrink: 0; min-height: 52px; display: flex; align-items: center; gap: 14px; border-bottom: 1px solid #F0F0F4">${lead(icon, icon === 'crosshairs-gps' ? TINT : FILL, icon === 'crosshairs-gps' ? ON_TINT : INK)}<span style="display: flex; flex-direction: column"><span style="${s(ios).body}; color: ${fg}">${t1}</span>${t2 ? `<span style="${s(ios).sec}; color: ${MUTED}">${t2}</span>` : ''}</span></span>`;
const head = (ios, t) => `<span style="flex-shrink: 0; padding: 10px 0 2px; ${ios ? `font-family: ${SFT}; font-size: 13px; line-height: 18px; font-weight: 600` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500`}; color: ${MUTED}">${t}</span>`;
const tools = (ios) => `${row(ios, 'crosshairs-gps', 'Use my location', '', NAVY)}${head(ios, 'Common spots')}${row(ios, 'map-marker-star-outline', 'Saint Nicolas stairs', 'Gemmayzeh')}${row(ios, 'map-marker-star-outline', 'Sassine Square', 'Achrafieh')}${head(ios, 'Recent')}${row(ios, 'history', 'Gemmayzeh, near the stairs', 'Used on Mon 5 Oct')}`;
// N1: 05's Adjust panel, four nudge buttons (north, south, east, west by 50 m)
const nudgeBtn = (icon, label) => `<span role="button" aria-label="${label}" style="width: 48px; height: 48px; border-radius: 999px; border: 1px solid #767680; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="22" color="${NAVY}"></i-con></span>`;
const adjust = (ios) => `${head(ios, 'Adjust the point')}<span style="flex-shrink: 0; display: flex; align-items: center; gap: 10px; padding: 4px 0 8px">${nudgeBtn('arrow-up', 'Move north 50 metres')}${nudgeBtn('arrow-down', 'Move south 50 metres')}${nudgeBtn('arrow-left', 'Move west 50 metres')}${nudgeBtn('arrow-right', 'Move east 50 metres')}<span style="${s(ios).sec}; color: ${MUTED}">50 m a tap</span></span>`;

// ---------- the phone ----------
// level: peek | half; the sheet's top is computed from its content (fitted peek, S0-66)
const screen = (ios, { level = 'peek', p = 'P2', n = 'N2', first = false }) => {
  const fh = ios ? 852 : 800, r = ios ? 34 : 28;
  const tip = p === 'P2' ? `${tipLine(ios)}<div style="height: 10px"></div>` : (first ? `${tipOpen(ios)}<div style="height: 10px"></div>` : `${tipRow(ios)}`);
  const peekH = (ios ? 30 : 48) + 44 + 24 + (p === 'P2' ? 58 : first ? 186 : 44);
  const halfExtra = level === 'half' ? (n === 'N1' ? 330 + 96 : 330) : 0;
  const sheetH = peekH + halfExtra, top = fh - BAR(ios) - sheetH, pinY = Math.round((ios ? 54 : 24) + (top - 28 - (ios ? 54 : 24)) / 2 + 20);
  const handleBtn = `<span role="button" aria-label="${level === 'peek' ? 'Show more' : 'Show less'}" style="position: absolute; left: 50%; margin-left: -40px; top: 0; width: 80px; height: ${ios ? 24 : 48}px"></span>`;
  const sheetInner = `${grabber(ios)}${handleBtn}<div style="padding: ${ios ? 30 : 48}px 16px 0; display: flex; flex-direction: column">${tip}${place(ios)}${level === 'half' ? `<div style="height: 10px"></div>${tools(ios)}${n === 'N1' ? adjust(ios) : ''}` : ''}</div>`;
  return frame(ios, `${mapPic(ios, pinY)}${ios ? iStatus : aStatus}${back(ios)}${pin(ios, pinY)}${level === 'peek' ? zoom(top) : ''}${credit(ios, top)}<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${sheetInner}</div>${bar(ios, 'S1', false, 'Confirm this point', 'map-marker-check-outline')}`);
};

const P_OPTS = [
  { key: 'P2', name: 'One line, always', rec: true, a: { p: 'P2' }, i: { p: 'P2' },
    says: `The tip as one tinted line at the top of the sheet every time, in the look of Home's attention line (no bottom line, S0-87): "Choose a nearby corner or landmark rather than your front door. Signed-in USJ members can see this point." Then the place's name and the drive time. One rule, nothing to count, and the warning is there each time the member sets a point that others can see.` },
  { key: 'P1', name: 'Chosen · open the first 3 times, then a row; an approximate spot for searchers', chosen: true, a: { p: 'P1', first: true }, i: { p: 'P1' },
    says: `Your choice (S0-92): 05's rule, the tip open in full the first three times (Android, with "Got it"), then an "About this point" row that opens it again (iPhone); and your change to who sees what: "Choose a nearby corner or landmark rather than your front door. Your driver and passengers see this exact point; people searching for this trip see only an approximate area around it." Members searching for the trip get the point snapped to the nearest public place within 1 km, else to a fixed spot on a ~500 m grid (08 V-9's snapped setting, now the default), so repeated searches cannot average out the real point; the driver and the passengers in the car see it exactly once you are accepted. Not chosen: P2, one line always.` },
];
const N_OPTS = [
  { key: 'N2', name: 'Chosen · no nudge buttons', chosen: true, n: 'N2',
    says: `Your choice (S0-92). At half: Use my location, Common spots and Recent, and nothing else. Without dragging, the map moves with a tap: tapping anywhere brings that spot under the pin (05 already has it, and it covers WCAG 2.5.7's single-pointer rule), and zoom + and − are on the map at peek. Fewer controls, as in taxi apps. Not chosen: N1, the Adjust panel.` },
  { key: 'N1', name: 'Keep the Adjust panel', n: 'N1',
    says: `05's Adjust panel under the lists: four round buttons that move the point 50 m north, south, west or east. Precise for a member who cannot drag or aim a tap; but four arrows are a fiddly way to move a pin, the tap already does it, and the half sheet grows by a row.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const pRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col(o.a.first ? 'Android · the first time' : 'Android · at peek', screen(false, o.a))}${col(o.key === 'P1' ? 'iPhone · from the fourth time' : 'iPhone · at peek', screen(true, o.i))}${says(o.says)}</div>`);
const nRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · at half', screen(false, { level: 'half', n: o.n, p: 'P1' }))}${col('iPhone · at half', screen(true, { level: 'half', n: o.n, p: 'P1' }))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ pickup point</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 6 of 13 · Find a ride · B: the pickup point</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Where should the driver pick you up?</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M17; S0-32, S0-62, S0-66): the map moves under a fixed teal pin; tap anywhere to bring that spot under it; zoom + and −; the sheet at three heights with the chevron in its handle row; at peek the place's name and the drive time to the campus; at half Use my location, Common spots and Recent; Confirm this point in the bar at every height; no chevron, the handle is the button (S0-93); the phone's location is never used without a tap. Chosen (S0-92): P1, the tip open the first 3 times then a row, saying that people searching see only an approximate spot (08 V-9 now defaults to snapped); N2, no nudge buttons.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Mon 12 Oct 2026 · S0-92</span></span>
</header>
${h2('1 · The privacy tip (P)', 'At peek, a pickup to CST Mar Roukoz')}
${P_OPTS.filter((o) => o.chosen).map(pRow).join('\n')}
${h2('2 · Moving the point without dragging (N)', 'At half: the tools')}
${N_OPTS.filter((o) => o.chosen).map(nRow).join('\n')}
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
