// Section 9, sub-section D: arrival and wrap-up (M40), and contesting (M41) (Step 0, Fri 16 Oct 2026; A to C by S0-113 to S0-115).
//   node make-board.mjs -> design/canvas-src/S9-Arrival.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M40, M41; S0-58 the late-arrival marks in the core: up to 5 min nothing, beyond a mark; 24 h to contest; X4 rating,
// X6 money; S0-109 late in red, no clock deadlines on cards; S0-111b sheets don't repeat the trip; S0-115 short sheets). Open:
//   A the wrap-up: its own page (05), or a sheet over the trip when you arrive;
//   C contesting: its own page with the reasons (05), or a sheet.
// CHOSEN (same day, S0-116): A2 and C2 (both recommended). Options generator kept in the S0-116 backup (A1, C1 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, T, frame, aStatus, iStatus, BAR, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { scrim, sheetGrab, titleStyle, outlinedBtn, noteField } from '../detail-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { driverDay, passengerDay } from '../tripday-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S9-Arrival.src.html');
const H = Number(process.env.BOARD_H || 2432);   // the measured height (measure.sh S9-Arrival 1840)
const W = 1840;
const RED = '#BA1A1A', OUT = '#767680', SOFT = '#ECECF2';
const s = (ios) => T(ios);

// ---------- pieces ----------
const good = (ios, t) => `<span style="display: flex; align-items: center; gap: 8px; ${s(ios).secStrong}; font-size: ${ios ? 15 : 14}px; color: ${TEAL}"><i-con name="check-circle" size="20" color="${TEAL}"></i-con>${t}</span>`;
const bad = (ios, t) => `<span style="display: flex; align-items: center; gap: 8px; ${s(ios).secStrong}; font-size: ${ios ? 15 : 14}px; color: ${RED}"><i-con name="clock-alert-outline" size="20" color="${RED}"></i-con>${t}</span>`;
const plain = (ios, icon, t) => `<span style="display: flex; align-items: center; gap: 8px; ${s(ios).sec}; font-size: ${ios ? 15 : 14}px; color: ${INK}"><i-con name="${icon}" size="20" color="${MUTED}"></i-con>${t}</span>`;
const link = (ios, t, red = false) => `<span role="button" style="align-self: flex-start; min-height: 44px; display: flex; align-items: center; ${s(ios).secStrong}; color: ${red ? RED : NAVY}">${t}</span>`;
const bigTitle = (ios, t) => `<span style="${titleStyle(ios)}; color: ${INK}">${t}</span>`;
// the content of the wrap-up, per side
const driverWrap = (ios) => `${bigTitle(ios, 'Arrived at CST 08:01')}${bad(ios, '6 min after your promise: a late-arrival mark')}${plain(ios, 'cash', '$3.30 (test) comes to you at 09:12')}${link(ios, 'Contest the mark')}`;
const passengerWrap = (ios) => `${bigTitle(ios, 'Arrived at CST 07:52')}${good(ios, 'On time')}${plain(ios, 'cash', 'Your $1.65 (test) goes to Karim at 09:12')}${link(ios, 'Something\'s wrong?')}`;
const sheetOver = (ios, inner, btn) => `${scrim}<div role="dialog" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 10px">${sheetGrab(ios)}${inner}<span style="display: flex; flex-direction: column; gap: 12px; margin-top: 4px">${btn}</span></div>`;
const page = (ios, title, inner, lab, icon) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, title)}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 122 : 104}px; display: flex; flex-direction: column; gap: 12px">${inner}</div><div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${button(ios, lab, icon)}</div>`);

// contest
const radio = (ios, t, on) => `<span role="radio" aria-checked="${on}" style="display: flex; align-items: center; gap: 14px; min-height: 44px"><span aria-hidden="true" style="width: 20px; height: 20px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${on ? NAVY : OUT}; display: flex; align-items: center; justify-content: center">${on ? `<span style="width: 10px; height: 10px; border-radius: 999px; background: ${NAVY}"></span>` : ''}</span><span style="${s(ios).body}; color: ${INK}">${t}</span></span>`;
const reasons = (ios) => `<span style="display: flex; flex-direction: column">${radio(ios, 'Accident or emergency', false)}${radio(ios, 'Road closure', true)}${radio(ios, 'Police check', false)}${radio(ios, 'Other', false)}</span>`;
const contestInner = (ios) => `${bigTitle(ios, 'Why were you late?')}${reasons(ios)}${noteField(ios).replace('Note to the driver (optional)', 'Anything to add (optional)').replace('0 / 200', '0 / 500')}<span style="${s(ios).sec}; color: ${MUTED}">A moderator decides. Nothing changes until then.</span>`;

const A_OPTS = [
  { key: 'A1', name: 'Its own page (05)',
    a: () => page(false, 'Mon 12 Oct · To CST', `${driverWrap(false)}`, 'Rate your passengers', 'star-outline'), al: 'Android · Karim, 6 min late',
    i: () => page(true, 'Mon 12 Oct · To CST', `${passengerWrap(true)}`, 'Rate Karim', 'star-outline'), il: 'iPhone · Maya, on time',
    says: `05's wrap-up page (from Arrived, and later from Trips → Past): the arrival time, the result (on time in teal; late in red with the mark), the money with the wallet (X6), the way to contest, and rating (X4) in the bar.` },
  { key: 'A2', name: 'Chosen · a sheet over the trip', chosen: true,
    a: () => driverDay(false, { e: '', overlay: sheetOver(false, driverWrap(false), button(false, 'Rate your passengers', 'star-outline')) }), al: 'Android · Karim taps Arrived',
    i: () => passengerDay(true, { overlay: sheetOver(true, passengerWrap(true), button(true, 'Rate Karim', 'star-outline')) }), il: 'iPhone · Maya, at arrival',
    says: `Your choice (S0-116). The same content as a sheet over the trip the moment you arrive, like every other confirmation; closing it leaves you on the finished trip, which keeps the result (and stays in Trips → Past). One screen less; the line "Contest the mark" / "Something's wrong?" opens the contest.` },
];
const C_OPTS = [
  { key: 'C1', name: 'Its own page (05)',
    a: () => page(false, 'Contest', contestInner(false), 'Send', 'send-outline'), al: 'Android · Karim contests the mark', i: () => page(true, 'Contest', contestInner(true), 'Send', 'send-outline'), il: 'iPhone',
    says: `05's contest page: the reasons as a radio list (for a late arrival: Accident or emergency, Road closure, Police check, Other), a note up to 500 characters, one line "A moderator decides. Nothing changes until then.", and Send. No clock deadline on the page (S0-109); the 24 h are said where you see the mark.` },
  { key: 'C2', name: 'Chosen · a sheet', chosen: true,
    a: () => driverDay(false, { overlay: sheetOver(false, contestInner(false), button(false, 'Send', 'send-outline')) }), al: 'Android · Karim contests the mark', i: () => driverDay(true, { overlay: sheetOver(true, contestInner(true), button(true, 'Send', 'send-outline')) }), il: 'iPhone',
    says: `Your choice (S0-116). The same reasons, note and line in a sheet over the trip, with Send. Consistent with A2 and the other confirmations; the sheet is tall but it fits on both phones.` },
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
<title>CoUSJ arrival</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 9 of 13 · Trip day · D: arrival and contest</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">You've arrived</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M40, M41; S0-58, S0-109, S0-111b, S0-115): Arrived (driver) or I've arrived (passenger), or the campus geofence, records the arrival; up to 5 min after the promise nothing happens, beyond it a late-arrival mark; the other side has 24 h to contest a mark or a no-show; a moderator decides; rating (X4) and the money (X6) come with the extras. Chosen (S0-116): A2, the wrap-up as a sheet over the trip; C2, contesting in a sheet.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-116</span></span>
</header>
${h2('1 · The wrap-up (A)', 'Right after arriving')}
${A_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · Contesting (C)', 'Karim contests his late-arrival mark')}
${C_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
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
export { driverWrap, passengerWrap, contestInner };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
