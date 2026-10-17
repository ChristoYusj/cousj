// Section 9, sub-section A: the trip-day screen (M36) for the driver and a booked passenger (Step 0, Thu 15 Oct 2026; section 8 locked by
// S0-112; the student chose the order A trip day, B navigate, C no-shows, D arrival and contest).
//   node make-board.mjs -> design/canvas-src/S9-Day.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M36; S0-58 live location in the core, no Stop button, the ride status lines, the pickup range; S0-66 the map sheet and
// the bar; S0-93 no chevron; S0-109 late shown in red, no amber; S0-110 the trip page). The trip is Karim's (S0-100 to S0-111), started,
// 2.2 km before Maya's stop; new render s9-day (map-lab: the main route, the driven part grey, the live car). Open:
//   S the driver's stop actions (I'm here, On board, Absent): on every stop of the list (05), or only on the next stop, at peek;
//   E where Emergency (X5) sits on a screen that is all map: a red pill on the map, or a red row at the foot of the sheet.
// CHOSEN (Fri 16 Oct 2026, S0-113): S2 and E1 (both recommended). The options generator is kept outside the repo in the S0-113 backup
// (S1 and E2 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, GLASS, T, frame, back, BAR, SHADOW_UP, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { RESULTS, firstLine, driverRow, credit, handle } from '../results-lab/make-board.mjs';
import { outlinedBtn } from '../detail-lab/make-board.mjs';
import { statusOver } from '../home-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S9-Day.src.html');
const H = Number(process.env.BOARD_H || 2458);   // the measured height (measure.sh S9-Day 1840)
const W = 1840;
const RED = '#BA1A1A', SOFT = '#ECECF2', OUT = '#767680';
const k = (ios) => (ios ? 393 / 360 : 1);
const s = (ios) => T(ios);
const K = RESULTS[0];
const STOPS = [{ x: 192, y: 228, n: 1 }, { x: 107, y: 311, n: 2 }];

const stopCircle = (ios, p) => { const x = Math.round(p.x * k(ios)), y = Math.round(p.y * k(ios)); return `<span aria-hidden="true" style="position: absolute; left: ${x - 12}px; top: ${y - 12}px; width: 24px; height: 24px; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 2.5px solid ${NAVY}; display: flex; align-items: center; justify-content: center; font-family: Roboto, Arial, sans-serif; font-size: 12px; font-weight: 700; color: ${NAVY}">${p.n}</span>`; };
const myPin = (ios, p) => { const x = Math.round(p.x * k(ios)), y = Math.round(p.y * k(ios)); return `<span aria-hidden="true" style="position: absolute; left: ${x - 20}px; top: ${y - 40}px; width: 40px; height: 40px"><i-con name="map-marker" size="40" color="${TEAL}"></i-con><span style="position: absolute; left: 11px; top: 6px; width: 18px; height: 18px; border-radius: 999px; background: #FFFFFF; display: flex; align-items: center; justify-content: center"><i-con name="account" size="13" color="${TEAL}"></i-con></span></span>`; };
const mapPic = (ios, passenger) => `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:s9-day" alt="" style="position: absolute; left: 0; top: 0; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k(ios))}px; display: block">${passenger ? `${myPin(ios, STOPS[0])}${stopCircle(ios, STOPS[1])}` : STOPS.map((p) => stopCircle(ios, p)).join('')}`;

// ---------- pieces ----------
const check = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="16" color="${TEAL}"></i-con></span>`;
const numDot = (n) => `<span aria-hidden="true" style="width: 24px; height: 24px; flex-shrink: 0; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 2.5px solid ${NAVY}; display: flex; align-items: center; justify-content: center; font-family: Roboto, Arial, sans-serif; font-size: 12px; font-weight: 700; color: ${NAVY}">${n}</span>`;
const small = (ios, t, off = false) => `<span role="button" ${off ? 'aria-disabled="true"' : ''} style="flex: 1 1 0; height: 40px; box-sizing: border-box; border-radius: 999px; border: 1px solid ${off ? 'rgba(27,27,33,0.12)' : OUT}; display: flex; align-items: center; justify-content: center; ${s(ios).secStrong}; color: ${off ? 'rgba(27,27,33,0.38)' : NAVY}; white-space: nowrap">${t}</span>`;
const stopRow = (ios, n, name, v, where, actions) => `<span style="display: flex; flex-direction: column; gap: 8px; padding: 8px 0; border-bottom: 1px solid ${SOFT}"><span style="display: flex; align-items: center; gap: 12px">${numDot(n)}<span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${st(ios).name}; color: ${INK}">${name}${v ? check : ''}</span><span style="${s(ios).sec}; color: ${MUTED}">${where}</span></span></span>${actions ? `<span style="display: flex; gap: 8px; padding-left: 36px">${actions}</span>` : ''}</span>`;
const acts = (ios, absentFrom) => `${small(ios, "I'm here")}${small(ios, 'On board')}${small(ios, `Absent · ${absentFrom}`, true)}`;
const acts2 = (ios, absentFrom) => `${small(ios, "I'm here")}${small(ios, `Absent · ${absentFrom}`, true)}`;
const sharing = (ios) => `<span role="status" style="position: absolute; left: 50%; transform: translateX(-50%); top: ${ios ? 108 : 84}px; height: 32px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; display: flex; align-items: center; gap: 6px; ${s(ios).chip ? '' : ''}font-family: ${ios ? SFT : ROBOTO}; font-size: 13px; font-weight: 600; white-space: nowrap; box-shadow: 0px 2px 8px rgba(17,26,85,0.15)"><span style="width: 8px; height: 8px; border-radius: 999px; background: ${RED}"></span>Sharing with 2 passengers</span>`;
const liveLine = (ios) => `<span style="display: flex; align-items: center; gap: 8px; ${s(ios).secStrong}; color: ${INK}"><span style="width: 8px; height: 8px; border-radius: 999px; background: ${RED}"></span>On the way · live</span>`;
const replies = (ios) => `<span style="display: flex; gap: 8px; overflow: hidden; margin-right: -16px">${["I'm at the pickup", '5 min late', 'On my way'].map((t) => F.chipEl(ios, t)).join('')}</span>`;
// S0-113, revised (the student: "make it the same size as the back button"): the back button's own shape (48, white with its shadow on Android,
// the glass on the iPhone, no edge), the red icon only
const emergencyPill = (ios) => `<span role="button" aria-label="Emergency" style="position: absolute; right: 16px; top: ${ios ? 62 : 32}px; width: 48px; height: 48px; border-radius: 999px; ${ios ? GLASS : 'background: #FFFFFF; box-shadow: 0px 4px 14px 0px rgba(17,26,85,0.12)'}; display: flex; align-items: center; justify-content: center"><i-con name="alert-octagon-outline" size="24" color="${RED}"></i-con></span>`;
const emergencyRow = (ios) => `<span role="button" style="display: flex; align-items: center; gap: 14px; min-height: 52px"><span aria-hidden="true" style="width: 36px; height: 36px; border-radius: 999px; background: #FFDAD6; display: flex; align-items: center; justify-content: center"><i-con name="alert-octagon-outline" size="20" color="${RED}"></i-con></span><span style="${s(ios).body}; color: ${RED}">Emergency</span></span>`;

// ---------- the screens ----------
const driverDay = (ios, { sOpt = 'S2', level = 'peek', e = '', overlay = '' } = {}) => {
  let body, h;
  if (sOpt === 'S2') {
    body = `<span style="${s(ios).cap}; color: ${MUTED}">Next stop · 07:41</span>${stopRow(ios, 1, 'Maya Khoury', true, 'Jal el Dib, by the bus stop', acts2(ios, '07:46'))}${level === 'half' ? `${stopRow(ios, 2, 'Rami Fares', false, 'Dekwaneh, by the pharmacy · 07:47', '')}<span style="display: flex; align-items: center; gap: 12px; padding: 8px 0"><span aria-hidden="true" style="width: 24px; height: 24px; border-radius: 6px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="school" size="16" color="#FFFFFF"></i-con></span><span style="${s(ios).sec}; color: ${INK}">CST Mar Roukoz · about 07:53, promise 07:55</span></span>` : ''}${e === 'E2' && level === 'half' ? emergencyRow(ios) : ''}`;
    h = 20 + 106 + (level === 'half' ? 66 + 40 + (e === 'E2' ? 52 : 0) : 0);
  } else {
    body = level === 'peek'
      ? `<span style="${s(ios).sec}; color: ${INK}">Leaves 07:30 · at CST by 07:55</span>${stopRow(ios, 1, 'Maya Khoury', true, 'Jal el Dib, by the bus stop · 07:41', '')}`
      : `<span style="${s(ios).sec}; color: ${INK}">Leaves 07:30 · at CST by 07:55</span>${stopRow(ios, 1, 'Maya Khoury', true, 'Jal el Dib, by the bus stop · 07:41', acts(ios, '07:46'))}${stopRow(ios, 2, 'Rami Fares', false, 'Dekwaneh, by the pharmacy · 07:47', acts(ios, '07:52'))}`;
    h = level === 'peek' ? 20 + 66 : 20 + 2 * 114;
  }
  const fh = ios ? 852 : 800, r = ios ? 34 : 28, top = fh - BAR(ios) - ((ios ? 26 : 44) + h + 24);
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, level === 'peek' ? 'Show more' : 'Show less')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column; gap: 4px">${body}</div></div>`;
  const barEl = `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${button(ios, 'Navigate', 'navigation-variant-outline')}</div>`;
  return frame(ios, `${mapPic(ios, false)}${statusOver(ios)}${back(ios)}${e === 'E1' ? emergencyPill(ios) : ''}${credit(ios, top)}${sheet}${barEl}${overlay}`);
};
const passengerDay = (ios, { level = 'peek', e = '', overlay = '' } = {}) => {
  const body = `${liveLine(ios)}${firstLine(ios, K)}${driverRow(ios, K)}${replies(ios)}${e === 'E2' && level === 'half' ? emergencyRow(ios) : ''}`;
  const h = 22 + 44 + 52 + 40 + 12 + (e === 'E2' && level === 'half' ? 56 : 0);
  const fh = ios ? 852 : 800, r = ios ? 34 : 28, top = fh - BAR(ios) - ((ios ? 26 : 44) + h + 24);
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show more')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column; gap: 8px">${body}</div></div>`;
  const barEl = `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${button(ios, 'Message Karim', 'message-text-outline')}</div>`;
  return frame(ios, `${mapPic(ios, true)}${statusOver(ios)}${back(ios)}${e === 'E1' ? emergencyPill(ios) : ''}${credit(ios, top)}${sheet}${barEl}${overlay}`);
};

const S_OPTS = [
  { key: 'S1', name: 'Actions on every stop (05)',
    a: () => driverDay(false, { sOpt: 'S1', level: 'half' }), al: 'Android · the driver, at half', i: () => driverDay(true, { sOpt: 'S1', level: 'peek' }), il: 'iPhone · the driver, at peek',
    says: `05 as written: the peek holds the time line and the next passenger; at half, the stop list with I'm here, On board and Absent under every stop (Absent greyed until 5 min after the planned pickup, "Absent · 07:46"). Everything is reachable; but three buttons per stop, for every stop, while driving.` },
  { key: 'S2', name: 'Chosen · only the next stop, at peek', chosen: true,
    a: () => driverDay(false, { sOpt: 'S2', level: 'peek' }), al: 'Android · the driver, at peek', i: () => driverDay(true, { sOpt: 'S2', level: 'half' }), il: 'iPhone · the driver, at half',
    says: `Your choice (S0-113). The peek is the next stop: "Next stop · 07:41", Maya Khoury, where, and two buttons, I'm here and Absent (greyed until 07:46). On board is dropped from the buttons (it stays optional, 05: the passenger can mark it, and arrival marks everyone). The other stops are plain rows at half, ending with the campus and the live arrival ("about 07:53, promise 07:55"). Navigate in the bar. No sharing badge on the map (S0-113, the student; the phone's own notification says the location is shared), and no Stop (S0-58).` },
];
const E_OPTS = [
  { key: 'E1', name: 'Chosen · a small red icon on the map', chosen: true,
    a: () => driverDay(false, { sOpt: 'S2', level: 'peek', e: 'E1' }), al: 'Android · the driver', i: () => passengerDay(true, { e: 'E1' }), il: 'iPhone · Maya, booked',
    says: `Your choice (S0-113), with your change: smaller, the icon only ("keep the emergency smaller and just the icon without the text"): a round white button with a red edge and the red icon, the size of the back button, read aloud as "Emergency",  at the top end of the map, opposite the back button, on both sides, from an hour before until the wrap-up. Always one tap away, whatever the sheet's height. It opens M50 (section 11).` },
  { key: 'E2', name: 'A red row at the foot of the sheet',
    a: () => driverDay(false, { sOpt: 'S2', level: 'half', e: 'E2' }), al: 'Android · the driver, at half', i: () => passengerDay(true, { level: 'half', e: 'E2' }), il: 'iPhone · Maya, at half',
    says: `Emergency as the sheet's last row, in red, like Cancel on the trip page. Quieter on the map; but it needs the sheet pulled up first, two moves away when it matters.` },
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
<title>CoUSJ trip day</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 9 of 13 · Trip day · A: the trip-day screen</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">On the road</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M36; S0-58, S0-66, S0-93, S0-109): from an hour before, the trip opens as trip day: the map with the route, the driven part grey and the driver's live car; the driver shares the position from Start trip with no Stop button; the passenger sees "On the way · live", the pickup range moving, the driver, and quick replies that send a chat message; one main action in the bar (driver: Start trip, then Navigate, then Arrived; passenger: Message, then I've arrived). Chosen (S0-113): S2, only the next stop carries I'm here and Absent; E1, Emergency as a small round red icon on the map.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-113</span></span>
</header>
${h2('1 · The driver\'s stops (S)', 'Driving, 2 km before Maya')}
${S_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · Emergency (E)', 'Driver and passenger')}
${E_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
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
export { driverDay, passengerDay, emergencyPill, sharing, liveLine };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
