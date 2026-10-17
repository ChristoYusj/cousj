// Section 3, sub-section D: form fields and pickers (Step 0, Sat 10 Oct 2026; A settled by S0-62, B by S0-66, C by S0-67).
//   node make-board.mjs -> design/canvas-src/S3-Forms.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (07 §5.2): AppTextField on Paper's TextInput with its label always visible; TimeField opens each phone's own
// picker (UI-1); SeatStepper 1-4, adjustable; DateChips and WeekdayPicker as chips; AttestationItem a checkbox row; CampusPicker a
// searchable list. Two open choices, drawn on "Where to?" (M22), its trip step, for a passenger going to CST Mar Roukoz on Monday:
//   F the form's layout; it also settles the DirectionToggle open point (S0-60 fix round: Paper's SegmentedButtons draw each label
//     on one line, so a label could be cut at the largest text sizes, against "a button label is never cut");
//   E the look of a typed field (the campus search, the note to the driver).
// CHOSEN (same day, S0-68): the student chose F2 "A route card" and E1 "Outlined" (both recommended). The board is redrawn as
// chosen, with F2 also after the swap (from the campus); the options generator is kept outside the repo in the S0-68 backup as
// form-lab-options-v1.mjs.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, LEVEL2, ROBOTO, SFT, GLASS, T, aStatus, iStatus, frame, BAR, button } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S3-Forms.src.html');
const H = Number(process.env.BOARD_H || 3524);   // the measured height (measure.sh S3-Forms 1840)
const W = 1840;
const OUT = '#767680', SOFT = '#ECECF2';

// ---------- the screen: a pushed page with the small top bar (S0-62), white, the action in the bar at the bottom ----------
const topBar = (ios, title) => ios
  ? `<div style="position: absolute; left: 0; right: 0; top: 54px; height: 52px; display: flex; align-items: center; justify-content: center"><span role="button" aria-label="Back" style="position: absolute; left: 16px; top: 4px; width: 44px; height: 44px; border-radius: 999px; ${GLASS}; display: flex; align-items: center; justify-content: center"><i-con name="chevron-left" size="26" color="${INK}"></i-con></span><span style="font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px; color: ${INK}">${title}</span></div>`
  : `<div style="position: absolute; left: 0; right: 0; top: 24px; height: 64px; box-sizing: border-box; padding: 0 4px; display: flex; align-items: center; gap: 4px"><span role="button" aria-label="Back" style="width: 48px; height: 48px; display: flex; align-items: center; justify-content: center"><i-con name="arrow-left" size="24" color="${NAVY}"></i-con></span><span style="font-family: ${ROBOTO}; font-size: 22px; line-height: 28px; color: ${NAVY}">${title}</span></div>`;
const actionBar = (ios) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${button(ios, 'Search', 'magnify')}</div>`;
const screen = (ios, body, gap = 16) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${topBar(ios, 'Where to?')}
<div style="position: absolute; left: 0; right: 0; top: ${ios ? 118 : 100}px; bottom: ${BAR(ios)}px; overflow: hidden; box-sizing: border-box; padding: 0 16px; display: flex; flex-direction: column; gap: ${gap}px">${body}</div>${actionBar(ios)}`);

// ---------- the controls ----------
// the outlined field (07 §5.2 AppTextField: Paper's outlined TextInput; text fields take radius.md 16 since tokens v1.1)
const field = (ios, lab, val, trail = '') => { const s = T(ios); return `<span role="button" style="position: relative; display: flex; align-items: center; gap: 12px; min-height: 56px; box-sizing: border-box; padding: 0 12px 0 16px; border-radius: 16px; border: 1px solid ${OUT}"><span style="position: absolute; left: 12px; top: -9px; padding: 0 4px; background: #FFFFFF; ${s.cap}; color: ${MUTED}; white-space: nowrap">${lab}</span><span style="flex-grow: 1; min-width: 0; ${s.body}; color: ${INK}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${val}</span>${trail ? `<i-con name="${trail}" size="24" color="${MUTED}"></i-con>` : ''}</span>`; };
// our own two-option control (F1, F3): a pill with two halves, the chosen one tinted with a check; the labels may wrap
const dirToggle = (ios) => { const s = T(ios); const seg = (on, icon, t, first) => `<span role="radio" aria-checked="${on}" style="flex: 1 1 0; min-height: 48px; box-sizing: border-box; padding: 6px 12px; display: flex; align-items: center; justify-content: center; gap: 8px; background: ${on ? TINT : '#FFFFFF'}; ${first ? `border-right: 1px solid ${OUT};` : ''} font-family: ${s.f}; font-size: ${ios ? 15 : 14}px; line-height: 20px; font-weight: ${ios ? 600 : 500}; color: ${on ? ON_TINT : INK}; text-align: center"><i-con name="${on ? 'check' : icon}" size="18" color="${on ? ON_TINT : INK}"></i-con><span>${t}</span></span>`; return `<span role="radiogroup" aria-label="Direction" style="display: flex; flex-shrink: 0; border-radius: 999px; border: 1px solid ${OUT}; overflow: hidden">${seg(true, 'arrow-right', 'To campus', true)}${seg(false, 'arrow-left', 'From campus', false)}</span>`; };
// DateChips (07 §5.2): pills since tokens v1.3; the chosen one tinted with a check
const chipEl = (ios, t, on = false) => `<span style="height: 32px; flex-shrink: 0; box-sizing: border-box; padding: 0 16px 0 ${on ? 8 : 16}px; border-radius: 999px; border: 1px solid ${on ? TINT : OUT}; background: ${on ? TINT : '#FFFFFF'}; display: flex; align-items: center; gap: 6px; font-family: ${ios ? SFT : ROBOTO}; font-size: ${ios ? 15 : 14}px; line-height: 20px; font-weight: 500; color: ${on ? ON_TINT : INK}; white-space: nowrap">${on ? `<i-con name="check" size="18" color="${ON_TINT}"></i-con>` : ''}${t}</span>`;
// S0-142 (Fri 16 Oct 2026): no "Day" caption over the day chips, as on the driver's M16 (S0-100); the passenger M22 follows
const dayRow = (ios) => `<span style="display: flex; flex-direction: column; gap: 8px; flex-shrink: 0"><span style="display: flex; gap: 8px; overflow: hidden; margin-right: -16px">${chipEl(ios, 'Today')}${chipEl(ios, 'Tomorrow')}${chipEl(ios, 'Mon 12 Oct', true)}${chipEl(ios, 'Tue 13 Oct')}</span></span>`;
const sw = (ios) => ios
  ? `<span aria-hidden="true" style="position: relative; width: 51px; height: 31px; flex-shrink: 0; border-radius: 999px; background: #E9E9EB"><span style="position: absolute; left: 2px; top: 2px; width: 27px; height: 27px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 2px 4px 0px rgba(0,0,0,0.2)"></span></span>`
  : `<span aria-hidden="true" style="position: relative; width: 52px; height: 32px; flex-shrink: 0; box-sizing: border-box; border-radius: 999px; border: 2px solid ${OUT}; background: #E4E1EC"><span style="position: absolute; left: 6px; top: 6px; width: 16px; height: 16px; border-radius: 999px; background: ${OUT}"></span></span>`;
// S0-142b (Fri 16 Oct 2026): no grey line under "Every week" (the student's no-grey-helper-text rule, S0-136b)
const weekly = (ios, icon = '') => { const s = T(ios); return `<span role="switch" aria-checked="false" style="display: flex; align-items: center; gap: 16px; min-height: 56px; flex-shrink: 0">${icon ? `<i-con name="${icon}" size="24" color="${MUTED}"></i-con>` : ''}<span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s.body}; color: ${INK}">Every week</span></span>${sw(ios)}</span>`; };

// F2: the route card, the two ends joined by a dotted line, with a swap button (the ride apps' "where from, where to")
const routeCard = (ios, from = false) => {
  const s = T(ios);
  const row = (cap, val, mark, aria) => `<span role="button" aria-label="${aria}" style="display: flex; align-items: center; gap: 16px; min-height: 64px; box-sizing: border-box; padding: 8px 56px 8px 16px"><span style="width: 24px; flex-shrink: 0; display: flex; justify-content: center">${mark}</span><span style="min-width: 0; display: flex; flex-direction: column"><span style="${s.cap}; color: ${MUTED}">${cap}</span><span style="${s.body}; color: ${INK}; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden">${val}</span></span></span>`;
  const pin = `<span style="width: 14px; height: 14px; border-radius: 999px; background: ${TEAL}; box-shadow: 0px 0px 0px 4px rgba(0,122,116,0.16)"></span>`;
  const camp = `<span style="width: 24px; height: 24px; border-radius: 6px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="school" size="16" color="#FFFFFF"></i-con></span>`;
  const ends = from
    ? [row('From · campus', 'CST Mar Roukoz', camp, 'From CST Mar Roukoz. Change the campus'), row('To · drop-off point', 'Gemmayzeh, near the stairs', pin, 'To Gemmayzeh, near the stairs. Change the drop-off point')]
    : [row('From · pickup point', 'Gemmayzeh, near the stairs', pin, 'From Gemmayzeh, near the stairs. Change the pickup point'), row('To · campus', 'CST Mar Roukoz', camp, 'To CST Mar Roukoz. Change the campus')];
  return `<span style="position: relative; display: flex; flex-direction: column; flex-shrink: 0; border-radius: 16px; border: 1px solid ${OUT}">${ends[0]}<span style="height: 1px; background: ${SOFT}; margin: 0 56px 0 56px"></span>${ends[1]}<span aria-hidden="true" style="position: absolute; left: 27px; top: 44px; height: 42px; border-left: 2px dotted ${OUT}"></span><span role="button" aria-label="Swap the direction: ${from ? 'to' : 'from'} CST Mar Roukoz" style="position: absolute; right: 4px; top: 50%; margin-top: -24px; width: 48px; height: 48px; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 1px solid ${LINE}; box-shadow: 0px 2px 6px 0px rgba(17,26,85,0.10); display: flex; align-items: center; justify-content: center"><i-con name="swap-vertical" size="24" color="${NAVY}"></i-con></span></span>`;
};

// F3: list rows, an icon, the label over the value and a chevron; the direction control between the rows
const lrow = (ios, icon, lab, val) => { const s = T(ios); return `<span role="button" style="display: flex; align-items: center; gap: 16px; min-height: 64px; flex-shrink: 0; margin: 0 -16px; box-sizing: border-box; padding: 8px 12px 8px 16px; border-bottom: 1px solid ${SOFT}"><i-con name="${icon}" size="24" color="${MUTED}"></i-con><span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column"><span style="${s.sec}; color: ${MUTED}">${lab}</span><span style="${s.body}; color: ${INK}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${val}</span></span><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span>`; };

const F_OPTS = [
  { key: 'F2', name: 'Chosen · a route card, to the campus', chosen: true, draw: (ios) => screen(ios, `${routeCard(ios)}${dayRow(ios)}${field(ios, 'Arrive at CST Mar Roukoz by', '07:55', 'clock-outline')}${weekly(ios)}`),
    says: `Where from and where to as one card, the two ends joined by a dotted line: the teal dot for your point, the navy square for the campus; each row says "From" or "To" and what the end is, and opens its picker (the map, M17; the campus list). The swap button flips the direction, so there is no direction toggle and no label to cut (it settles the S0-60 open point). The default direction stays 05's: to the campus before 12:00. Then the day chips, the time in an outlined field ("Arrive at CST Mar Roukoz by") that opens the phone's own picker, and the weekly switch.` },
  { key: 'F2', name: 'Chosen · after the swap, from the campus', chosen: true, draw: (ios) => screen(ios, `${routeCard(ios, true)}${dayRow(ios)}${field(ios, 'Leave CST Mar Roukoz at', '17:30', 'clock-outline')}${weekly(ios)}`),
    says: `One tap on the swap button: the campus moves to "From", your point becomes the drop-off point, and the time asks "Leave CST Mar Roukoz at" (05 M22). The swap button is read as "Swap the direction: to CST Mar Roukoz", and the new order is announced. The same card serves Offer a ride (M16), with 05's prompts "Where do you start?" and "Where are you heading?" for an empty point; it is drawn with that screen.` },
];

// ---------- E: typed fields, three looks; specimens at the phones' widths ----------
const typed = (ios, look, { lab, val = '', lead = '', focus = false, counter = '' }) => {
  const s = T(ios);
  const w = ios ? 361 : 328;
  const empty = !val;
  const labColor = focus ? NAVY : MUTED;
  const caret = focus ? `<span style="display: inline-block; width: 2px; height: ${ios ? 20 : 22}px; vertical-align: -5px; background: ${NAVY}; margin-left: 1px"></span>` : '';
  const valueEl = empty ? `<span style="${s.body}; color: ${MUTED}">${lab}</span>` : `<span style="${s.body}; color: ${INK}">${val}${caret}</span>`;
  let box, inner;
  if (look === 'E1') {
    box = `border-radius: 16px; border: ${focus ? 2 : 1}px solid ${focus ? NAVY : OUT}; padding: ${focus ? 15 : 16}px ${focus ? 11 : 12}px ${focus ? 15 : 16}px ${focus ? 15 : 16}px`;
    inner = `${empty ? '' : `<span style="position: absolute; left: 12px; top: ${focus ? -10 : -9}px; padding: 0 4px; background: #FFFFFF; ${s.cap}; color: ${labColor}">${lab}</span>`}${valueEl}`;
  } else {
    const line = look === 'E2' ? `border-bottom: ${focus ? 2 : 1}px solid ${focus ? NAVY : MUTED}; border-radius: 16px 16px 0 0` : `border-radius: 16px; ${focus ? `box-shadow: inset 0px 0px 0px 2px ${NAVY}` : ''}`;
    box = `background: ${LEVEL2}; ${line}; padding: ${empty ? 16 : 8}px 12px ${empty ? 16 : 8}px 16px`;
    inner = `<span style="display: flex; flex-direction: column">${empty ? '' : `<span style="${s.cap}; color: ${labColor}">${lab}</span>`}${valueEl}</span>`;
  }
  const leadEl = lead ? `<i-con name="${lead}" size="24" color="${MUTED}"></i-con>` : '';
  return `<span style="display: flex; flex-direction: column; gap: 4px; width: ${w}px"><span style="position: relative; display: flex; align-items: center; gap: 12px; min-height: 56px; box-sizing: border-box; ${box}">${leadEl}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column">${inner}</span></span>${counter ? `<span style="align-self: flex-end; padding-right: 16px; ${s.cap}; color: ${MUTED}">${counter}</span>` : ''}</span>`;
};
const NOTE = "I'll wait by the pharmacy on the corner.";
const specimens = (ios, look) => [
  ['Empty: the campus search', typed(ios, look, { lab: 'Search a campus', lead: 'magnify' })],
  ['Filled: the note to the driver, with its counter', typed(ios, look, { lab: 'Note for the driver', val: NOTE, counter: '40 / 200' })],
  ['Typing in it', typed(ios, look, { lab: 'Note for the driver', val: NOTE, focus: true, counter: '40 / 200' })],
].map(([t, el]) => `<div style="display: flex; flex-direction: column; gap: 10px">${label(t)}${el}</div>`).join('');
const E_OPTS = [
  { key: 'E1', name: 'Chosen · outlined', chosen: true, says: `07 §5.2 as written (Paper's outlined TextInput): a 1 dp outline in #767680, 4.49:1 on white, so the field's edge passes the 3:1 that WCAG 1.4.11 asks of a control's boundary; the label rises onto the border once there is text; typing turns the outline navy and 2 dp. It matches the route card and the time field, which share the same outline.` },
];
const eRow = (o) => card(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · Roboto', `<div style="display: flex; flex-direction: column; gap: 20px">${specimens(false, o.key)}</div>`)}${col('iPhone · SF Pro', `<div style="display: flex; flex-direction: column; gap: 20px">${specimens(true, o.key)}</div>`)}${says(o.says, 560)}</div>`);

// ---------- already decided, for checking ----------
const stepper = (ios) => { const s = T(ios); const b = (icon, label, off) => `<span role="button" aria-label="${label}" style="width: 48px; height: 48px; box-sizing: border-box; border-radius: 999px; border: 1px solid ${off ? SOFT : OUT}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${off ? '#B4B4BE' : NAVY}"></i-con></span>`; return `<span role="adjustable" aria-label="Seats, 3 of 4" style="display: flex; align-items: center; gap: 16px; min-height: 56px; width: ${ios ? 361 : 328}px"><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s.body}; color: ${INK}">Seats</span><span style="${s.sec}; color: ${MUTED}">1 to 4</span></span>${b('minus', 'One seat fewer')}<span style="${s.time}; color: ${NAVY}; width: 24px; text-align: center">3</span>${b('plus', 'One seat more')}</span>`; };
const weekdays = (ios) => `<span style="display: flex; flex-wrap: wrap; gap: 8px; width: ${ios ? 361 : 328}px">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => chipEl(ios, d, i === 0 || i === 2)).join('')}</span>`;
const attest = (ios) => { const s = T(ios); return `<span role="checkbox" aria-checked="false" style="display: flex; align-items: center; gap: 16px; min-height: 56px; width: ${ios ? 361 : 328}px"><span style="width: 48px; height: 48px; margin-left: -12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0"><span style="width: 18px; height: 18px; box-sizing: border-box; border: 2px solid ${MUTED}; border-radius: 2px"></span></span><span style="${s.body}; color: ${INK}">I am 18 or older</span></span>`; };
const decided = (ios) => `<div style="display: flex; flex-direction: column; gap: 20px">${label('SeatStepper (M19)')}${stepper(ios)}${label('WeekdayPicker (M18), Monday and Wednesday chosen')}${weekdays(ios)}${label('AttestationItem (M08)')}${attest(ios)}</div>`;

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const card = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${label(l)}${inner}</div>`;
const optRow = (o) => card(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', o.draw(false))}${col('iPhone', o.draw(true))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ forms</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 3 of 13 · Shell and components · D: form fields and pickers</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Filling in a trip</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (07 §5.2): every field keeps its label visible; the time opens the phone's own picker; the day is a row of chips; the campus is picked from the list, never typed. Chosen (S0-68), drawn on "Where to?" (M22), the trip step, for a passenger going to CST Mar Roukoz on Monday morning: the route card (F2), whose swap button chooses the direction, so no segmented label can be cut (the S0-60 open point), and outlined fields (E1) for everything you type. Not chosen: F1 outlined fields with a direction pill, F3 list rows, E2 a filled field with a line, E3 a grey field with no line.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Sat 10 Oct 2026 · S0-68</span></span>
</header>
${h2('1 · The form\'s layout: F2, the route card', '"Where to?" (M22), the trip step; the same card serves Offer a ride (M16)')}
${F_OPTS.map(optRow).join('\n')}
${h2('2 · A field you type in: E1, outlined', 'The campus search (M22) and the note to the driver (M27), at the phones\' widths')}
${E_OPTS.map(eRow).join('\n')}
${h2('Already decided, for checking', '07 §5.2, drawn for the first time')}
${card(`<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · Roboto', decided(false))}${col('iPhone · SF Pro', decided(true))}${says(`The seat stepper: − and + as 48 dp round buttons around the number, − greyed at 1 and + at 4, read as one adjustable control ("Seats, 3 of 4"). The weekday chips wrap to two rows at the phone's width; the chosen days are tinted with a check. The attestation is a checkbox row, unchecked by default; the primary button stays off until every required box is checked. On the iPhone, Paper's own iOS checkbox is invisible while unchecked (Paper 5.15.3 CheckboxIOS.tsx draws the tick at opacity 0), so the row keeps the Android box on both phones.`, 560)}</div>`)}
<p style="margin: 0; max-width: 1600px; font-size: 13px; line-height: 19px; color: ${MUTED}">The fields and chips are drawn in each phone's own font; their look is the same on both phones (05 §4.10: the content is identical, the chrome follows the platform). The time opens Android's Material time picker or the iPhone's wheels, as UI-1 already decided. Contrast of the field edges against white: #767680 4.49:1, #46464F 9.34:1, #F2F2F6 1.12:1.</p>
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
export { topBar, actionBar, screen, field, chipEl, dayRow, sw, weekly, routeCard, weekdays, OUT, SOFT };
