// Section 8, sub-section E: changing a trip: edit (M30), cancel (M31), the driver's changes (M32), the weekly trip and seat (M33, M34)
// (Step 0, Thu 15 Oct 2026; A to D by S0-106, S0-107, S0-108, S0-110; S0-109 no deadlines, late in red).
//   node make-board.mjs -> design/canvas-src/S8-Changes.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M30-M34; 03 §4.2, §4.6: what can be edited, the server's cancel terms; S0-67 the confirmation sheet, the strip "Departure
// moved: 07:15 → 07:25 · Review"; S0-101 a weekly trip covers one weekday; S0-106 and S0-110: no weekly section on Trips and no weekly row on
// the trip page, the student: "so it's not overwhelming"). Open:
//   W how a weekly trip or seat is changed or stopped: Edit and Cancel ask "this day or every Monday" (no M33 / M34 pages), or 05's pages.
//   K how a passenger reviews the driver's changes (M32): a sheet over the trip, or a page.
// CHOSEN (same day, S0-111): W1 and K1 (both recommended). The options generator is kept outside the repo in the S0-111 backup (W2, K2
// stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, T, frame, aStatus, iStatus, BAR, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { scrim, sheetGrab, titleStyle, outlinedBtn } from '../detail-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { seatsRow, barWith } from '../seats-lab/make-board.mjs';
import { page as tripPage } from '../trippage-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S8-Changes.src.html');
const H = Number(process.env.BOARD_H || 2458);   // the measured height (measure.sh S8-Changes 1840)
const W = 1840;
const RED = '#BA1A1A', SOFT = '#ECECF2', FILL = '#EBECF2';
const s = (ios) => T(ios);

// ---------- pieces ----------
const whitePage = (ios, title, body, lab, icon) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, title)}<div style="position: absolute; left: 0; right: 0; top: ${ios ? 118 : 100}px; bottom: ${lab ? BAR(ios) : 0}px; overflow: hidden; box-sizing: border-box; padding: 4px 16px 0; display: flex; flex-direction: column; gap: 14px">${body}</div>${lab ? barWith(ios, lab, icon) : ''}`);
const seg = (ios, a, b) => { const p = (t, on, first) => `<span role="radio" aria-checked="${on}" style="flex: 1 1 0; min-height: 40px; display: flex; align-items: center; justify-content: center; gap: 6px; background: ${on ? TINT : '#FFFFFF'}; ${first ? `border-right: 1px solid ${F.OUT};` : ''} font-family: ${ios ? SFT : ROBOTO}; font-size: ${ios ? 15 : 14}px; line-height: 20px; font-weight: ${ios ? 600 : 500}; color: ${on ? ON_TINT : INK}">${on ? `<i-con name="check" size="18" color="${ON_TINT}"></i-con>` : ''}${t}</span>`; return `<span role="radiogroup" style="flex-shrink: 0; display: flex; border-radius: 999px; border: 1px solid ${F.OUT}; overflow: hidden">${p(a, true, true)}${p(b, false, false)}</span>`; };
const note = (ios, t) => `<span style="flex-shrink: 0; display: flex; align-items: center; gap: 8px; ${s(ios).sec}; color: ${MUTED}"><i-con name="bell-outline" size="18" color="${MUTED}"></i-con>${t}</span>`;
const radio = (ios, t, on) => `<span role="radio" aria-checked="${on}" style="display: flex; align-items: center; gap: 14px; min-height: 48px"><span aria-hidden="true" style="width: 20px; height: 20px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${on ? NAVY : F.OUT}; display: flex; align-items: center; justify-content: center">${on ? `<span style="width: 10px; height: 10px; border-radius: 999px; background: ${NAVY}"></span>` : ''}</span><span style="${s(ios).body}; color: ${INK}">${t}</span></span>`;
const redBtn = (ios, t) => `<span role="button" style="height: 56px; border-radius: 999px; background: ${RED}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; ${st(ios).button}">${t}</span>`;
const sheet = (ios, label, inner) => `${scrim}<div role="dialog" aria-label="${label}" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 12px">${sheetGrab(ios)}${inner}</div>`;
const rowLine = (ios, icon, t1, t2 = '', red = false, last = false) => `<span role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 14px; min-height: 56px; ${last ? '' : `border-bottom: 1px solid ${SOFT}`}"><span aria-hidden="true" style="width: 36px; height: 36px; flex-shrink: 0; border-radius: 999px; background: ${red ? '#FFDAD6' : FILL}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="20" color="${red ? RED : INK}"></i-con></span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s(ios).body}; color: ${red ? RED : INK}">${t1}</span>${t2 ? `<span style="${s(ios).sec}; color: ${MUTED}">${t2}</span>` : ''}</span></span>`;

// M30, the edit page (W1: the scope first)
const editPage = (ios, scoped) => whitePage(ios, 'Edit trip', `${scoped ? seg(ios, 'Only Mon 12 Oct', 'Every Monday') : ''}${F.field(ios, 'Start', 'Zouk Mosbeh, main road', 'chevron-right')}${F.field(ios, 'Leave at', '07:40', 'clock-outline')}${F.field(ios, 'At CST Mar Roukoz by', '08:05', 'clock-outline')}${seatsRow(ios, 3)}${note(ios, '2 passengers will be told and can cancel for free.')}`, 'Save changes', 'check');
// M31, the driver's cancel sheet over the trip (W1: the scope in the sheet)
// S0-111, revised the same day (the student: "if he already pressed on the ride don't say it again in this popup"): no trip line under the title
const cancelSheet = (ios, scoped) => sheet(ios, 'Cancel your trip?', `<span style="${titleStyle(ios)}; color: ${INK}">Cancel your trip?</span>${scoped ? `<span style="display: flex; flex-direction: column">${radio(ios, 'Only Mon 12 Oct', true)}${radio(ios, 'Every Monday from now on', false)}</span>` : ''}<span style="${st(ios).sec}; color: ${INK}">2 passengers will be told and fully refunded.</span><span style="display: flex; flex-direction: column; gap: 12px; margin-top: 4px">${redBtn(ios, 'Cancel trip')}${outlinedBtn(ios, 'Keep my trip')}</span>`);
// W2: 05's weekly pages
const m33 = (ios) => whitePage(ios, 'Weekly trip', `<span style="display: flex; flex-direction: column; gap: 2px"><span style="${st(ios).name}; color: ${INK}">Every Monday · To CST Mar Roukoz</span><span style="${s(ios).sec}; color: ${MUTED}">Leaves 07:30 · at CST by 07:55 · 3 seats</span></span><span style="padding-top: 4px; ${s(ios).cap}; color: ${MUTED}">Next days</span><span style="display: flex; flex-direction: column">${rowLine(ios, 'calendar-outline', 'Mon 12 Oct', '2 passengers')}${rowLine(ios, 'calendar-outline', 'Mon 19 Oct', '1 passenger', false, true)}</span><span style="display: flex; flex-direction: column">${rowLine(ios, 'pencil-outline', 'Edit weekly trip')}${rowLine(ios, 'close-circle-outline', 'Stop repeating', '', true, true)}</span>`);
const m34 = (ios) => whitePage(ios, 'Weekly seat', `<span style="display: flex; flex-direction: column; gap: 2px"><span style="${st(ios).name}; color: ${INK}">Every Monday with Karim Haddad</span><span style="${s(ios).sec}; color: ${MUTED}">Pickup 07:39 – 07:43 · at CST by 07:55</span></span><span style="padding-top: 4px; ${s(ios).cap}; color: ${MUTED}">Next weeks</span><span style="display: flex; flex-direction: column">${rowLine(ios, 'calendar-check-outline', 'Mon 12 Oct', 'Booked')}${rowLine(ios, 'calendar-check-outline', 'Mon 19 Oct', 'Booked', false, true)}</span><span style="display: flex; flex-direction: column">${rowLine(ios, 'calendar-remove-outline', 'Skip one week')}${rowLine(ios, 'close-circle-outline', 'Stop my weekly seat', '', true, true)}</span>`);
// M32, the driver's changes
// S0-111, revised the same day (the student: "it looks completely broken"): each change on two lines, a small label over old → new, nothing wraps
const changeBody = (ios) => `<span style="display: flex; flex-direction: column; gap: 12px">${[['clock-outline', 'Departure', '07:30', '07:40'], ['map-marker-account-outline', 'Pickup', '07:39&thinsp;–&thinsp;07:43', '07:49&thinsp;–&thinsp;07:53'], ['school-outline', 'At CST by', '07:55', '08:05']].map(([i, l, a, b]) => `<span style="display: flex; align-items: flex-start; gap: 12px"><span style="padding-top: 2px; display: flex"><i-con name="${i}" size="20" color="${MUTED}"></i-con></span><span style="display: flex; flex-direction: column; gap: 2px"><span style="${s(ios).cap}; color: ${MUTED}">${l}</span><span style="display: flex; align-items: center; gap: 8px; white-space: nowrap"><span style="${s(ios).sec}; color: ${MUTED}; text-decoration: line-through">${a}</span><i-con name="arrow-right" size="16" color="${MUTED}"></i-con><span style="${st(ios).name}; color: ${INK}">${b}</span></span></span></span>`).join('')}</span>`;
const changeSheet = (ios) => sheet(ios, 'Karim changed Monday\'s trip', `<span style="${titleStyle(ios)}; color: ${INK}">Karim changed Monday's trip</span>${changeBody(ios)}<span style="display: flex; flex-direction: column; gap: 12px; margin-top: 6px">${button(ios, 'Keep my seat', 'check')}${outlinedBtn(ios, 'Cancel for free', RED)}</span>`);
const changePage = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Trip changed')}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 122 : 104}px; display: flex; flex-direction: column; gap: 16px"><span style="${st(ios).name}; color: ${INK}">Karim changed Monday's trip</span>${changeBody(ios)}</div><div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 12px 16px ${ios ? 34 : 24}px; background: #FFFFFF; border-top: 1px solid ${LINE}; display: flex; flex-direction: column; gap: 12px">${button(ios, 'Keep my seat', 'check')}${outlinedBtn(ios, 'Cancel for free', RED)}</div>`);

const W_OPTS = [
  { key: 'W1', name: 'Chosen · Edit and Cancel ask "this day or every Monday"', chosen: true,
    a: () => editPage(false, true), al: 'Android · Edit trip on a weekly trip', i: () => tripPage(true, 'driver', 'T1', { overlay: cancelSheet(true, true) }), il: 'iPhone · Cancel trip on a weekly trip',
    says: `Your choice (S0-111). No weekly pages: on a weekly trip, Edit trip starts with the choice "Only Mon 12 Oct" or "Every Monday" (Android), and Cancel trip's sheet asks the same, "Only Mon 12 Oct" or "Every Monday from now on" (iPhone; it stops the weekly trip). A passenger's Cancel my seat does the same with "Only Mon 12 Oct" / "Stop my weekly seat". Holidays are skipped on their own (S0-101), so there is nothing else to manage. Fits your "not overwhelming": the trip page stays the one place. Not chosen: W2, the weekly pages.` },
  { key: 'W2', name: 'The weekly pages (05)',
    a: () => m33(false), al: 'Android · the driver\'s weekly trip (M33)', i: () => m34(true), il: 'iPhone · the passenger\'s weekly seat (M34)',
    says: `05 as written: a page for the weekly trip (the next days, Edit weekly trip, Stop repeating) and one for the weekly seat (the next weeks, Skip one week, Stop my weekly seat), opened from the "Every Monday" line. More to see in one place (the coming weeks); but two more screens, and the line becomes a link again.` },
];
const K_OPTS = [
  { key: 'K1', name: 'Chosen · a sheet over the trip', chosen: true,
    a: () => tripPage(false, 'passenger', 'T1', { overlay: changeSheet(false) }), al: 'Android · from the strip "Departure moved · Review"', i: () => tripPage(true, 'passenger', 'T1', { overlay: changeSheet(true) }), il: 'iPhone',
    says: `Your choice (S0-111). S0-67's strip on the trip ("Departure moved: 07:30 → 07:40 · Review") opens a sheet over it: "Karim changed Monday's trip", each change as the old value struck through → the new one (departure, your pickup, the arrival), then Keep my seat or Cancel for free (in red text on an outline; free because the driver changed the trip). Same look as every other confirmation. Not chosen: K2, a page.` },
  { key: 'K2', name: 'A page (05)',
    a: () => changePage(false), al: 'Android', i: () => changePage(true), il: 'iPhone',
    says: `05's route for M32: the same content on its own page, the two buttons at the bottom. More room if many things changed; one more screen.` },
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
<title>CoUSJ trip changes</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 8 of 13 · Requests and trips · E: changes</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">When plans change</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M30–M32; 03 §4.2, §4.6; S0-67, S0-110): Edit trip changes the start, the times and the seats (not the day, the campus or the direction), and the passengers are told and may cancel for free; Cancel is a confirmation sheet with the server's terms (late fees and reasons as 05 has them); a passenger reviews the driver's changes from the trip's strip. Chosen (S0-111): W1, Edit and Cancel ask "this day or every Monday" (no weekly pages); K1, the driver's changes in a sheet over the trip.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Thu 15 Oct 2026 · S0-111</span></span>
</header>
${h2('1 · Weekly trips and seats (W)', 'Changing or stopping "every Monday"')}
${W_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · The driver\'s changes (K)', 'A booked passenger, after Karim edits')}
${K_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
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
export { editPage, cancelSheet, changeSheet, m33, m34 };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
