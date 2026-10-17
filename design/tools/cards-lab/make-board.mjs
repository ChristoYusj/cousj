// Cards, round 3 (Step 0, section 2, sub-section "cards", Thu 8 Oct 2026; S0-49 (4), S0-58):
//   node make-board.mjs -> design/canvas-src/S2-Cards.src.html (static; <i-con> is inlined by canvas-build)
// Round 1 (layouts A/B/C): cousj-design/backups/2026-10-08-before-S0-57/cards-lab-v1-make-board.mjs. Round 2 offered three
// first lines (L1 two ends, L2 two stops, L3 route line) and the "Expired" glyph.
// Chosen (the student, Thu 8 Oct 2026): L1 "Two ends" (the estimated pickup as a 4-minute range, estimate ± 2 min, then the
// driver's promise "by 07:55"; no start time, no arrow); "Expired" = the stopped timer (timer-off-outline / Lucide
// timer-off); the status line "Ride hasn't started yet" until Start trip, then live (live location in the core); no
// late-start penalty, only the arrival rule; the car and the weekly days on the person card (tap the driver row); no
// "≈" and no "+4 min" on the passenger's card; the seats chip as reviewed (teal wash "2 left", right after the name).
// The student asked "the live on the way thing maybe do it red": three colours were drawn; chosen V1, a small red live dot
// with dark words (the one decorative red, S0-58). The board now shows the chosen card only.
// Amended Fri 9 Oct 2026 (S0-63, board S3-CardDetails): the time range takes a thin space on each side of the dash and the
// seats chip sits at the end of the driver row. This decision board keeps the S0-58 card as chosen (not redrawn); one dated
// note under "Two ends (chosen)" says so.
// Amended Sat 10 Oct 2026 (S0-64, board S3-CardArrival): the promise "by 07:55" becomes the time under a small "Arrives by"
// label (the caption role), right-aligned above it. Not redrawn here either; a second dated note beside the S0-63 one says so.
// Amended Sat 10 Oct 2026 (S0-65, board S3-ArrivalFit): both ends are labelled, "Pickup" over the range and "Arrives by" over
// the time, in a label row over the times. Not redrawn here either; a third dated note beside the S0-64 one says so.
// Drawn on Android in the MD3 roles of tokens v1.7.1; the iPhone is the same in SF Pro.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S2-Cards.src.html');
const H = Number(process.env.BOARD_H || 1557);   // the measured height (measure.sh S2-Cards 1440; 1373 until the S0-63 note, 1442 until the S0-64 note, 1488 until the S0-65 note)

const NAVY = '#232C69', INK = '#1B1B21', MUTED = '#46464F', LINE = '#DCDCE6', BG = '#F6F7FB', TEAL = '#007A74', WASH = '#E8FAF7';
const AMBER = '#7A5300', RED = '#BA1A1A', RED_HALO = '#FFDAD6';   // sys.light.error / errorContainer
const ROBOTO = "Roboto, 'Noto Sans', Arial, sans-serif";

// the demo drivers as the locked S1-People board and M23 draw them; range = the pickup estimate ± 2 min
const TRIPS = [
  { initials: 'KH', bg: '#DFE0FF', fg: '#111A55', name: 'Karim Haddad', verified: true, from: '07:39', to: '07:43', by: '07:55', seats: 2, of: 3, car: 'Grey Kia Picanto', repeat: 'Mon · Wed · Fri' },
  { initials: 'RK', bg: '#FFE0D2', fg: '#5C1B00', name: 'Rami Khalil', verified: false, from: '07:50', to: '07:54', by: '08:05', seats: 1, of: 3, car: 'White Hyundai i10', repeat: 'Mon–Fri' },
];

const T = {
  time: `font-size: 22px; line-height: 28px; font-weight: 500; color: ${NAVY}; font-variant-numeric: tabular-nums; white-space: nowrap`,
  name: `font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px; color: ${INK}`,
  secondary: `font-size: 14px; line-height: 20px; letter-spacing: 0.25px; color: ${MUTED}`,
  promise: `font-size: 14px; line-height: 20px; font-weight: 500; color: ${NAVY}; white-space: nowrap; font-variant-numeric: tabular-nums`,
  chip: 'font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: 0.5px',
};
const avatar = (t) => `<span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${t.bg}; color: ${t.fg}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">${t.initials}</span>`;
const nameWithCheck = (t) => { const i = t.name.lastIndexOf(' '); return `${t.name.slice(0, i + 1)}<span style="white-space: nowrap; display: inline-flex; align-items: center; gap: 4px">${t.name.slice(i + 1)}${t.verified ? `<i-con name="check-decagram" size="18" color="${TEAL}" label="Verified"></i-con>` : ''}</span>`; };
const chip = (t) => `<span style="display: flex; align-items: center; gap: 4px; min-height: 24px; box-sizing: border-box; padding: 3px 10px 3px 8px; border-radius: 999px; background: ${WASH}; color: ${TEAL}; ${T.chip}; white-space: nowrap; flex-shrink: 0"><i-con name="seat-passenger" size="18" color="${TEAL}"></i-con>${t.seats} left</span>`;
// the driver row is its own tap target: it opens the person card (the car, the weekly days); a chevron says so
const personRow = (t) => `<span style="display: flex; align-items: center; gap: 12px; min-height: 48px">${avatar(t)}<span style="flex-grow: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; column-gap: 8px; row-gap: 4px; ${T.name}"><span>${nameWithCheck(t)}</span>${chip(t)}</span><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span>`;
const card = (inner) => `<div style="box-sizing: border-box; padding: 14px 14px 8px; border-radius: 16px; background: #FFFFFF; display: flex; flex-direction: column; gap: 8px; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08)">${inner}</div>`;
const divider = `<span style="height: 1px; background: ${LINE}"></span>`;
// L1, chosen: the range on the left, the promise on the right; the words "pickup" and "by" carry the direction
const L1 = (t) => `<span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px"><span style="display: flex; align-items: baseline; gap: 6px"><span style="${T.time}">${t.from}–${t.to}</span><span style="${T.secondary}">pickup</span></span><span style="${T.promise}">by ${t.by}</span></span>`;
const status = (icon, color, text) => `<span style="display: flex; align-items: center; gap: 6px; ${T.secondary}; color: ${color}"><span style="display: flex">${icon}</span><span>${text}</span></span>`;
const dot = (c, halo) => `<span style="width: 10px; height: 10px; border-radius: 999px; background: ${c}; box-shadow: 0 0 0 3px ${halo}"></span>`;
const k = TRIPS[0];

function phone() {
  return `<div style="position: relative; width: 360px; border-radius: 28px; overflow: hidden; background: ${BG}; box-shadow: 0px 1px 2px rgba(17,26,85,0.10), 0px 6px 20px rgba(17,26,85,0.08); display: flex; flex-direction: column; font-family: ${ROBOTO}; color: ${INK}">
<span aria-hidden="true" style="position: absolute; left: 164px; top: 8px; width: 32px; height: 4px; border-radius: 2px; background: #C7C5D0"></span>
<span style="padding: 24px 16px 2px; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px; color: ${INK}">2 drivers going to CST Mar Roukoz</span>
<span style="padding: 0 16px 12px; ${T.secondary}">Tomorrow · least detour first, then nearest time</span>
<div style="padding: 0 16px 20px; display: flex; flex-direction: column; gap: 12px">${TRIPS.map((t) => card(`${L1(t)}\n${divider}\n${personRow(t)}`)).join('\n')}</div>
</div>`;
}

// the live line: three colours to choose from (the student: "the live on the way thing maybe do it red")
const live = { from: '07:40', to: '07:44' };
const ALL_VARIANTS = [
  { key: 'V1', name: 'Red dot', rec: true, line: status(dot(RED, RED_HALO), INK, 'On the way · live'),
    says: 'The familiar red "live" dot, small; the words stay dark. The colour rules gain one line: a small red dot means "live", the one red that is not an error (S0-58). Amended Fri 9 Oct 2026 (S0-62): the count badges are red too.' },
  { key: 'V2', name: 'All red', line: status(dot(RED, RED_HALO), RED, 'On the way · live'),
    says: 'Dot and words in red (6.46:1 on white). Loudest; but red is also errors and Emergency, so a normal trip would look like a problem.' },
  { key: 'V3', name: 'Teal, as drawn', line: status(dot(TEAL, WASH), TEAL, 'On the way · live'),
    says: 'Teal, our good-news colour: calm and on-rule, but less "live" at a glance.' },
];
const VARIANTS = ALL_VARIANTS.filter((v) => v.key === 'V1');
const variantRow = (v) => `<div style="display: grid; grid-template-columns: 328px minmax(0, 1fr); gap: 20px; align-items: start">
<div style="font-family: ${ROBOTO}; color: ${INK}">${card(`${L1({ ...k, ...live })}\n${v.line}\n${divider}\n${personRow(k)}`)}</div>
<div style="display: flex; flex-direction: column; gap: 6px; padding-top: 4px">
<p style="margin: 0; font-size: 15px; line-height: 20px; font-weight: 700; color: ${NAVY}">${v.key} · ${v.name}</p>
<p style="margin: 0; font-size: 14px; line-height: 21px; color: ${INK}">${v.says}</p>
</div>
</div>`;

// the same card through the morning (the On-the-way colour follows the choice above)
const STATES = [
  { title: 'Planned', when: 'The day before, or any time before departure', body: card(`${L1(k)}\n${divider}\n${personRow(k)}`),
    note: 'The range comes from the planned route. No status line: nothing has happened yet.' },
  { title: 'Not started', when: 'Today, the driver has not tapped Start trip', body: card(`${L1(k)}\n${status(`<i-con name="timer-sand" size="18" color="${MUTED}"></i-con>`, MUTED, 'Ride hasn\'t started yet')}\n${divider}\n${personRow(k)}`),
    note: 'Until the driver taps Start trip, the card says so in words.' },
  { title: 'On the way', when: 'The driver started; live location from now on', body: card(`${L1({ ...k, ...live })}\n${VARIANTS[0].line}\n${divider}\n${personRow(k)}`),
    note: 'The range moves with the driver\'s live position (here 07:40–07:44), with the red live dot.' },
  { title: 'Running late', when: 'The estimated arrival passes the promise', body: card(`${L1({ ...k, from: '07:46', to: '07:50' })}\n${status(`<i-con name="clock-alert-outline" size="18" color="${AMBER}"></i-con>`, AMBER, 'Running late · at CST about 08:01')}\n${divider}\n${personRow(k)}`),
    note: 'A late start alone costs nothing; only an arrival after the promise does, with the rule we have (5 min grace, then refunds).' },
];
const stateCol = (s) => `<div style="display: grid; grid-template-columns: 328px minmax(0, 1fr); gap: 20px; align-items: start; min-width: 0">
<div style="font-family: ${ROBOTO}; color: ${INK}">${s.body}</div>
<div style="display: flex; flex-direction: column; gap: 6px; padding-top: 4px">
<p style="margin: 0; font-size: 15px; line-height: 20px; font-weight: 700; color: ${NAVY}">${s.title}</p>
<p style="margin: 0; font-size: 13px; line-height: 18px; color: ${MUTED}">${s.when}</p>
<p style="margin: 0; font-size: 14px; line-height: 21px; color: ${INK}">${s.note}</p>
</div>
</div>`;

// tap the driver: the person card holds the car and the weekly days
const personCard = `<div style="box-sizing: border-box; padding: 16px; border-radius: 16px; background: #FFFFFF; border: 1px solid ${LINE}; display: flex; flex-direction: column; gap: 12px; font-family: ${ROBOTO}; color: ${INK}">
<span style="display: flex; align-items: center; gap: 12px">${avatar(k)}<span style="${T.name}">${nameWithCheck(k)}</span></span>
<span style="display: flex; align-items: center; gap: 8px; ${T.secondary}"><i-con name="car-outline" size="18" color="${MUTED}"></i-con>${k.car}</span>
<span style="display: flex; align-items: center; gap: 8px; ${T.secondary}"><i-con name="repeat" size="18" color="${MUTED}"></i-con>Drives this trip every ${k.repeat}</span>
</div>`;
// "Expired", chosen: the stopped timer
const expiredCard = `<div style="box-sizing: border-box; padding: 14px; border-radius: 16px; background: #FFFFFF; border: 1px solid ${LINE}; display: flex; flex-direction: column; gap: 8px; font-family: ${ROBOTO}">
<span style="align-self: flex-start; display: flex; align-items: center; gap: 4px; min-height: 24px; box-sizing: border-box; padding: 3px 10px 3px 8px; border-radius: 999px; background: #F2F2F6; color: ${MUTED}; ${T.chip}"><i-con name="timer-off-outline" size="18" color="${MUTED}"></i-con>Expired</span>
<span style="display: flex; align-items: center; gap: 4px; ${T.secondary}"><i-con name="clock-outline" size="18" color="${MUTED}"></i-con>Mon 5 Oct · leaves 07:30</span>
</div>`;

const h2 = (t) => `<h2 style="margin: 0; font-size: 26px; line-height: 32px; font-weight: 800; letter-spacing: -0.5px; color: ${NAVY}">${t}</h2>`;
const box = 'padding: 32px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)';
const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ cards</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&amp;display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&amp;display=swap" rel="stylesheet">
<style>body{margin:0} code{font-family: ui-monospace, Consolas, monospace; font-size: 12px} p, span, li { text-wrap-style: pretty }</style>
</helmet>
<div style="width: 1440px; height: ${H}px; box-sizing: border-box; padding: 56px; display: flex; flex-direction: column; gap: 32px; background: ${BG}; font-family: Inter, system-ui, sans-serif; color: ${INK}">
<header style="display: flex; align-items: flex-end; justify-content: space-between; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 2 of 13 · Foundations · Cards</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Cards: your pickup, live</h1>
<p style="margin: 0; max-width: 920px; font-size: 17px; line-height: 26px; color: ${MUTED}">Chosen: the first line "Two ends" (your estimated pickup as a 4-minute range, then the driver's promise), a small red dot for "live", and a stopped timer for "Expired". The car and the weekly days are on the driver's person card.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Thu 8 Oct 2026 · S0-58</span></span>
</header>
<section style="display: grid; grid-template-columns: 360px minmax(0, 1fr); gap: 48px; ${box}">
<div style="display: flex; flex-direction: column; gap: 16px">
${h2('Two ends (chosen)')}
${phone()}
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}">Your pickup range on the left, the promise on the right; "pickup" and "by" carry the direction, so no arrow. The campus is in the sheet's title. Amended Fri 9 Oct 2026 (S0-63): the time range takes thin spaces around the dash, and the seats chip sits at the end of the driver row. Amended Sat 10 Oct 2026 (S0-64): the promise is labelled "Arrives by" above the time. Amended Sat 10 Oct 2026 (S0-65): both ends are labelled, "Pickup" over the range and "Arrives by" over the time (S3-ArrivalFit).</p>
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}"><b style="font-weight: 600; color: ${INK}">Read aloud</b> (two stops): "Pickup between 07:39 and 07:43, at CST Mar Roukoz by 07:55." Then the driver row: "Karim Haddad, Verified, 2 seats left." (opens the person card)</p>
</div>
<div style="display: flex; flex-direction: column; gap: 20px">
${h2('"On the way": a red live dot (chosen)')}
<p style="margin: 0; font-size: 15px; line-height: 22px; color: ${MUTED}">You asked for red. A small red dot means "live"; the words stay dark, so red stays rare and errors, Emergency and "Running late" still stand out.</p>
${VARIANTS.map(variantRow).join('\n')}
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px; margin-top: 12px">
<div style="display: flex; flex-direction: column; gap: 10px">
<h3 style="margin: 0; font-size: 20px; line-height: 26px; font-weight: 800; color: ${NAVY}">Tap the driver</h3>
<p style="margin: 0; font-size: 14px; line-height: 21px; color: ${INK}">The driver row opens the person card: the car and the weekly days are there, not on the card.</p>
${personCard}
</div>
<div style="display: flex; flex-direction: column; gap: 10px">
<h3 style="margin: 0; font-size: 20px; line-height: 26px; font-weight: 800; color: ${NAVY}">"Expired": the stopped timer</h3>
<p style="margin: 0; font-size: 14px; line-height: 21px; color: ${INK}">The clock now means only a time; the same glyph marks a trip "Not driven (no passengers)". <code>timer-off-outline</code> · Lucide <code>timer-off</code></p>
${expiredCard}
</div>
</div>
</div>
</section>
<section style="display: flex; flex-direction: column; gap: 20px; ${box}">
<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px">${h2('The same card through the morning')}<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">Live location is in the core (S0-58)</p></div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 40px; row-gap: 28px; align-items: start">${STATES.map(stateCol).join('\n')}</div>
</section>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1440,"height":${H}}}'>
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
