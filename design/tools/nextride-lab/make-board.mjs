// Section 5, sub-section B: the next ride on Home's card (Step 0, Mon 12 Oct 2026; A by S0-84/S0-85).
//   node make-board.mjs -> design/canvas-src/S5-NextRide.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M11, S0-58, S0-63 … S0-65, S0-69): the next ride within 7 days shows on the card and opens Trip detail (M26);
// riding to a campus it is the TripCard: a title line with the day and the campus, "Pickup" over the range and "Arrives by" over the
// promise (S0-65), the driver row (→ M35); from T−60 the ride status line ("Ride hasn't started yet" until the driver's Start trip)
// and Open trip day (→ M36). Driving, it keeps the departure, the promise and the co-rider count. Open:
//   N where the next ride sits (on top of the card, under "Where to?", or its own card above);
//   K how much shows (the TripCard, or one row like the Trips list).
// CHOSEN (same day, S0-86): the student chose N1 "On top" and K1 "The trip card" (both recommended) and my proposal "Hide it":
// no seats chip on a booked passenger's ride. The board is redrawn as chosen; the options generator is kept outside the repo in
// the S0-86 backup as nextride-lab-options-v1.mjs (N2, N3 and K2 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, SHADOW_UP } from '../phone-kit/kit.mjs';
import * as L from '../list-lab/make-board.mjs';
import { mapImg, bell, statusOver, field, offerRow } from '../home-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S5-NextRide.src.html');
const H = Number(process.env.BOARD_H || 1378);   // the measured height (measure.sh S5-NextRide 1840)
const W = 1840;
const TILE_SHADOW = 'box-shadow: 0px 1px 2px 0px rgba(17,26,85,0.14), 0px 2px 6px 0px rgba(17,26,85,0.08)';

// ---------- the TripCard (arrivalfit-lab F3 and P3, S0-63 … S0-65) ----------
const st = (ios) => ({
  f: ios ? SFT : ROBOTO,
  time: ios ? `font-family: ${SFT}; font-size: 22px; line-height: 28px; font-weight: 700; letter-spacing: -0.3px; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: 22px; line-height: 28px; font-weight: 500; font-variant-numeric: tabular-nums`,
  name: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px`,
  sec: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; letter-spacing: -0.2px` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; letter-spacing: 0.25px`,
  promise: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; font-weight: 600; letter-spacing: -0.2px; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px; font-variant-numeric: tabular-nums`,
  cap: ios ? `font-family: ${SFT}; font-size: 12px; line-height: 16px` : `font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; letter-spacing: 0.4px`,
  button: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px`,
});
const verified = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="18" color="${TEAL}"></i-con></span>`;
const title = (ios, t) => `<span style="${st(ios).name}; color: ${INK}">${t}</span>`;
const twoEnds = (ios, l1, v1, l2, v2) => { const s = st(ios); return `<span style="display: flex; flex-direction: column"><span style="display: flex; justify-content: space-between; gap: 8px; ${s.cap}; color: ${MUTED}; white-space: nowrap"><span>${l1}</span><span>${l2}</span></span><span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px"><span style="${s.time}; color: ${NAVY}; white-space: nowrap">${v1}</span><span style="${s.promise}; color: ${NAVY}; white-space: nowrap">${v2}</span></span></span>`; };
const personRow = (ios) => { const s = st(ios); return `<span style="display: flex; align-items: center; gap: 12px; min-height: 48px; border-top: 1px solid #ECECF2; padding-top: 4px"><span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${s.f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">KH</span><span style="flex-grow: 1; ${s.name}; color: ${INK}">Karim <span style="white-space: nowrap">Haddad${verified}</span></span><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span>`; };
const ridersRow = (ios) => { const s = st(ios); return `<span style="display: flex; align-items: center; gap: 12px; min-height: 48px; border-top: 1px solid #ECECF2; padding-top: 4px"><span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; display: flex; align-items: center; justify-content: center"><i-con name="account-multiple-outline" size="22" color="${ON_TINT}"></i-con></span><span style="flex-grow: 1; ${s.sec}; color: ${INK}">2 passengers · 1 seat left</span><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span>`; };
// from T−60: the ride status line and Open trip day
const soon = (ios) => { const s = st(ios); return `<span style="display: flex; align-items: center; gap: 6px; ${s.sec}; color: ${MUTED}"><i-con name="clock-outline" size="18" color="${MUTED}"></i-con>Ride hasn't started yet</span><span role="button" style="height: 48px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; ${s.button}; display: flex; align-items: center; justify-content: center">Open trip day</span>`; };
const box = (inner, pad = '14px 14px 8px') => `<div role="button" style="box-sizing: border-box; padding: ${pad}; border-radius: 16px; border: 1px solid ${LINE}; display: flex; flex-direction: column; gap: 8px">${inner}</div>`;
// K1: the TripCard
const RIDE = {
  pass: (ios) => box(`${title(ios, 'Today · To CST Mar Roukoz')}${twoEnds(ios, 'Pickup', '07:39&thinsp;–&thinsp;07:43', 'Arrives by', '07:55')}${personRow(ios)}${soon(ios)}`),
  drive: (ios) => box(`${title(ios, 'Tue 13 Oct · Driving to CST Mar Roukoz')}${twoEnds(ios, 'Leaves', '07:25', 'Arrives by', '07:55')}${ridersRow(ios)}`),
};
// K2: one row, like the Trips list (S0-69): the role's tile, where and when, the person; Open trip day under it from T−60
const tile = (icon) => `<span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 12px; background: #FFFFFF; ${TILE_SHADOW}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="22" color="${NAVY}"></i-con></span>`;
const rowK2 = (ios, icon, t1, t2) => { const s = st(ios); return `<span style="display: flex; align-items: center; gap: 12px">${tile(icon)}<span style="flex-grow: 1; display: flex; flex-direction: column; gap: 2px"><span style="${s.name}; color: ${INK}">${t1}</span><span style="${s.sec}; color: ${MUTED}">${t2}</span></span><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span>`; };
const ROW = {
  pass: (ios) => box(`${rowK2(ios, 'seat-passenger', 'Today · To CST Mar Roukoz', 'Pickup 07:39&thinsp;–&thinsp;07:43 · Karim Haddad')}${soon(ios)}`, '12px 12px 8px'),
  drive: (ios) => box(rowK2(ios, 'car-outline', 'Tue 13 Oct · To CST Mar Roukoz', 'Leaves 07:25 · 2 passengers'), '12px'),
};

// ---------- Home with the next ride ----------
const line = `<div style="height: 1px; margin: 12px 0 6px; background: ${LINE}"></div>`;
// the map's credit line, drawn just above the topmost card (the picture's own line is hidden behind the card)
const credit = (ios) => `<span style="position: absolute; right: 8px; bottom: calc(100% + 8px); height: 20px; box-sizing: border-box; padding: 2px 6px; border-radius: 4px; background: rgba(255,255,255,0.82); font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; color: ${INK}; white-space: nowrap">OpenFreeMap © OpenMapTiles Data from OpenStreetMap</span>`;
const slab = (ios, inner, top = true) => ios
  ? `<div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 16px 16px ${25 + 62 + 14}px; border-radius: 34px 34px 0 0; background: #FFFFFF; ${SHADOW_UP}; display: flex; flex-direction: column">${top ? credit(ios) : ''}${inner}</div>`
  : `<div style="position: absolute; left: 0; right: 0; bottom: 104px; box-sizing: border-box; padding: 16px 16px 10px; border-radius: 28px 28px 0 0; background: #FFFFFF; ${SHADOW_UP}; display: flex; flex-direction: column">${top ? credit(ios) : ''}${inner}</div>`;
const gap = (h) => `<div style="height: ${h}px; flex-shrink: 0"></div>`;
const LAYOUT = {
  N1: (ios, ride) => slab(ios, `${ride}${gap(12)}${field(ios)}${line}${offerRow(ios)}`),
  N2: (ios, ride) => slab(ios, `${field(ios)}${gap(12)}${ride}${line}${offerRow(ios)}`),
  // N3: the ride as its own white card above the slab of A (S0-85), 12 from the edges
  N3: (ios, ride) => `<div style="position: absolute; left: 12px; right: 12px; bottom: ${ios ? 256 : 269}px; box-sizing: border-box; padding: 4px; border-radius: 20px; background: #FFFFFF; box-shadow: 0px 4px 18px rgba(17,26,85,0.16)">${credit(ios)}${ride.replace(`border: 1px solid ${LINE}`, 'border: 0')}</div>${slab(ios, `${field(ios)}${line}${offerRow(ios)}`, false)}`,
};
// the map offset per drawing, so the map's credit line clears the card (tuned on the render)
const OFF = { N1: [-150, -60], N2: [-150, -60], N3: [-150, -60], K2: [-80, 20] };
const home = (ios, n, k = 'K1') => {
  const ride = (k === 'K1' ? RIDE : ROW)[ios ? 'drive' : 'pass'](ios);
  const off = OFF[k === 'K2' ? 'K2' : n][ios ? 1 : 0];
  const inner = `${mapImg(ios, off)}${statusOver(ios)}${bell(ios)}${LAYOUT[n](ios, ride)}`;
  return ios ? L.iPhone(`${inner}${L.iTabBar('Home')}`) : L.androidPhone(`${inner}${L.aNav('Home')}`);
};

const N_OPTS = [
  { key: 'N1 · K1', name: 'Chosen · the trip card, on top of the card', chosen: true, n: 'N1',
    says: `Your choice (S0-86): the next ride first, as the trip card, then "Where to?" and Offer a ride. When a ride is coming, it is what the member opens the app for; taxi apps put a trip in progress above "Where to?" the same way. No seats chip on a ride the member has booked (the seat is theirs); it stays on the cards of Search results. The card grows by the ride's height and shrinks back when there is none (A's card, S0-85). Shown: Android, a passenger 27 minutes before pickup, with the status line and Open trip day (from T−60); iPhone, a driver's trip tomorrow. Not chosen: N2, under "Where to?"; N3, its own card above; K2, one row like the Trips list.` },
  { key: 'N2', name: 'Under "Where to?"', n: 'N2',
    says: `"Where to?" keeps its place at the top in every state, and the next ride sits between it and Offer a ride. The card's top never moves, but the ride, the most urgent thing, comes second, and Open trip day ends up low.` },
  { key: 'N3', name: 'Its own card above', n: 'N3',
    says: `The next ride as its own white card floating over the map, above A's card, which stays exactly as you chose it. The two jobs stay apart; but two stacked cards hide more map, and they differ from the other map screens' one slab.` },
];
const K_OPTS = [
  { key: 'K2', name: 'One row, like the Trips list', k: 'K2',
    says: `K1, the TripCard as 05 and S0-69 have it, is what section 1 shows: the day and campus, "Pickup" over the range and "Arrives by" over the time, then the driver row. K2 is the Trips list's row instead (S0-69): the role's tile, "Today · To CST Mar Roukoz", "Pickup 07:39 – 07:43 · Karim Haddad" and a chevron; Open trip day still comes under it from T−60. Shorter and lighter, but the times lose their big size, and the promise ("Arrives by 07:55") is left for Trip detail.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${label(l)}${inner}</div>`;
const nRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · riding, today at 07:39', home(false, o.n))}${col('iPhone · driving, tomorrow', home(true, o.n))}${says(o.says)}</div>`);
const kRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · riding, today at 07:39', home(false, 'N1', 'K2'))}${col('iPhone · driving, tomorrow', home(true, 'N1', 'K2'))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ Home next ride</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 5 of 13 · Home · B: the next ride</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Your next ride</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M11; S0-58, S0-63 … S0-65, S0-69): the next ride within 7 days shows on the card and opens Trip detail; riding to a campus it is the TripCard (the day and campus, "Pickup" over the range, "Arrives by" over the time, the driver); from an hour before, "Ride hasn't started yet" and Open trip day. Driving, it shows when you leave, the arrival time and your passengers. Chosen (S0-86): N1, on top of the card; K1, the trip card; and no seats chip on a booked passenger's ride, since the seat is already theirs.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Mon 12 Oct 2026 · S0-86</span></span>
</header>
${h2('1 · The next ride on the card (N, K)', 'Within 7 days; with none, the card is A\'s (S0-85)')}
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
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { writeFileSync(SRC, body); console.log('wrote', SRC); }
export { st, RIDE, box, slab, line, credit, gap };
