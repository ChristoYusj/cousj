// Section 7, sub-section B: the time and the weekly repeat of Offer a ride, on M16 (M18 merged into it by S0-100) (Step 0, Tue 13 Oct 2026;
// A by S0-100).
//   node make-board.mjs -> design/canvas-src/S7-Time.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M18; 03 DL-6 the 05:00-22:59 window and at most 3 h between leaving and the promise, DL-16 30 min of lead;
// S0-68 the day chips and the time in an outlined field that opens the phone's own picker; S0-100 the route and the time on one
// page, no "Day" caption; 07 AppTextField's error: the error colour and icon replace the helper). Open:
//   R the weekly repeat: several weekdays in one go (05's WeekdayPicker), or one day like the passenger's switch (S0-90 K1).
// Drawn as checks (05's rules, with the student's trim of caution lines, S0-96): the errors show under a field only when needed.
// CHOSEN (same day, S0-101): R2 "One day", like passengers: one date, and "Every week" repeats that weekday ("Every Monday · holidays
// are skipped"); a driver who drives several days publishes one weekly trip per day; 05's WeekdayPicker is not used anywhere now.
// The checks stand as drawn. The options generator is kept outside the repo in the S0-101 backup as time-lab-options-v1.mjs (R1 stays
// below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, ROBOTO, SFT, T } from '../phone-kit/kit.mjs';
import * as F from '../form-lab/make-board.mjs';
import { routeCard, page } from '../offer-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S7-Time.src.html');
const H = Number(process.env.BOARD_H || 2458);   // the measured height (measure.sh S7-Time 1840)
const W = 1840;
const RED = '#BA1A1A';
const s = (ios) => T(ios);

// ---------- the pieces ----------
const dayChips = (ios, today = false) => `<span style="display: flex; gap: 8px; flex-shrink: 0; overflow: hidden; margin-right: -16px">${F.chipEl(ios, 'Today', today)}${F.chipEl(ios, 'Tomorrow')}${F.chipEl(ios, 'Mon 12 Oct', !today)}${F.chipEl(ios, 'Tue 13 Oct')}</span>`;
const sw = (ios, on) => on
  ? (ios ? `<span aria-hidden="true" style="position: relative; width: 51px; height: 31px; flex-shrink: 0; border-radius: 999px; background: ${NAVY}"><span style="position: absolute; right: 2px; top: 2px; width: 27px; height: 27px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 2px 4px 0px rgba(0,0,0,0.2)"></span></span>`
    : `<span aria-hidden="true" style="position: relative; width: 52px; height: 32px; flex-shrink: 0; box-sizing: border-box; border-radius: 999px; background: ${NAVY}"><span style="position: absolute; right: 4px; top: 4px; width: 24px; height: 24px; border-radius: 999px; background: #FFFFFF; display: flex; align-items: center; justify-content: center"><i-con name="check" size="16" color="${NAVY}"></i-con></span></span>`)
  : F.sw(ios);
const weekRow = (ios, on, sub) => `<span role="switch" aria-checked="${on}" style="display: flex; align-items: center; gap: 16px; min-height: 56px; flex-shrink: 0"><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s(ios).body}; color: ${INK}">Every week</span>${sub ? `<span style="${s(ios).sec}; color: ${MUTED}">${sub}</span>` : ''}</span>${sw(ios, on)}</span>`;
const usual = (ios) => `<span style="flex-shrink: 0; margin-top: -8px; display: flex; align-items: center; gap: 6px; ${s(ios).sec}; color: ${MUTED}"><i-con name="car-clock" size="18" color="${MUTED}"></i-con>Usually 22 min at this hour</span>`;
// 07 AppTextField with an error: the outline and the label in the error colour, 2 dp; the error line with the icon under it
const errField = (ios, lab, val, msg) => `<span style="display: flex; flex-direction: column; gap: 4px; flex-shrink: 0"><span role="button" aria-invalid="true" style="position: relative; display: flex; align-items: center; gap: 12px; min-height: 56px; box-sizing: border-box; padding: 0 11px 0 15px; border-radius: 16px; border: 2px solid ${RED}"><span style="position: absolute; left: 11px; top: -10px; padding: 0 4px; background: #FFFFFF; ${s(ios).cap}; color: ${RED}; white-space: nowrap">${lab}</span><span style="flex-grow: 1; ${s(ios).body}; color: ${INK}">${val}</span><i-con name="alert-circle" size="24" color="${RED}"></i-con></span><span style="display: flex; align-items: flex-start; gap: 6px; padding: 0 4px 0 16px; ${s(ios).sec}; color: ${RED}">${msg}</span></span>`;
const toTimes = (ios) => `${F.field(ios, 'Leave at', '07:30', 'clock-outline')}${F.field(ios, 'At CST Mar Roukoz by', '07:55', 'clock-outline')}${usual(ios)}`;
const fromTimes = (ios) => `${F.field(ios, 'Leave CST Mar Roukoz at', '17:30', 'clock-outline')}`;

// R1: the switch first; on, the date chips become the weekday chips (05's WeekdayPicker, Mon and Wed chosen), one time for all
const r1 = (ios, on, from = false) => page(ios, '1 of 3', `${routeCard(ios, { swapped: from })}${weekRow(ios, on, on ? 'Holidays are skipped' : '')}${on ? F.weekdays(ios) : dayChips(ios)}${from ? fromTimes(ios) : toTimes(ios)}`);
// R2: S0-90's K1 for the driver: one day, the switch repeats that day
const r2 = (ios, from = false) => page(ios, '1 of 3', `${routeCard(ios, { swapped: from })}${dayChips(ios)}${from ? fromTimes(ios) : toTimes(ios)}${weekRow(ios, true, 'Every Monday · holidays are skipped')}`);

const R_OPTS = [
  { key: 'R1', name: 'Several weekdays in one go',
    a: () => r1(false, true), al: 'Android · every week, Monday and Wednesday', i: () => r1(true, false), il: 'iPhone · one day (the switch off)',
    says: `"Every week" sits above the days. Off, you pick one date (iPhone). On, the dates become the weekdays (05's picker, S0-68's chips) and you tick every day you drive, at the same time (Android: Monday and Wednesday). One weekly trip covers them; each day still becomes its own trip that passengers find and book day by day. The switch's one line, "Holidays are skipped", is the only note. Next stays off until at least one day is ticked.` },
  { key: 'R2', name: 'Chosen · one day, like passengers', chosen: true,
    a: () => r2(false), al: 'Android · every Monday', i: () => r2(true, true), il: 'iPhone · from the campus, every Monday',
    says: `Your choice (S0-101), the passenger's rule (S0-90, K1): pick one date, and "Every week" under the times repeats that day, its one line saying "Every Monday · holidays are skipped". The same control on both sides of the app. A driver who drives Monday, Wednesday and Friday publishes three weekly trips, one per day, each with its own time. Not chosen: R1, several weekdays in one go.` },
];

// ---------- checks: the errors ----------
const errPromise = (ios) => page(ios, '1 of 3', `${routeCard(ios)}${dayChips(ios)}${F.field(ios, 'Leave at', '07:30', 'clock-outline')}${errField(ios, 'At CST Mar Roukoz by', '07:40', 'With 22 min of driving: 07:52 or later')}${weekRow(ios, false, '')}`, false);
const errLead = (ios) => page(ios, '1 of 3', `${routeCard(ios)}${dayChips(ios, true)}${errField(ios, 'Leave at', '10:00', 'Leave at least 30 min from now: 10:11 or later')}${F.field(ios, 'At CST Mar Roukoz by', '10:30', 'clock-outline')}${weekRow(ios, false, '')}`, false);

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const rRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col(o.al, o.a())}${col(o.il, o.i())}${says(o.says)}</div>`);
const checks = cardBox(`${keyHead({ key: '✓', name: 'Already decided: the errors, only when needed' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · the promise is too early', errPromise(false))}${col('iPhone · today, too soon (it is 9:41)', errLead(true))}${says(`05's rules, drawn in 07's field error (the outline, the label and the line in red, with the icon): the promise must leave room for the drive ("With 22 min of driving: 07:52 or later"), and today's trip must start at least 30 min from now (03 DL-16: "10:11 or later"). Both times stay between 05:00 and 22:59, at most 3 h apart (DL-6). Next stays off while a field is in error. Following your trim of caution lines (S0-96), 05's standing hints are not shown: "Passengers see this promise.", "Passengers can request until 15 min before departure, so publish at least 30 min ahead" and "Next week's trips are created automatically"; the errors say what to do when it matters.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ offer a ride time</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 7 of 13 · Offer a ride · B: the time and the repeat</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">When do you drive?</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M18; 03 DL-6, DL-16; S0-68, S0-100): the time sits under the route card on the same page; to the campus, "Leave at" and "At CST Mar Roukoz by" (the promise passengers see) with the usual drive time; from the campus, "Leave CST Mar Roukoz at"; each time opens the phone's own picker; the dates run from today to 7 days ahead; holidays are skipped for weekly trips. Chosen (S0-101): R2, one day, like passengers; "Every week" repeats that day, and holidays are skipped.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Tue 13 Oct 2026 · S0-101</span></span>
</header>
${h2('1 · Every week (R)', 'Offer a ride, step 1: under the route card')}
${R_OPTS.filter((o) => o.chosen).map(rRow).join('\n')}
${h2('2 · When a time doesn\'t work', 'For checking')}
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
export { dayChips, weekRow, errField, usual };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
