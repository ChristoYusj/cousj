// CHOSEN (S0-63, Fri 9 Oct 2026): D2 "Thin spaces" and P3 "At the end"; the options generator is in
// AppData/Local/cousj-design/backups/2026-10-09-before-S0-63/tools/carddetail-lab/make-board.options.mjs (research: workflow
// wf_f93cc464-aee). The notes below are the options board's, kept for the record.
// Amended Sat 10 Oct 2026 (S0-64, board S3-CardArrival): the promise "by 07:55" is now the time under a small "Arrives by"
// label. This decision board is not redrawn; one dated note at the end of its footer says so.
// Amended Sat 10 Oct 2026 (S0-65, board S3-ArrivalFit): both ends are now labelled ("Pickup" over the range, "Arrives by" over
// the time, in a label row over the times). Not redrawn; a second dated note after the S0-64 one says so.
// Two details of the passenger's trip card (S0-58, 07 §5.5 TripCard), raised by the student on Fri 9 Oct 2026 while reviewing
// the S3-Shell board: (D) the dash between the two pickup times looks too tight ("07:39–07:43", 07 §8 "Time range": an en dash,
// no spaces); (P) the seats chip "2 left" sits right after the name with a wide gap before the chevron ("centre it between left
// and right"). Options drawn at true phone width on both phones:
//   node make-board.mjs -> design/canvas-src/S3-CardDetails.src.html (static; <i-con> is resolved by canvas-build)
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SRC = join(DESIGN, 'canvas-src', 'S3-CardDetails.src.html');
const H = Number(process.env.BOARD_H || 1098);   // the measured height (measure.sh S3-CardDetails 1440; 1079 until the S0-65 note)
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
const tripCard = (ios, dash = 'D1', place = 'P1', person = PEOPLE[0]) => {
  const s = styles(ios);
  return `<div style="width: ${ios ? 361 : 328}px; border-radius: 16px; background: #FFFFFF; box-sizing: border-box; padding: 14px 14px 8px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08)">
<span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px"><span style="display: flex; align-items: baseline; gap: 6px"><span style="${s.time}; color: ${NAVY}; white-space: nowrap">${range(dash)}</span><span style="${s.sec}; color: ${MUTED}">pickup</span></span><span style="${s.promise}; color: ${NAVY}; white-space: nowrap">by 07:55</span></span>
${driverRow(ios, place, person)}
</div>`;
};
// a close-up of the time at 3x, so the space around the dash can be judged
const zoom = (ios, d) => { const s = styles(ios); return `<span style="display: inline-block; transform: scale(3); transform-origin: left top; ${s.time}; color: ${NAVY}; white-space: nowrap">${range(d)}</span>`; };

const DASH_OPTS = [
  { key: 'D1', name: 'En dash, no spaces', says: `Today's spec (07 §8, S0-58). What the writing guides ask for ranges (Material 3: "an en dash without spaces"; Apple's and Chicago's style guides too) and how the phones write a range in British English. The tightest: at 22 the dash almost touches the 9 and the 0.` },
  { key: 'D2', name: 'En dash with thin spaces', rec: true, says: `A thin space on each side of the dash: what the phones' own time formatters write for US and Lebanese English and for French (Unicode CLDR, the data Android 14+ and iOS use). Each phone's font sizes it: 4.5 dp a side in Roboto, 2.5 pt in SF Pro, so the iPhone stays close to today. React Native cannot ask the phone for this (Hermes has no formatRange), so the app writes the thin spaces itself.` },
  { key: 'D3', name: 'En dash with word spaces', says: `A normal (no-break) space on each side: about 5.5 a side on both phones, 11 wider than today. How ranges appear where ride and map apps show one (Uber Eats, Google Maps in French, BlaBlaCar's filters). The most air: the two times read as two.` },
];
const PLACE_OPTS = [
  { key: 'P1', name: 'Next to the name', says: `Today (S0-58 as reviewed): the eye reads "Karim Haddad, 2 left" together, as Uber puts a car's capacity right after its name. The chip's place changes with each name, and a long name pushes it to a second line.` },
  { key: 'P2', name: 'Centred in the space left', says: `What you asked: the chip sits halfway between the end of the name and the arrow, so the gap on its left equals the gap on its right. The chip moves with each name, so down a list the chips do not line up; none of the apps checked does this.` },
  { key: 'P3', name: 'At the end, before the arrow', rec: true, says: `The chip takes a fixed place at the end of the row, 12 dp before the arrow, as Material 3 places a count or price at the end of a list row ("don't vary the position of elements within a list"). The same place on every card, so a list reads as a column; a long name wraps to two lines instead of moving the chip.` },
];

const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}</div>`;
const card = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 420) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const well = (inner) => `<div style="padding: 16px; border-radius: 20px; background: ${BG}; display: flex; flex-direction: column; gap: 10px">${inner}</div>`;

const dashRow = (o) => card(`${keyHead(o)}
<div style="display: flex; gap: 24px; align-items: flex-start">
<div style="display: flex; flex-direction: column; gap: 8px">${label('Android · Roboto')}${well(tripCard(false, o.key))}</div>
<div style="display: flex; flex-direction: column; gap: 8px">${label('iPhone · SF Pro')}${well(tripCard(true, o.key))}</div>
<div style="display: flex; flex-direction: column; gap: 12px">${label('The time at 3×, Android then iPhone')}<div style="position: relative; width: 470px; height: 84px; overflow: hidden">${zoom(false, o.key)}</div><div style="position: relative; width: 470px; height: 84px; overflow: hidden">${zoom(true, o.key)}</div></div>
</div>
${says(o.says, 1200)}`);
const placeRow = (o) => card(`${keyHead(o)}
<div style="display: flex; gap: 24px; align-items: flex-start">
<div style="display: flex; flex-direction: column; gap: 8px">${label('Android · three name lengths')}${well(PEOPLE.map((p) => tripCard(false, 'D1', o.key, p)).join(''))}</div>
<div style="display: flex; flex-direction: column; gap: 8px">${label('iPhone')}${well(PEOPLE.map((p) => tripCard(true, 'D1', o.key, p)).join(''))}</div>
${says(o.says, 520)}
</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ card details</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 3 of 13 · Shell and components · the trip card, two details</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">The dash and the seats chip</h1>
<p style="margin: 0; max-width: 1000px; font-size: 17px; line-height: 26px; color: ${MUTED}">Chosen: a thin space on each side of the dash (D2) and the seats chip at the end of the driver row (P3). Two details of the passenger's trip card (S0-58), raised on the S3-Shell board; everything else on the card stays as decided. Drawn at true size on both phones.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 9 Oct 2026 · S0-63</span></span>
</header>
${h2('The trip card as chosen (D2, P3)', 'Three drivers with names of different lengths; Android 328 and iPhone 361 wide, as in the Trips list')}
${card(`<div style="display: flex; gap: 24px; align-items: flex-start">
<div style="display: flex; flex-direction: column; gap: 8px">${label('Android · Roboto')}${well(PEOPLE.map((p) => tripCard(false, 'D2', 'P3', p)).join(''))}</div>
<div style="display: flex; flex-direction: column; gap: 8px">${label('iPhone · SF Pro')}${well(PEOPLE.map((p) => tripCard(true, 'D2', 'P3', p)).join(''))}</div>
<div style="display: flex; flex-direction: column; gap: 16px; max-width: 470px">
${label('The time at 3×, Android then iPhone')}<div style="position: relative; width: 470px; height: 84px; overflow: hidden">${zoom(false, 'D2')}</div><div style="position: relative; width: 470px; height: 84px; overflow: hidden">${zoom(true, 'D2')}</div>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="font-weight: 600">The dash (D2):</b> an en dash with a thin space on each side, <span style="white-space: nowrap">"07:39&thinsp;–&thinsp;07:43"</span>, as the phones' own formatters write a time range in US and Lebanese English and in French (Unicode CLDR). Each font sizes the space: 4.5 dp a side in Roboto, 2.5 pt in SF Pro. The app writes it itself (React Native's Hermes has no formatRange), keeps the range on one line wherever it fits (how, and what happens at the largest text sizes, is settled with the components, D4), and uses it for every time range it shows (07 §8). This amends S0-58's "no spaces".</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="font-weight: 600">The seats chip (P3):</b> a fixed place at the end of the driver row, 12 dp before the arrow, under "by 07:55", the same on every card. The name takes the rest of the row and wraps to two lines when it must (then an ellipsis, with the full name read aloud, 07 §3.3). This amends S0-58's chip "right after the name".</p>
</div>
</div>`)}
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}">Not chosen: D1 no spaces (today's spec, the writing guides' form), D3 word spaces (about 5.5 a side); P1 next to the name (today), P2 centred in the space left. Inside the chip the seat icon and "2 left" were already centred; the chip keeps its look (teal wash, 24 dp high). Research, with each claim checked: workflow wf_f93cc464-aee (CLDR data, Material 3, Apple, Chicago, Microsoft, GOV.UK; Uber, Lyft, Bolt, Careem, BlaBlaCar, Google Maps). Amended Sat 10 Oct 2026 (S0-64): the promise "by 07:55" is now labelled "Arrives by" above the time (S3-CardArrival). Amended Sat 10 Oct 2026 (S0-65): both ends are now labelled, "Pickup" over the range and "Arrives by" over the time, in a label row over the times (S3-ArrivalFit).</p>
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
