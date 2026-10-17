// Section 8, sub-section A: the Trips tab (M12) (Step 0, Thu 15 Oct 2026; section 7 locked by S0-105; the student chose the order A My
// trips, B Requests, C accept / decline, D the trip page, E changes).
//   node make-board.mjs -> design/canvas-src/S8-Trips.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M12; S0-69 one list: the chips All · Driving · Riding, Upcoming by day then Past; S0-71 each trip its own white
// card with the state in a footer; S0-59 the empty state; S0-99 a ride request lives in Requests -> Sent, so M12's "My ride requests"
// section goes; S0-101 a weekly trip or seat covers one weekday). Open:
//   W how weekly trips show: 05's "Repeating" section of series cards on top, or a repeat line on the trip's own card.
// CHOSEN (same day, S0-106): W2 "Repeat line" (recommended). The options generator is kept outside the repo in the S0-106 backup as
// trips-lab-options-v1.mjs (W1 stays below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, SOFT, RANGE, T, dayLabel, sectionLabel, trips } from '../list-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S8-Trips.src.html');
const H = Number(process.env.BOARD_H || 2380);   // the measured height (measure.sh S8-Trips 1840)
const W = 1840;
const TILE_SHADOW = 'box-shadow: 0px 1px 3px 0px rgba(17,26,85,0.12)';
const FILL = '#EBECF2';

const check = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="16" color="${TEAL}"></i-con></span>`;
const tile = (icon) => `<span aria-hidden="true" style="width: 44px; height: 44px; flex-shrink: 0; box-sizing: border-box; border-radius: 14px; background: #FFFFFF; ${TILE_SHADOW}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${NAVY}"></i-con></span>`;
const ST = {
  confirmed: { label: 'Confirmed', icon: 'check-circle-outline', ink: TEAL },
  open: { label: 'Open', icon: 'seat-passenger', ink: MUTED },
  completed: { label: 'Completed', icon: 'flag-checkered', ink: NAVY },
};
const stateEl = (ios, k) => { const v = ST[k]; return `<span style="display: flex; align-items: center; gap: 6px; ${T(ios).secStrong}; color: ${v.ink}"><i-con name="${v.icon}" size="18" color="${v.ink}"></i-con><span>${v.label}</span></span>`; };
const repeatLine = (ios, t) => `<span style="display: flex; align-items: center; gap: 4px; ${T(ios).sec}; color: ${MUTED}"><i-con name="repeat" size="16" color="${MUTED}"></i-con>${t}</span>`;
// S0-71's card, with an optional repeat line (W2)
const tripCard = (ios, it, rep = '') => { const s = T(ios); return `<div role="button" style="flex-shrink: 0; border-radius: 16px; background: #FFFFFF; overflow: hidden"><span style="display: flex; align-items: center; gap: 16px; min-height: 72px; box-sizing: border-box; padding: 12px 4px 12px 16px">${tile(it.role === 'ride' ? 'seat-passenger' : 'car')}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="${s.name}; color: ${INK}">${it.title}</span><span style="display: flex; flex-direction: column; gap: 4px; ${s.sec}; color: ${MUTED}"><span>${it.sub}</span><span>${it.who ? `<span style="white-space: nowrap">${it.who}${check}</span>` : it.people}</span>${rep ? repeatLine(ios, rep) : ''}</span></span><span style="width: 40px; display: flex; justify-content: center; flex-shrink: 0"><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span></span><span style="display: flex; align-items: center; justify-content: center; min-height: 40px; box-sizing: border-box; padding: 8px 16px; border-top: 1px solid ${SOFT}">${stateEl(ios, it.st)}</span></div>`; };
// W1: 05's series card
const seriesCard = (ios, icon, t1, t2, t3) => { const s = T(ios); return `<div role="button" style="flex-shrink: 0; border-radius: 16px; background: #FFFFFF; display: flex; align-items: center; gap: 16px; min-height: 72px; box-sizing: border-box; padding: 12px 4px 12px 16px">${tile(icon)}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="${s.name}; color: ${INK}">${t1}</span><span style="${s.sec}; color: ${MUTED}">${t2}</span><span style="${s.sec}; color: ${MUTED}">${t3}</span></span><span style="width: 40px; display: flex; justify-content: center; flex-shrink: 0"><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span></div>`; };

const KH = 'Karim Haddad';
const A = { role: 'ride', title: 'To CST Mar Roukoz', sub: `Pickup ${RANGE}`, who: KH, st: 'confirmed' };
const B = { role: 'drive', title: 'From CST Mar Roukoz', sub: 'Leaves 17:30', people: '2 passengers, 1 seat left', st: 'open' };
const P1 = { role: 'drive', title: 'From CST Mar Roukoz', sub: 'Left 17:30', people: '2 passengers', st: 'completed' };
const group = (cards) => `<div style="display: flex; flex-direction: column; gap: 8px; flex-shrink: 0">${cards.join('')}</div>`;

const listW1 = (ios) => `${sectionLabel(ios, 'Repeating')}${group([seriesCard(ios, 'seat-passenger', 'Every Monday · To CST Mar Roukoz', `Pickup ${RANGE}`, `With ${KH}`), seriesCard(ios, 'car', 'Every Monday · From CST Mar Roukoz', 'Leaves 17:30', '3 seats')])}${sectionLabel(ios, 'Upcoming')}${dayLabel(ios, 'Mon 12 Oct')}${group([tripCard(ios, A), tripCard(ios, B)])}`;
const listW2 = (ios) => `${sectionLabel(ios, 'Upcoming')}${dayLabel(ios, 'Mon 12 Oct')}${group([tripCard(ios, A, 'Every Monday'), tripCard(ios, B, 'Every Monday')])}${sectionLabel(ios, 'Past')}${dayLabel(ios, 'Fri 9 Oct')}${group([tripCard(ios, P1)])}`;

// the empty state (S0-59): the icon tile, one line, the two actions
const outBtn = (ios, t) => `<span role="button" style="height: 40px; box-sizing: border-box; padding: 0 16px; border-radius: 999px; border: 1px solid #767680; display: flex; align-items: center; ${T(ios).secStrong}; color: ${NAVY}">${t}</span>`;
const empty = (ios) => `<div style="margin-top: 40px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center"><span aria-hidden="true" style="width: 56px; height: 56px; border-radius: 16px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="calendar-outline" size="28" color="${INK}"></i-con></span><span style="${T(ios).body}; color: ${INK}">No trips in the next 7 days.</span><span style="display: flex; gap: 8px">${outBtn(ios, 'Find a ride')}${outBtn(ios, 'Offer a ride')}</span></div>`;

const W_OPTS = [
  { key: 'W1', name: 'A Repeating section on top (05)',
    says: `05 as written: a "Repeating" section above the days, one card per weekly trip or weekly seat ("Every Monday · To CST Mar Roukoz", the time, the driver or the seats), each opening its page (M33 for your weekly trip, M34 for your weekly seat); then the days. Everything weekly in one place; but each weekly trip shows twice (its card on top, its next day below), and with one weekday per weekly trip (S0-101) a member who drives three days has three cards before the first day.` },
  { key: 'W2', name: 'Chosen · a repeat line on the trip\'s card', chosen: true,
    says: `Your choice (S0-106). No extra section: a weekly trip is just its next day's card, with one more muted line, the repeat icon and "Every Monday". The trip page (D) holds "Every Monday" with the way to change or stop the weekly trip (M33, M34, settled with E). The list stays one list of days, as S0-69 chose. Not chosen: W1, a Repeating section on top.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const wRow = (o) => { const l = o.key === 'W1' ? listW1 : listW2; return cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', trips(false, { list: l(false) }))}${col('iPhone', trips(true, { list: l(true) }))}${says(o.says)}</div>`); };
const emptyRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: nothing coming up' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · no trips in the next 7 days', trips(false, { list: empty(false) }))}${says(`S0-59's empty state: the calendar tile, "No trips in the next 7 days.", Find a ride and Offer a ride. The "My ride requests" section of 05 is gone: a ride request is a card in Requests → Sent (S0-99).`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ trips tab</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 8 of 13 · Requests and trips · A: My trips</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Everything you drive or ride</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M12; S0-59, S0-69, S0-71, S0-99, S0-101): the Trips tab is one list, the chips All · Driving · Riding, then Upcoming by day and Past below, each trip its own white card with its state in a footer, opening the trip page; ride requests live in Requests → Sent, not here. Chosen (S0-106): W2, a repeat line on the trip's own card; no Repeating section.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Thu 15 Oct 2026 · S0-106</span></span>
</header>
${h2('1 · Weekly trips (W)', 'Driving and riding every Monday')}
${W_OPTS.filter((o) => o.chosen).map(wRow).join('\n')}
${h2('2 · Nothing coming up', 'For checking')}
${emptyRow}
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
export { tripCard, seriesCard, repeatLine };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
