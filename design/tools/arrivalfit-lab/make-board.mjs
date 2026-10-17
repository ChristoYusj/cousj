// CHOSEN (S0-65, Sat 10 Oct 2026): F3 "Both ends labelled"; the options generator is in
// AppData/Local/cousj-design/backups/2026-10-10-before-S0-65/tools/arrivalfit-lab/make-board.options.mjs. The notes below are the
// options board's, kept for the record.
// The fit of the "Arrives by" label (S0-64) on the trip card's first line. Raised by the student on Sat 10 Oct 2026: with
// the label above the time, the first line grows and leaves an empty strip above the pickup range ("extra space at the top,
// not visually pleasing"). Five placements of the same label, at true width on both phones.
//   node make-board.mjs -> design/canvas-src/S3-ArrivalFit.src.html (static; <i-con> is resolved by canvas-build)
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SRC = join(DESIGN, 'canvas-src', 'S3-ArrivalFit.src.html');
const H = Number(process.env.BOARD_H || 1104);   // the measured height (measure.sh S3-ArrivalFit 1440)
const W = 1440;

const NAVY = '#232C69', INK = '#1B1B21', MUTED = '#46464F', LINE = '#DCDCE6', BG = '#F6F7FB', TEAL = '#007A74', TINT = '#DFE0FF', ON_TINT = '#111A55';
const ROBOTO = "Roboto, 'Noto Sans', Arial, sans-serif";
const SFT = "'SF Pro Text', -apple-system, system-ui, sans-serif";

// the dash variants (U+2013 en dash; U+2009 thin space)
const DASH = { D1: '–', D2: '&thinsp;–&thinsp;', D3: '&nbsp;–&nbsp;' };
const range = (d) => `07:39${DASH[d]}07:43`;
// fictitious drivers, three name lengths
const PEOPLE = [['KH', 'Karim Haddad'], ['RS', 'Rita Saad'], ['GA', 'Georges Abi Nader']];

const styles = (ios) => ({
  f: ios ? SFT : ROBOTO,
  time: ios ? `font-family: ${SFT}; font-size: 22px; line-height: 28px; font-weight: 700; letter-spacing: -0.3px; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: 22px; line-height: 28px; font-weight: 500; font-variant-numeric: tabular-nums`,
  name: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px`,
  sec: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; letter-spacing: -0.2px` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; letter-spacing: 0.25px`,
  promise: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; font-weight: 600; letter-spacing: -0.2px; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px; font-variant-numeric: tabular-nums`,
});
const seats = (ios) => `<span style="display: flex; align-items: center; gap: 4px; flex-shrink: 0; min-height: 24px; box-sizing: border-box; padding: 3px 10px 3px 8px; border-radius: 999px; background: #E8FAF7; color: ${TEAL}; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: ${ios ? 600 : 500}; letter-spacing: ${ios ? 0 : 0.5}px"><i-con name="seat-passenger" size="18" color="${TEAL}"></i-con><span>2 left</span></span>`;
const nameBlock = (s, who) => { const w = who.split(' '); const last = w.pop(); return `<span style="min-width: 0">${w.length ? w.join(' ') + ' ' : ''}<span style="white-space: nowrap">${last}<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="18" color="${TEAL}"></i-con></span></span></span>`; };

// the driver row for each placement: P1 next to the name (today), P2 centred in the space left before the chevron, P3 at the end
const driverRow = (ios, place, [ini, who]) => {
  const s = styles(ios);
  let mid;
  if (place === 'P1') mid = `<span style="flex-grow: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; column-gap: 8px; row-gap: 4px; ${s.name}; color: ${INK}">${nameBlock(s, who)}${seats(ios)}</span>`;
  else if (place === 'P2') mid = `<span style="flex-grow: 1; min-width: 0; display: flex; align-items: center; column-gap: 8px; ${s.name}; color: ${INK}">${nameBlock(s, who)}<span style="flex-grow: 1; display: flex; justify-content: center">${seats(ios)}</span></span>`;
  else mid = `<span style="flex-grow: 1; min-width: 0; display: flex; align-items: center; column-gap: 8px; ${s.name}; color: ${INK}"><span style="flex-grow: 1; min-width: 0">${nameBlock(s, who)}</span>${seats(ios)}</span>`;
  return `<span style="display: flex; align-items: center; gap: 12px; min-height: 48px; border-top: 1px solid #ECECF2; padding-top: 4px">
<span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${s.f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">${ini}</span>
${mid}
<i-con name="chevron-right" size="24" color="${MUTED}"></i-con>
</span>`;
};
// the small label: the existing caption role (iOS Caption 1 12/16; Android bodySmall 12/16, 0.4 tracking); A2's two-line
// label uses 11 (iOS Caption 2; Android labelSmall) on a 13 line, the smallest text size the phones' guides allow
const cap = (ios) => ios ? `font-family: ${SFT}; font-size: 12px; line-height: 16px; letter-spacing: 0px` : `font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; letter-spacing: 0.4px`;
const tiny = (ios) => ios ? `font-family: ${SFT}; font-size: 11px; line-height: 13px; letter-spacing: 0.06px` : `font-family: ${ROBOTO}; font-size: 11px; line-height: 13px; font-weight: 500; letter-spacing: 0.5px`;
const rangeEl = (s) => `<span style="${s.time}; color: ${NAVY}; white-space: nowrap">${range('D2')}</span>`;
const word = (s, t) => `<span style="${s.sec}; color: ${MUTED}">${t}</span>`;
const stack = (ios, label, value, end = true) => `<span style="display: flex; flex-direction: column; align-items: ${end ? 'flex-end' : 'flex-start'}"><span style="${cap(ios)}; color: ${MUTED}; white-space: nowrap">${label}</span>${value}</span>`;

const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}</div>`;
const card = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 470) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const well = (inner) => `<div style="padding: 16px; border-radius: 20px; background: ${BG}; display: flex; flex-direction: column; gap: 10px">${inner}</div>`;

// the first line for each option (the promise time keeps its role; the range keeps tripTime)
const firstLine = (ios, k) => {
  const s = styles(ios);
  const time = `<span style="${s.promise}; color: ${NAVY}; white-space: nowrap">07:55</span>`;
  const left = `<span style="display: flex; align-items: baseline; gap: 6px">${rangeEl(s)}${word(s, 'pickup')}</span>`;
  if (k === 'F0') return `<span style="display: flex; align-items: last baseline; justify-content: space-between; gap: 8px">${left}${stack(ios, 'Arrives by', time)}</span>`;
  // F1: the label tucked into the line's own height: the line keeps the range's 28; the label sits just above the time
  if (k === 'F1') return `<span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px">${left}<span style="position: relative; display: inline-block">${time}<span style="position: absolute; right: 0; bottom: 100%; margin-bottom: -3px; ${cap(ios)}; line-height: 14px; color: ${MUTED}; white-space: nowrap">Arrives by</span></span></span>`;
  // F2: the range centred against the two-line end
  if (k === 'F2') return `<span style="display: flex; align-items: center; justify-content: space-between; gap: 8px">${left}${stack(ios, 'Arrives by', time)}</span>`;
  // F3: both ends labelled
  // two rows: the labels share a line, the range and the time share a baseline
  if (k === 'F3') return `<span style="display: flex; flex-direction: column"><span style="display: flex; justify-content: space-between; gap: 8px; ${cap(ios)}; color: ${MUTED}; white-space: nowrap"><span>Pickup</span><span>Arrives by</span></span><span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px">${rangeEl(s)}${time}</span></span>`;
  // F4: one line, the small label before the time
  return `<span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px">${left}<span style="display: flex; align-items: baseline; gap: 4px; white-space: nowrap"><span style="${cap(ios)}; color: ${MUTED}">Arrives by</span>${time}</span></span>`;
};
const tripCard = (ios, k) => `<div style="width: ${ios ? 361 : 328}px; border-radius: 16px; background: #FFFFFF; box-sizing: border-box; padding: 14px 14px 8px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08)">
${firstLine(ios, k)}
${driverRow(ios, 'P3', PEOPLE[0])}
</div>`;
const second = (ios) => tripCard(ios, 'F3').replace('KH</span>', 'RS</span>').replace('Karim ', 'Rita ').replace('Haddad', 'Saad').replace('07:39', '07:50').replace('07:43', '07:54').replace('07:55</span>', '08:05</span>');
// the whole Android card at 2x, so the space under the card's top edge can be judged
const big = (k) => `<div style="zoom: 2">${tripCard(false, k)}</div>`;

const OPTS = [
  { key: 'F0', name: 'Today (S0-64 as drawn)', says: `The label stands above the line, so the whole first line grows by 9 (28 to 37) and the range sits 9 lower, with an empty strip above it on the left: the space you saw.` },
  { key: 'F1', name: 'Tucked into the line', says: `The label sits just above the time inside the line's own 28, so the card is as tall as before S0-64 and the range is back at its old place; the time stays on the range's baseline. The label rises about 8 above the top of the digits, a little closer to the card's top edge on the right.` },
  { key: 'F2', name: 'Centred', says: `The range is centred against the two-line end: the line is 36, the strip above the digits shrinks from 9 to 4, and the time sits about 5 below the range's baseline.` },
  { key: 'F3', name: 'Both ends labelled', rec: true, says: `"Pickup" above the range and "Arrives by" above the time: both ends start at the same height, so there is no empty strip; the line grows by the label on both sides (37), evenly. The word "pickup" moves from after the range to above it. This is option A3 from the last board.` },
  { key: 'F4', name: 'One line', says: `The small label on the line itself: "Arrives by 07:55", on the range's baseline. Nothing stacks, so the card is as tall as before S0-64; the line is fuller (it fits at the default text size on both phones and wraps sooner at larger sizes).` },
];

const row = (o) => card(`${keyHead(o)}
<div style="display: flex; gap: 24px; align-items: flex-start">
<div style="display: flex; flex-direction: column; gap: 8px">${label('Android · Roboto')}${well(tripCard(false, o.key))}${label('iPhone · SF Pro')}${well(tripCard(true, o.key))}</div>
<div style="display: flex; flex-direction: column; gap: 8px">${label('The Android card at 2×')}${big(o.key)}</div>
${says(o.says, 340)}
</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ arrival fit</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 3 of 13 · Shell and components · the trip card, the arrival label's fit</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Fitting "Arrives by" without the gap</h1>
<p style="margin: 0; max-width: 1000px; font-size: 17px; line-height: 26px; color: ${MUTED}">Chosen: F3, both ends labelled. "Pickup" sits above the range and "Arrives by" above the time, so both ends start at the same height and the empty strip above the range (S0-64 as first drawn) is gone. The time is still the driver's promise; the rest of the card stays as decided.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Sat 10 Oct 2026 · S0-65</span></span>
</header>
${h2('The trip card as chosen (F3)', 'Two cards as in a list; Android 328 and iPhone 361 wide')}
${card(`<div style="display: flex; gap: 24px; align-items: flex-start">
<div style="display: flex; flex-direction: column; gap: 8px">${label('Android · Roboto')}${well(tripCard(false, 'F3') + second(false))}</div>
<div style="display: flex; flex-direction: column; gap: 8px">${label('iPhone · SF Pro')}${well(tripCard(true, 'F3') + second(true))}</div>
<div style="display: flex; flex-direction: column; gap: 16px; max-width: 470px">
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="font-weight: 600">Both ends labelled:</b> "Pickup" above the range (start-aligned) and "Arrives by" above the time (end-aligned), both in the caption role (12 on both phones, #46464F). The card's first line is two rows: the labels share one line, and the range and the time share a baseline under it, so the space under the card's top edge is the same on both sides. The range and the time keep their roles; the word "pickup" no longer follows the range on the card.</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}">The first line is 44 tall (the 16 label line over the 28 range line), the same on both sides. The time is still the driver's promise (S0-58, S0-64). Only the trip card's first line changes; the map sheet's peek line is drawn with sub-section B.</p>
</div>
</div>
<div style="display: flex; flex-direction: column; gap: 8px">${label('The Android card at 2×')}${big('F3')}</div>`)}
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}">Not chosen: F0 the label above the time only (S0-64 as first drawn, the strip you flagged), F1 tucked into the line, F2 centred, F4 one line. Every label is real text in the phone's font and grows with the phone's text size.</p>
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
