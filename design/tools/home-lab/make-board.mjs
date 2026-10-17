// Section 5, sub-section A: Home's "Where to?" card at rest (Step 0, Mon 12 Oct 2026; section 4 locked by S0-83; the student
// chose the order A the card at rest, B the next ride, C "Needs your attention" and More, D the states).
//   node make-board.mjs -> design/canvas-src/S5-Card.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M11; S0-31 map-first, S0-33 taxi look and carpool behaviour, S0-62 the bell): a full-screen map of the
// member's area with every active campus as a navy marker; no title; the bell at the top end in a white round button with its
// count; the "Where to?" card at the bottom: Where to? (→ M22), up to 3 recent campuses (one tap each, like tapping a marker),
// Offer a ride ("Before you drive" the first time, S0-81). The next ride is B, "Needs your attention" and More are C, the states D.
// Open:
//   W what the card holds and how it is laid out (rows, two tiles, or a field with chips);
//   F how the card sits on the map (attached above the tab bar, or floating with a margin).
// CHOSEN (same day, S0-84): the student chose W1 "Rows" and F1 "Attached" (both recommended); the board is redrawn as chosen and
// the options generator is kept outside the repo in the S0-84 backup as home-lab-A-options-v1.mjs (W2, W3 and F2 stay below, unused).
// The field and the circles take `elevation.level3` (#EBECF2; the options board drew #ECECF2, no token).
// CHANGED (same day, S0-85): the student: "dont show the recents until the user presses the 'where to'". The card at rest holds the
// field and Offer a ride only; the recent campuses stay on M22's campus step (Recent, then All campuses). S0-84's drawing is kept
// in the S0-85 backup.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TINT, ON_TINT, ROBOTO, SFT, GLASS, SHADOW_UP, T } from '../phone-kit/kit.mjs';
import * as L from '../list-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S5-Card.src.html');
const H = Number(process.env.BOARD_H || 1378);   // the measured height (measure.sh S5-Card 1840)
const W = 1840;
const OUTLINE = '#767680', RED = '#BA1A1A', FILL = '#EBECF2';   // FILL: elevation.level3
const RECENT = ['CST Mar Roukoz', 'CSM Medical Sciences', 'CFDSS Huvelin'];

// ---------- the map and the bell (S0-62) ----------
// the map picture is 360 × 800 at Android width; its attribution line sits at y 472–492, so `off` lifts it just above the card
const mapImg = (ios, off) => { const k = ios ? 393 / 360 : 1; return `<div aria-hidden="true" style="position: absolute; inset: 0; background: linear-gradient(#AFD0EE 0 50%, #F4F3F0 50% 100%)"></div><img src="asset:s2-home-beirut" alt="" style="position: absolute; left: 0; top: ${Math.round(off * k)}px; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k)}px; display: block">`; };
const badge = (n, ios) => `<span aria-hidden="true" style="position: absolute; top: ${ios ? 4 : 6}px; left: ${ios ? 25 : 28}px; min-width: 16px; height: 16px; box-sizing: border-box; padding: 0 4px; border-radius: 999px; background: ${RED}; color: #FFFFFF; font-family: ${ios ? SFT : ROBOTO}; font-size: 11px; line-height: 16px; font-weight: 600; text-align: center">${n}</span>`;
const bell = (ios) => ios
  ? `<span role="button" aria-label="Notifications, 3 unread" style="position: absolute; right: 16px; top: 58px; width: 44px; height: 44px; border-radius: 999px; ${GLASS}; display: flex; align-items: center; justify-content: center"><i-con name="bell-outline" size="24" color="${INK}"></i-con>${badge(3, true)}</span>`
  : `<span role="button" aria-label="Notifications, 3 unread" style="position: absolute; right: 16px; top: 32px; width: 48px; height: 48px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 2px 8px rgba(17,26,85,0.16); display: flex; align-items: center; justify-content: center"><i-con name="bell-outline" size="24" color="${NAVY}"></i-con>${badge(3, false)}</span>`;
const statusOver = (ios) => `<div style="position: absolute; left: 0; right: 0; top: 0; background: linear-gradient(rgba(255,255,255,0.6), rgba(255,255,255,0))">${ios ? L.iStatus : L.aStatus}</div>`;

// ---------- the card's pieces ----------
const name = (ios) => T(ios).name;
const field = (ios) => `<span role="button" style="height: 56px; flex-shrink: 0; box-sizing: border-box; padding: 0 20px; border-radius: 999px; background: ${FILL}; display: flex; align-items: center; gap: 12px"><i-con name="magnify" size="24" color="${INK}"></i-con><span style="${name(ios)}; color: ${INK}">Where to?</span></span>`;
const circle = (icon, bg = FILL, fg = INK) => `<span aria-hidden="true" style="width: 36px; height: 36px; flex-shrink: 0; border-radius: 999px; background: ${bg}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="20" color="${fg}"></i-con></span>`;
const recentRow = (ios, n) => `<span role="button" style="height: 52px; display: flex; align-items: center; gap: 14px">${circle('history')}<span style="${T(ios).body}; color: ${INK}">${n}</span></span>`;
const offerRow = (ios) => `<span role="button" style="height: 52px; display: flex; align-items: center; gap: 14px">${circle('car-outline', TINT, ON_TINT)}<span style="flex-grow: 1; ${name(ios)}; color: ${NAVY}">Offer a ride</span><i-con name="chevron-right" size="20" color="${MUTED}"></i-con></span>`;
const chipEl = (ios, n) => `<span role="button" style="height: 36px; flex-shrink: 0; box-sizing: border-box; padding: 0 14px 0 10px; border-radius: 999px; border: 1px solid ${OUTLINE}; display: flex; align-items: center; gap: 6px; font-family: ${ios ? SFT : ROBOTO}; font-size: ${ios ? 15 : 14}px; line-height: 20px; font-weight: ${ios ? 400 : 500}; color: ${INK}; white-space: nowrap"><i-con name="history" size="18" color="${MUTED}"></i-con>${n}</span>`;
const tile = (ios, icon, label) => `<span role="button" style="height: 96px; box-sizing: border-box; padding: 14px 16px; border-radius: 20px; background: ${TINT}; display: flex; flex-direction: column; justify-content: space-between"><i-con name="${icon}" size="28" color="${ON_TINT}"></i-con><span style="${name(ios)}; color: ${ON_TINT}">${label}</span></span>`;
const outlinedBtn = (ios, label, icon) => `<span role="button" style="height: 48px; flex-shrink: 0; box-sizing: border-box; border-radius: 999px; border: 1px solid ${OUTLINE}; display: flex; align-items: center; justify-content: center; gap: 8px; ${ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500`}; color: ${NAVY}"><i-con name="${icon}" size="18" color="${NAVY}"></i-con>${label}</span>`;

const CONTENT = {
  // W1: rows, as in taxi apps: the field, the recent campuses as rows, then Offer a ride
  W1: (ios) => `${field(ios)}<div style="height: 6px"></div>${RECENT.map((n) => recentRow(ios, n)).join('')}<div style="height: 1px; margin: 6px 0; background: ${LINE}"></div>${offerRow(ios)}`,
  // S0-85: the field and Offer a ride only
  W1b: (ios) => `${field(ios)}<div style="height: 1px; margin: 12px 0 6px; background: ${LINE}"></div>${offerRow(ios)}`,
  // W2: two tiles, Where to? and Offer a ride, the recent campuses as chips under them
  W2: (ios) => `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px">${tile(ios, 'magnify', 'Where to?')}${tile(ios, 'car-outline', 'Offer a ride')}</div><div style="height: 14px"></div><div style="display: flex; flex-wrap: wrap; gap: 8px">${RECENT.map((n) => chipEl(ios, n)).join('')}</div>`,
  // W3: the field, the recent campuses as one row of chips that scrolls sideways, Offer a ride as an outlined button
  W3: (ios) => `${field(ios)}<div style="height: 12px"></div><div style="display: flex; gap: 8px; overflow: hidden; margin-right: -16px">${RECENT.map((n) => chipEl(ios, n)).join('')}</div><div style="height: 14px"></div>${outlinedBtn(ios, 'Offer a ride', 'car-outline')}`,
};
// the map offset per content so the attribution line clears the card (Android units; scaled for the iPhone)
const OFF = { W1: { F1: -124, F2: -136 }, W1b: { F1: 43 }, W2: { F1: -72 }, W3: { F1: -48 } };

// F1: attached above the tab bar, one white slab with top corners (S0-66's map sheets); F2: floating with a margin
const card = (ios, inner, f) => {
  if (f === 'F1') return ios
    ? `<div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 16px 16px ${25 + 62 + 14}px; border-radius: 34px 34px 0 0; background: #FFFFFF; ${SHADOW_UP}; display: flex; flex-direction: column">${inner}</div>`
    : `<div style="position: absolute; left: 0; right: 0; bottom: 104px; box-sizing: border-box; padding: 16px 16px 10px; border-radius: 28px 28px 0 0; background: #FFFFFF; ${SHADOW_UP}; display: flex; flex-direction: column">${inner}</div>`;
  return ios
    ? `<div style="position: absolute; left: 12px; right: 12px; bottom: ${25 + 62 + 12}px; box-sizing: border-box; padding: 16px 16px 10px; border-radius: 28px; background: #FFFFFF; box-shadow: 0px 4px 18px rgba(17,26,85,0.16); display: flex; flex-direction: column">${inner}</div>`
    : `<div style="position: absolute; left: 12px; right: 12px; bottom: ${104 + 12}px; box-sizing: border-box; padding: 16px 16px 10px; border-radius: 28px; background: #FFFFFF; box-shadow: 0px 4px 18px rgba(17,26,85,0.16); display: flex; flex-direction: column">${inner}</div>`;
};
const home = (ios, w, f = 'F1') => {
  const inner = `${mapImg(ios, OFF[w][f])}${statusOver(ios)}${bell(ios)}${card(ios, CONTENT[w](ios), f)}`;
  return ios ? L.iPhone(`${inner}${L.iTabBar('Home')}`) : L.androidPhone(`${inner}${L.aNav('Home')}`);
};

const W_OPTS = [
  { key: 'W1 · F1', name: 'Chosen · the field and Offer a ride, attached above the tab bar', chosen: true, w: 'W1b',
    says: `Your choice (S0-84), with your change (S0-85): the card holds a big "Where to?" field and, under a thin line, Offer a ride as a row. The recent campuses no longer sit on the card: they come first on the next screen once the member taps "Where to?" (M22: Recent, then All campuses); tapping a campus on the map still skips straight to that campus. Finding a ride stays the main thing, offering is one row below. F1: one white slab rising from the tab bar, its top corners rounded, as on the other map screens (S0-66); on the iPhone it runs under the floating glass tab bar, and the map is framed so its credit line stays just above the card. Not chosen: W2, two tiles and chips; W3, a field, a row of chips and a button; F2, a floating card with a margin.` },
  { key: 'W2', name: 'Two tiles, then chips', w: 'W2',
    says: `"Where to?" and "Offer a ride" as two equal tiles, as in Careem's service tiles, and the recent campuses as chips under them. Finding and offering get the same weight, and the card is shorter. But the tile isn't shaped like a search, and long campus names make the chips wrap.` },
  { key: 'W3', name: 'A field, chips and a button', w: 'W3',
    says: `The field, the recent campuses as one row of chips that scrolls sideways, and Offer a ride as an outlined button. The most compact card, so more map shows. A third recent campus hides off the edge, and chips are smaller targets than rows.` },
];
const F_OPTS = [
  { key: 'F1', name: 'Attached above the tab bar', rec: true, f: 'F1',
    says: `One white slab rising from the tab bar, its top corners rounded, as on the other map screens (S0-66: the sheet and the bottom bar are one white slab). On the iPhone the slab runs under the floating glass tab bar. The map ends where the card starts.` },
  { key: 'F2', name: 'Floating, with a margin', f: 'F2',
    says: `A white card with all four corners rounded, 12 from the edges and above the tab bar, the map showing around it. It looks lighter, but it differs from the other map screens' sheets, and the margins cost width on a small phone.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${label(l)}${inner}</div>`;
const wRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', home(false, o.w))}${col('iPhone', home(true, o.w))}${says(o.says)}</div>`);
const fRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', home(false, 'W1', o.f))}${col('iPhone', home(true, 'W1', o.f))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ Home card</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 5 of 13 · Home · A: the card at rest</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Where to?</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M11; S0-31, S0-33, S0-62): a full-screen map of the member's area with every campus on it, no title, the bell at the top end; at the bottom, the card: "Where to?" and Offer a ride ("Before you drive" the first time, S0-81); tapping a campus on the map chooses it. Drawn here for a member with no ride coming up and nothing waiting; the next ride (B), "Needs your attention" and More (C) and the first day (D) come next. Chosen (S0-84): W1, rows as in taxi apps, and F1, attached above the tab bar; then (S0-85) the recent campuses move off the card to the "Where to?" screen.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Mon 12 Oct 2026 · S0-84, S0-85</span></span>
</header>
${h2('1 · The card at rest (W, F)', 'No ride coming up, nothing waiting: B, C and D add to it; the recent campuses are on M22 (S0-85)')}
${W_OPTS.filter((o) => o.chosen).map(wRow).join('\n')}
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
export { mapImg, bell, statusOver, field, offerRow, circle, FILL, OUTLINE, RED };
