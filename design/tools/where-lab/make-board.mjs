// Section 6, sub-section A: the "Where to?" screen (Step 0, Mon 12 Oct 2026; section 5 locked by S0-89; the student chose the order
// A "Where to?", B the pickup point, C the results, D trip detail and the request, E posting a ride request).
//   node make-board.mjs -> design/canvas-src/S6-WhereTo.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M22; S0-30 one campus and no free-text destination; S0-68 the trip step: the route card with the swap button,
// the day chips, the time in an outlined field, Search in the bar; S0-85 the recent campuses first here; S0-87 X7 Saved rides
// here, under Recent). The campuses and their areas come from 02 §14 (the seed of 2 Oct 2026). Open:
//   C how the campus step looks (a full page, or a sheet over Home's map);
//   K the weekly choice (S0-68's "Every week" switch on the chosen day, or 05's "Every week on…" with the weekday picker).
// CHOSEN (same day, S0-90): the student chose C1 "A full page" and K1 "One switch" (both recommended); the board is redrawn as
// chosen; the options generator is kept outside the repo in the S0-90 backup as where-lab-options-v1.mjs (C2 and K2 stay below).
// S0-91 (Mon 12 Oct 2026): the student: "instead of saved searches, make it saved rides"; the X7 label reads "Saved rides".
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, T, frame, aStatus, iStatus, SHADOW_UP } from '../phone-kit/kit.mjs';
import * as F from '../form-lab/make-board.mjs';
import * as L from '../list-lab/make-board.mjs';
import { mapImg, bell, statusOver } from '../home-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S6-WhereTo.src.html');
const H = Number(process.env.BOARD_H || 2458);   // the measured height (measure.sh S6-WhereTo 1840)
const W = 1840;
const FILL = '#EBECF2';   // elevation.level3 (S0-84)

// 02 §14: the nine campuses, by `sort`, with the area line of 05 M22
const CAMPUSES = [
  ['CSM Medical Sciences', 'Beirut, Achrafieh'], ['CFDSS Huvelin', 'Beirut, Mar Mikhael'], ['CST Mar Roukoz', 'Mar Roukoz, Dekwaneh'],
  ['CSH Humanities', 'Beirut, Ras El Nabaa'], ['CIS Innovation & Sport', 'Beirut, Adliyeh'], ['CLN Ras Maska', 'Ras Maska, Koura'],
  ['CLS Bramieh, Saida', 'Bramieh, Saida'], ['CZB Hazerta, Zahle', 'Hazerta, Zahlé'], ['CZB Taanayel', 'Taanayel, Zahlé district'],
];
const RECENT = [0, 2, 1];   // CSM, CST, CFDSS: the member's own recent campuses (≤ 3, newest first)

const s = (ios) => T(ios);
const sectionLabel = (ios, t) => `<span style="flex-shrink: 0; padding: 14px 0 4px; ${ios ? `font-family: ${SFT}; font-size: 13px; line-height: 18px; font-weight: 600` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px`}; color: ${MUTED}">${t}</span>`;
const lead = (icon, bg, fg, round = true) => `<span aria-hidden="true" style="width: 36px; height: 36px; flex-shrink: 0; border-radius: ${round ? 999 : 10}px; background: ${bg}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="20" color="${fg}"></i-con></span>`;
const row = (ios, leadEl, t1, t2) => `<span role="radio" aria-checked="false" style="flex-shrink: 0; min-height: 56px; display: flex; align-items: center; gap: 14px; border-bottom: 1px solid #F0F0F4"><span style="display: flex">${leadEl}</span><span style="min-width: 0; display: flex; flex-direction: column"><span style="${s(ios).body}; color: ${INK}">${t1}</span><span style="${s(ios).sec}; color: ${MUTED}">${t2}</span></span></span>`;
const campusMark = lead('school', NAVY, '#FFFFFF', false);
// the campus search: E1's outlined field (S0-68), empty
const search = (ios) => `<span role="searchbox" style="flex-shrink: 0; display: flex; align-items: center; gap: 12px; min-height: 56px; box-sizing: border-box; padding: 0 16px; border-radius: 16px; border: 1px solid ${F.OUT}"><i-con name="magnify" size="24" color="${MUTED}"></i-con><span style="${s(ios).body}; color: ${MUTED}">Search a campus</span></span>`;
const lists = (ios, n = CAMPUSES.length) => `${sectionLabel(ios, 'Recent')}${RECENT.map((i) => row(ios, lead('history', FILL, INK), CAMPUSES[i][0], CAMPUSES[i][1])).join('')}${sectionLabel(ios, 'Saved rides · X7')}${row(ios, lead('bookmark-outline', FILL, INK), 'To CST Mar Roukoz, by 07:55', 'From Gemmayzeh · Mondays')}${sectionLabel(ios, 'All campuses')}${CAMPUSES.slice(0, n).map(([a, b]) => row(ios, campusMark, a, b)).join('')}`;

// C1: a full page (05: two steps on one screen; the campus step first)
const page = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Where to?')}<div style="position: absolute; left: 0; right: 0; top: ${ios ? 118 : 100}px; bottom: 0; overflow: hidden; box-sizing: border-box; padding: 0 16px; display: flex; flex-direction: column">${search(ios)}${lists(ios)}</div>`);
// C2: a sheet over Home's map, the campuses still visible above it
const sheet = (ios) => {
  const r = ios ? 34 : 28, top = ios ? 300 : 280;
  const body = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: 0; box-sizing: border-box; padding: 0 16px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden; display: flex; flex-direction: column"><span aria-hidden="true" style="align-self: center; margin: ${ios ? 5 : 16}px 0 ${ios ? 12 : 10}px; width: ${ios ? 36 : 32}px; height: ${ios ? 5 : 4}px; border-radius: 999px; background: ${ios ? 'rgba(60,60,67,0.30)' : MUTED}"></span><span style="flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px"><span style="${ios ? `font-family: ${SFT}; font-size: 20px; line-height: 25px; font-weight: 600` : `font-family: ${ROBOTO}; font-size: 22px; line-height: 28px`}; color: ${INK}">Where to?</span><span role="button" aria-label="Close" style="width: 40px; height: 40px; border-radius: 999px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="close" size="20" color="${INK}"></i-con></span></span>${search(ios)}${lists(ios, 4)}</div>`;
  return ios ? L.iPhone(`${mapImg(true, -120)}${statusOver(true)}${bell(true)}${body}`) : L.androidPhone(`${mapImg(false, -130)}${statusOver(false)}${bell(false)}${body}`);
};

// K: the trip step (S0-68's drawing), with the two weekly choices
const tripK1 = (ios) => F.screen(ios, `${F.routeCard(ios)}${F.dayRow(ios)}${F.field(ios, 'Arrive at CST Mar Roukoz by', '07:55', 'clock-outline')}${F.weekly(ios)}`);
const seg = (ios, a, b) => { const p = (t, on, first) => `<span role="radio" aria-checked="${on}" style="flex: 1 1 0; min-height: 40px; display: flex; align-items: center; justify-content: center; gap: 6px; background: ${on ? TINT : '#FFFFFF'}; ${first ? `border-right: 1px solid ${F.OUT};` : ''} font-family: ${ios ? SFT : ROBOTO}; font-size: ${ios ? 15 : 14}px; line-height: 20px; font-weight: ${ios ? 600 : 500}; color: ${on ? ON_TINT : INK}">${on ? `<i-con name="check" size="18" color="${ON_TINT}"></i-con>` : ''}${t}</span>`; return `<span role="radiogroup" style="flex-shrink: 0; display: flex; border-radius: 999px; border: 1px solid ${F.OUT}; overflow: hidden">${p(a, false, true)}${p(b, true, false)}</span>`; };
const tripK2 = (ios) => F.screen(ios, `${F.routeCard(ios)}${seg(ios, 'Once', 'Every week')}<span style="display: flex; flex-direction: column; gap: 8px; flex-shrink: 0"><span style="${s(ios).cap}; color: ${MUTED}">Every week on</span>${F.weekdays(ios)}</span>${F.field(ios, 'Arrive at CST Mar Roukoz by', '07:55', 'clock-outline')}`);

const C_OPTS = [
  { key: 'C1', name: 'Chosen · a full page', chosen: true, draw: page,
    says: `Your choice (S0-90): "Where to?" on Home opens a page, as in taxi apps: the campus search on top, then Recent (your last three campuses, S0-85), Saved rides (X7, S0-87) and All campuses, each with its area line ("CSM Medical Sciences · Beirut, Achrafieh"). One tap on a campus and the same page moves on to the trip (the route card of S0-68). Big rows, the whole list in reach, and the back button returns to Home. Not chosen: C2, a sheet over Home's map.` },
  { key: 'C2', name: 'A sheet over Home\'s map', draw: sheet,
    says: `The same lists in a sheet rising over Home's map, which stays visible above with the campuses on it: you see where each campus is while you pick. But the sheet holds fewer rows at once, and the trip step after it needs the whole height anyway, so the sheet would grow into a page.` },
];
const K_OPTS = [
  { key: 'K1', name: 'Chosen · an "Every week" switch on the chosen day', chosen: true, draw: tripK1,
    says: `Your choice (S0-90), S0-68's drawing: you pick one day with the chips, then "Every week" repeats that day until you or the driver stop it (no grey line under the switch, S0-142b). One switch, one line. A member who rides on Monday, Wednesday and Friday makes three weekly requests, one per day, which is also how drivers' weekly trips are matched, day by day. Not chosen: K2, "Every week on…" with the weekday picker.` },
  { key: 'K2', name: '"Every week on…" with the weekday picker', draw: tripK2,
    says: `05's rule: "Once" or "Every week", then the weekday chips (S0-68's WeekdayPicker; Monday and Wednesday chosen) and one time for all of them. Several days in one go; but one request then covers days that different drivers serve, and the results have to show each day apart.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', o.draw(false))}${col('iPhone', o.draw(true))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ Where to</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 6 of 13 · Find a ride · A: "Where to?"</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Which campus, and when</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M22; S0-30, S0-68, S0-85, S0-87): the destination is always one USJ campus, never free text; the campus step has a search, Recent, Saved rides (X7) and All campuses with their areas; the trip step is S0-68's route card (pickup point to campus, the swap button for the way back), the day chips, the time, and Search. Tapping a campus on Home's map skips straight to the trip step. Chosen (S0-90): C1, a full page; K1, one "Every week" switch on the chosen day.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Mon 12 Oct 2026 · S0-90</span></span>
</header>
${h2('1 · Choosing the campus (C)', 'After "Where to?" on Home')}
${C_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · Every week (K)', 'The trip step, after the campus (S0-68)')}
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
writeFileSync(SRC, body);
console.log('wrote', SRC);
