// RESTORED Fri 16 Oct 2026: this file was overwritten by mistake while drawing section 9 D; it was rebuilt from the S0-65 backup plus the one
// sentence S0-65 added to the board, and its output is byte-identical to canvas-src/S3-CardArrival.src.html as it stood (checked with cmp).
// Comments added after S0-65 may be missing. Section 9 D lives in tools/arrive-lab.
// CHOSEN (S0-64, Sat 10 Oct 2026): A1 "Arrives by" above the time; the options generator is in
// AppData/Local/cousj-design/backups/2026-10-10-before-S0-64/tools/arrival-lab/make-board.options.mjs. The notes below are the
// options board's, kept for the record.
// The right end of the trip card's first line (S0-58 L1 "Two ends": the pickup range on the left, the driver's promise
// "by 07:55" on the right, latest_arrival_at). Raised by the student on Sat 10 Oct 2026: "instead of 'by 07:55', write
// 'est. arrival' super small, vertically, in a nice way". The number is the driver's PROMISE (late-arrival marks are measured
// against it, 05 §4.6, M40), not an estimate, so the options keep it and vary the small label; A4 draws the literal ask.
// The card is drawn as decided up to S0-63 (thin spaces around the dash, the seats chip at the end of the driver row).
//   node make-board.mjs -> design/canvas-src/S3-CardArrival.src.html (static; <i-con> is resolved by canvas-build)
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SRC = join(DESIGN, 'canvas-src', 'S3-CardArrival.src.html');
const H = Number(process.env.BOARD_H || 1044);   // the measured height (measure.sh S3-CardArrival 1440)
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

// the first line for each option
const firstLine = (ios, k) => {
  const s = styles(ios);
  const promise = (t = '07:55') => `<span style="${s.promise}; color: ${NAVY}; white-space: nowrap">${t}</span>`;
  if (k === 'A0') return `<span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px"><span style="display: flex; align-items: baseline; gap: 6px">${rangeEl(s)}${word(s, 'pickup')}</span>${promise('by 07:55')}</span>`;
  if (k === 'A1') return `<span style="display: flex; align-items: last baseline; justify-content: space-between; gap: 8px"><span style="display: flex; align-items: baseline; gap: 6px">${rangeEl(s)}${word(s, 'pickup')}</span>${stack(ios, 'Arrives by', promise())}</span>`;
  if (k === 'A2') return `<span style="display: flex; align-items: center; justify-content: space-between; gap: 8px"><span style="display: flex; align-items: baseline; gap: 6px">${rangeEl(s)}${word(s, 'pickup')}</span><span style="display: flex; align-items: center; gap: 6px"><span style="display: flex; flex-direction: column; align-items: flex-end; ${tiny(ios)}; color: ${MUTED}"><span>arrives</span><span>by</span></span>${promise()}</span></span>`;
  if (k === 'A3') return `<span style="display: flex; align-items: last baseline; justify-content: space-between; gap: 8px">${stack(ios, 'Pickup', rangeEl(s), false)}${stack(ios, 'Arrives by', promise())}</span>`;
  return `<span style="display: flex; align-items: last baseline; justify-content: space-between; gap: 8px"><span style="display: flex; align-items: baseline; gap: 6px">${rangeEl(s)}${word(s, 'pickup')}</span>${stack(ios, 'Est. arrival', promise('07:52'))}</span>`;
};
const tripCard = (ios, k) => `<div style="width: ${ios ? 361 : 328}px; border-radius: 16px; background: #FFFFFF; box-sizing: border-box; padding: 14px 14px 8px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08)">
${firstLine(ios, k)}
${driverRow(ios, 'P3', PEOPLE[0])}
</div>`;
const tripCard2 = (ios) => tripCard(ios, 'A1').replace('KH</span>', 'RS</span>').replace('Karim ', 'Rita ').replace('Haddad', 'Saad').replace('07:39', '07:50').replace('07:43', '07:54').replace('07:55</span>', '08:05</span>');
const closeIos = (k) => `<div style="position: relative; width: 666px; height: 84px; overflow: hidden"><div style="width: 333px; transform: scale(2); transform-origin: left top">${firstLine(true, k)}</div></div>`;
// the first line at 2x (Android), to judge the small label
const close = (k) => `<div style="position: relative; width: 600px; height: 84px; overflow: hidden"><div style="width: 300px; transform: scale(2); transform-origin: left top">${firstLine(false, k)}</div></div>`;

const OPTS = [
  { key: 'A0', name: 'Keep "by 07:55"', says: `Today (S0-58): the word "by" sits on the same line as the time, so the line reads "07:39 – 07:43 pickup … by 07:55". The shortest card.` },
  { key: 'A1', name: '"Arrives by" above the time', rec: true, says: `A small label above the time (12, the caption role both phones already have) says what the number is, as Careem writes "Arrive by 10:00 AM" and Apple Maps plans with "Arrive by". The number stays the driver's promise, which late-arrival marks are measured against. The line grows a little; the time keeps its size.` },
  { key: 'A2', name: 'A two-line label beside the time', says: `"arrives" and "by" stacked in two tiny lines (11, the smallest size the phones allow for text) just before the time, about as tall as the time itself. The most compact, but two lines of 11 are the hardest to read, and the line needs a new text role (11 on a 13 line).` },
  { key: 'A3', name: 'Both ends labelled', says: `"Pickup" above the range and "Arrives by" above the time, like a boarding pass, so the two ends read as a pair. The word "pickup" moves from after the range to above it. The tallest first line.` },
  { key: 'A4', name: '"Est. arrival" (as you wrote it)', says: `The label you wrote, over an estimated arrival at the campus (here 07:52, from the route, live once the trip starts). The number changes meaning: the driver's promise (07:55) leaves the card. The promise is what a passenger picks a ride by (S0-58 put it on the card on purpose) and what a late arrival is measured against; the estimate already appears when it matters, in the status line "Running late · at CST about 08:01". "Est." is also an abbreviation the rest of the app does not use.` },
];

const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}</div>`;
const card = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 470) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const well = (inner) => `<div style="padding: 16px; border-radius: 20px; background: ${BG}; display: flex; flex-direction: column; gap: 10px">${inner}</div>`;

const row = (o) => card(`${keyHead(o)}
<div style="display: flex; gap: 24px; align-items: flex-start">
<div style="display: flex; flex-direction: column; gap: 8px">${label('Android · Roboto')}${well(tripCard(false, o.key))}</div>
<div style="display: flex; flex-direction: column; gap: 8px">${label('iPhone · SF Pro')}${well(tripCard(true, o.key))}</div>
${says(o.says)}
</div>
<div style="display: flex; flex-direction: column; gap: 8px">${label('The first line at 2×, Android')}${close(o.key)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ card arrival</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 3 of 13 · Shell and components · the trip card, the arrival end</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">A small label for the arrival time</h1>
<p style="margin: 0; max-width: 1000px; font-size: 17px; line-height: 26px; color: ${MUTED}">Chosen: A1, a small "Arrives by" label above the time. The time is still the driver's promise, the latest time they commit to reach the campus (S0-58), which a late arrival is measured against; only its label changes. The rest of the card stays as decided up to S0-63.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Sat 10 Oct 2026 · S0-64</span></span>
</header>
${h2('The trip card as chosen (A1)', 'Two cards as in a list; Android 328 and iPhone 361 wide')}
${card(`<div style="display: flex; gap: 24px; align-items: flex-start">
<div style="display: flex; flex-direction: column; gap: 8px">${label('Android · Roboto')}${well(tripCard(false, 'A1') + tripCard2(false))}</div>
<div style="display: flex; flex-direction: column; gap: 8px">${label('iPhone · SF Pro')}${well(tripCard(true, 'A1') + tripCard2(true))}</div>
<div style="display: flex; flex-direction: column; gap: 16px; max-width: 470px">
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="font-weight: 600">"Arrives by" above the time:</b> a small label in the caption role (12 on both phones: iOS Caption 1, Android bodySmall), in the secondary grey, right-aligned above the time; the time keeps its size and navy. The time's baseline stays on the range's baseline, so the label sits above the line. Read aloud as one phrase, "arrives by 07:55".</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}">The number is unchanged: the driver's promise (S0-58), as Careem writes "Arrive by 10:00 AM" and Apple Maps plans with "Arrive by". It replaces "by 07:55" on the trip card's first line only; the map sheet's peek line is drawn with sub-section B.</p>
</div>
</div>
<div style="display: flex; flex-direction: column; gap: 16px">
<div style="display: flex; flex-direction: column; gap: 8px">${label('The first line at 2×, Android')}${close('A1')}</div>
<div style="display: flex; flex-direction: column; gap: 8px">${label('The first line at 2×, iPhone')}${closeIos('A1')}</div>
</div>`)}
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}">Not chosen: A0 keep "by 07:55" (today), A2 a two-line label beside the time, A3 both ends labelled, A4 "Est. arrival" over an estimate (the promise would have left the card). Every label is real text in the phone's font and grows with the phone's text size. Amended Sat 10 Oct 2026 (S0-65): both ends are now labelled, "Pickup" over the range and "Arrives by" over the time, in a label row over the times (S3-ArrivalFit).</p>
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
