// Section 3, sub-section E: chips, badges and list rows (Step 0, Sat 10 Oct 2026; A by S0-62, B by S0-66, C by S0-67, D by S0-68).
//   node make-board.mjs -> design/canvas-src/S3-Lists.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (07 §5.7): non-interactive pills 24 dp with an 18 icon; the red CountBadge on the tabs (S0-62); the inline
// Verified check after a name (S0-35); StatusChip's words, icons and colour roles per enum; icon tiles lead list rows (S0-52).
// Open, drawn on the Trips tab (M12), Upcoming, for a member who rides with Karim Haddad and drives home:
//   R how a trip shows in the list (S0-63 left M12 open: 05's M12 shows no TripCard, the S3-Shell board drew TripCards);
//   S how its state shows (07's StatusChip is a tinted pill);
//   V how the list switches between upcoming and past trips (05: segmented Upcoming / Past, then chips All · Driving · Riding).
// Each section is drawn with the other sections' recommended options. The chrome is the S3-Shell board's (copied from shell-lab).
// CHOSEN (same day, S0-69): the student chose R2 "Rows, grouped by day", S2 "Icon and coloured word" and V3 "One list" (all
// recommended); the board is redrawn as chosen and the options generator is kept outside the repo in the S0-69 backup as
// list-lab-options-v1.mjs.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S3-Lists.src.html');
const H = Number(process.env.BOARD_H || 2374);   // the measured height (measure.sh S3-Lists 1840)
const W = 1840;
const NAVY = '#232C69', INK = '#1B1B21', MUTED = '#46464F', LINE = '#DCDCE6', BG = '#F6F7FB', TEAL = '#007A74', TINT = '#DFE0FF', ON_TINT = '#111A55', RED = '#BA1A1A', OUTLINE = '#767680', LEVEL2 = '#F2F2F6', SOFT = '#ECECF2';
const ROBOTO = "Roboto, 'Noto Sans', Arial, sans-serif";
const SFT = "'SF Pro Text', -apple-system, system-ui, sans-serif";
const SFD = "'SF Pro Display', 'SF Pro Text', -apple-system, system-ui, sans-serif";
const GLASS = 'background: rgba(255,255,255,0.78); box-shadow: 0px 0px 0px 0.5px rgba(0,0,0,0.08), 0px 4px 16px 0px rgba(0,0,0,0.10); backdrop-filter: blur(12px)';
const TILE_SHADOW = 'box-shadow: 0px 1px 2px 0px rgba(17,26,85,0.14), 0px 2px 6px 0px rgba(17,26,85,0.08)';   // elevation.tile (tokens v1.7)
const RANGE = '07:39&thinsp;–&thinsp;07:43';

// ---------- text ----------
const T = (ios) => ({
  f: ios ? SFT : ROBOTO,
  time: ios ? `font-family: ${SFT}; font-size: 22px; line-height: 28px; font-weight: 700; letter-spacing: -0.3px; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: 22px; line-height: 28px; font-weight: 500; font-variant-numeric: tabular-nums`,
  promise: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; font-weight: 600; letter-spacing: -0.2px; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px; font-variant-numeric: tabular-nums`,
  name: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px`,
  body: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; letter-spacing: 0.5px`,
  sec: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; letter-spacing: -0.2px` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; letter-spacing: 0.25px`,
  secStrong: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; font-weight: 600; letter-spacing: -0.2px` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px`,
  cap: ios ? `font-family: ${SFT}; font-size: 12px; line-height: 16px` : `font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; letter-spacing: 0.4px`,
  chip: ios ? `font-family: ${SFT}; font-size: 12px; line-height: 16px; font-weight: 600` : `font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: 0.5px`,
  section: ios ? `font-family: ${SFD}; font-size: 20px; line-height: 25px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px`,
  day: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; font-weight: 600; letter-spacing: -0.2px` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px`,
});

// ---------- the data: Upcoming (Mon 12, Tue 13) and Past (Fri 9) ----------
const KH = 'Karim Haddad';
const ITEMS = {
  a: { role: 'ride', title: 'To CST Mar Roukoz', sub: `Pickup ${RANGE}`, who: KH, st: 'confirmed' },
  b: { role: 'drive', title: 'From CST Mar Roukoz', sub: 'Leaves 17:30', people: '2 passengers, 1 seat left', st: 'open' },
  c: { role: 'ride', title: 'To CST Mar Roukoz', sub: `Pickup ${RANGE}`, who: KH, st: 'cancelled' },
  d: { role: 'drive', title: 'From CST Mar Roukoz', sub: 'Left 17:30', people: '2 passengers', st: 'completed' },
  e: { role: 'ride', title: 'To CST Mar Roukoz', sub: 'Picked up 07:41', who: KH, st: 'completed' },
};
const UPCOMING = [['Mon 12 Oct', ['a', 'b']], ['Tue 13 Oct', ['c']]];
const PAST = [['Fri 9 Oct', ['d', 'e']]];
// 07 §5.7's status visuals: word, icon, container / content, and the ink colour for S2
const ST = {
  confirmed: { label: 'Confirmed', icon: 'check-circle-outline', bg: '#C4F1EC', fg: '#00201E', ink: TEAL },
  open: { label: 'Open', icon: 'seat-passenger', bg: '#E3E1EC', fg: MUTED, ink: MUTED },
  cancelled: { label: 'Cancelled by driver', icon: 'close-circle-outline', bg: '#FFDAD6', fg: '#410002', ink: RED, alert: true },
  completed: { label: 'Completed', icon: 'flag-checkered', bg: TINT, fg: ON_TINT, ink: NAVY },
};

// ---------- S: the state ----------
const stateEl = (ios, k, look) => {
  const s = T(ios), v = ST[k];
  if (look === 'S1') return `<span style="align-self: flex-start; display: flex; align-items: center; gap: 4px; min-height: 24px; box-sizing: border-box; padding: 3px 10px 3px 8px; border-radius: 999px; background: ${v.bg}; color: ${v.fg}; ${s.chip}"><i-con name="${v.icon}" size="18" color="${v.fg}"></i-con><span>${v.label}</span></span>`;
  if (look === 'S3' && !v.alert) return `<span style="${s.sec}; color: ${MUTED}">${v.label}</span>`;
  return `<span style="display: flex; align-items: center; gap: 6px; ${s.secStrong}; color: ${v.ink}"><i-con name="${v.icon}" size="18" color="${v.ink}"></i-con><span>${v.label}</span></span>`;
};

// ---------- R: a trip in the list ----------
const check = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="16" color="${TEAL}"></i-con></span>`;
const tile = (icon) => `<span aria-hidden="true" style="width: 44px; height: 44px; flex-shrink: 0; box-sizing: border-box; border-radius: 14px; background: #FFFFFF; ${TILE_SHADOW}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${NAVY}"></i-con></span>`;
// After S0-69 (same day, the student's review before the section lock): each trip is its own white card, and its state sits in a
// footer under a subtle line, centred ("make a separate compartment ... and then confirmed center under the actual card")
const row = (ios, k, look) => { const s = T(ios), it = ITEMS[k]; return `<div role="button" style="flex-shrink: 0; border-radius: 16px; background: #FFFFFF; overflow: hidden"><span style="display: flex; align-items: center; gap: 16px; min-height: 72px; box-sizing: border-box; padding: 12px 4px 12px 16px">${tile(it.role === 'ride' ? 'seat-passenger' : 'car')}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="${s.name}; color: ${INK}">${it.title}</span><span style="display: flex; flex-direction: column; gap: 4px; ${s.sec}; color: ${MUTED}"><span>${it.sub}</span><span>${it.who ? `<span style="white-space: nowrap">${it.who}${check}</span>` : it.people}</span></span></span><span style="width: 40px; display: flex; justify-content: center; flex-shrink: 0"><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span></span><span style="display: flex; align-items: center; justify-content: center; min-height: 40px; box-sizing: border-box; padding: 8px 16px; border-top: 1px solid ${SOFT}">${stateEl(ios, it.st, look)}</span></div>`; };
const group = (ios, keys, look) => `<div style="display: flex; flex-direction: column; gap: 8px; flex-shrink: 0">${keys.map((k) => row(ios, k, look)).join('')}</div>`;
// the TripCard (07 §5.5, as the S3-Shell board draws it), with the state under the driver row; the driver's own card leads with the departure
const card = (ios, k, look) => {
  const s = T(ios), it = ITEMS[k];
  const head = it.role === 'ride'
    ? `<span style="display: flex; flex-direction: column"><span style="display: flex; justify-content: space-between; ${s.cap}; color: ${MUTED}"><span>Pickup</span><span>Arrives by</span></span><span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px"><span style="${s.time}; color: ${NAVY}; white-space: nowrap">${RANGE}</span><span style="${s.promise}; color: ${NAVY}">07:55</span></span></span>`
    : `<span style="display: flex; flex-direction: column"><span style="${s.cap}; color: ${MUTED}">Leaves CST Mar Roukoz</span><span style="${s.time}; color: ${NAVY}">17:30</span></span>`;
  const mid = it.role === 'ride'
    ? `<span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${s.f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">KH</span><span style="flex-grow: 1; ${s.name}; color: ${INK}">Karim <span style="white-space: nowrap">Haddad${check}</span></span>`
    : `<span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; display: flex; align-items: center; justify-content: center"><i-con name="seat-passenger" size="24" color="${MUTED}"></i-con></span><span style="flex-grow: 1; ${s.body}; color: ${INK}">2 passengers · 1 seat left</span>`;
  return `<div role="button" style="flex-shrink: 0; border-radius: 16px; background: #FFFFFF; box-sizing: border-box; padding: 14px 14px 12px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08)">${head}<span style="display: flex; align-items: center; gap: 12px; min-height: 48px; border-top: 1px solid ${SOFT}; padding-top: 4px">${mid}<i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span>${stateEl(ios, it.st, look)}</div>`;
};
const dayLabel = (ios, t) => `<span style="${T(ios).day}; color: ${NAVY}; flex-shrink: 0; padding: 4px 4px 0">${t}</span>`;
const sectionLabel = (ios, t) => `<span role="heading" style="${T(ios).section}; color: ${INK}; flex-shrink: 0; padding-top: 4px">${t}</span>`;
const days = (ios, list, r, look, firstCard) => list.map(([d, keys], gi) => {
  if (r === 'R1') return `${dayLabel(ios, d)}${keys.map((k) => card(ios, k, look)).join('')}`;
  if (r === 'R3' && firstCard && gi === 0) return `${dayLabel(ios, d)}${card(ios, keys[0], look)}${keys.length > 1 ? group(ios, keys.slice(1), look) : ''}`;
  return `${dayLabel(ios, d)}${group(ios, keys, look)}`;
}).join('');

// ---------- V: the switch, and the chips ----------
const chipEl = (ios, t, on = false) => `<span style="height: 32px; flex-shrink: 0; box-sizing: border-box; padding: 0 16px 0 ${on ? 8 : 16}px; border-radius: 999px; border: 1px solid ${on ? TINT : OUTLINE}; background: ${on ? TINT : '#FFFFFF'}; display: flex; align-items: center; gap: 6px; font-family: ${ios ? SFT : ROBOTO}; font-size: ${ios ? 15 : 14}px; line-height: 20px; font-weight: 500; color: ${on ? ON_TINT : INK}; white-space: nowrap">${on ? `<i-con name="check" size="18" color="${ON_TINT}"></i-con>` : ''}${t}</span>`;
const chips = (ios) => `<span style="display: flex; gap: 8px; flex-shrink: 0">${chipEl(ios, 'All', true)}${chipEl(ios, 'Driving')}${chipEl(ios, 'Riding')}</span>`;
const segmented = (ios) => ios
  ? `<div style="flex-shrink: 0; height: 32px; box-sizing: border-box; padding: 2px; border-radius: 9px; background: rgba(118,118,128,0.12); display: grid; grid-template-columns: 1fr 1fr; font-family: ${SFT}; font-size: 13px; line-height: 18px; letter-spacing: -0.1px"><span style="border-radius: 7px; background: #FFFFFF; box-shadow: 0px 3px 8px rgba(0,0,0,0.12); display: flex; align-items: center; justify-content: center; font-weight: 600; color: ${INK}">Upcoming</span><span style="display: flex; align-items: center; justify-content: center; color: ${INK}">Past</span></div>`
  : `<div style="flex-shrink: 0; display: grid; grid-template-columns: 1fr 1fr; height: 40px; box-sizing: border-box; border: 1px solid ${OUTLINE}; border-radius: 999px; overflow: hidden; font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px"><span style="display: flex; align-items: center; justify-content: center; gap: 8px; background: ${TINT}; color: ${ON_TINT}"><i-con name="check" size="18" color="${ON_TINT}"></i-con>Upcoming</span><span style="display: flex; align-items: center; justify-content: center; border-left: 1px solid ${OUTLINE}; color: ${INK}">Past</span></div>`;
// V2: tabs under the title, the active one underlined in navy (Material 3's primary tabs; on the iPhone drawn by us)
const tabs = (ios) => { const s = T(ios); const tab = (t, on) => `<span role="tab" aria-selected="${on}" style="position: relative; display: flex; align-items: center; justify-content: center; ${s.secStrong}; color: ${on ? NAVY : MUTED}">${t}${on ? `<span style="position: absolute; bottom: 0; left: 50%; margin-left: -36px; width: 72px; height: 3px; border-radius: 3px 3px 0 0; background: ${NAVY}"></span>` : ''}</span>`; return `<div role="tablist" style="height: 48px; display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid ${LINE}; background: #FFFFFF">${tab('Upcoming', true)}${tab('Past', false)}</div>`; };

// ---------- chrome (the S3-Shell board's, S0-62: a large title, the red count badges) ----------
const TABS = [['Home', 'home-outline', 'home'], ['Trips', 'calendar-outline', 'calendar'], ['Requests', 'inbox-outline', 'inbox'], ['Chats', 'message-text-outline', 'message-text'], ['Profile', 'account-circle-outline', 'account-circle']];
const BADGE = { Requests: 2, Chats: 1 };
const badge = (n, ios, pos = ios ? { top: -4, left: 17 } : { top: 2, left: 32 }) => `<span aria-hidden="true" style="position: absolute; top: ${pos.top}px; left: ${pos.left}px; min-width: ${ios ? 18 : 16}px; height: ${ios ? 18 : 16}px; box-sizing: border-box; padding: 0 4px; border-radius: 999px; background: ${RED}; color: #FFFFFF; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: ${ios ? 18 : 16}px; font-weight: ${ios ? 600 : 500}; text-align: center; font-variant-numeric: tabular-nums">${n}</span>`;
const aStatus = `<div style="height: 24px; box-sizing: border-box; padding: 0 16px; display: flex; align-items: center; justify-content: space-between; font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; color: ${INK}"><span>7:12</span><span style="display: flex; align-items: center; gap: 4px"><i-con name="wifi" size="16" color="${INK}"></i-con><i-con name="network-strength-4" size="16" color="${INK}"></i-con><i-con name="battery" size="16" color="${INK}"></i-con></span></div>`;
const aIconBtn = (icon, label) => `<span role="button" aria-label="${label}" style="width: 48px; height: 48px; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${MUTED}"></i-con></span>`;
const aMediumBar = (title) => `<div style="height: 112px; box-sizing: border-box; padding: 0 4px 0 16px; display: flex; flex-direction: column"><div style="height: 64px; display: flex; align-items: center; justify-content: flex-end">${aIconBtn('bell-outline', 'Notifications')}</div><span style="font-family: ${ROBOTO}; font-size: 24px; line-height: 32px; font-weight: 400; color: ${NAVY}">${title}</span></div>`;
const aNav = (active) => `<nav aria-label="Main" style="position: absolute; left: 0; right: 0; bottom: 0; height: 104px; box-sizing: border-box; padding: 12px 0 40px; background: ${LEVEL2}; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr))">
${TABS.map(([t, off, on]) => { const a = t === active; return `<span style="display: flex; flex-direction: column; align-items: center; gap: 4px; color: ${a ? ON_TINT : MUTED}"><span style="position: relative; width: 64px; height: 32px; border-radius: 999px; ${a ? `background: ${TINT}; ` : ''}display: flex; align-items: center; justify-content: center"><i-con name="${a ? on : off}" size="24" color="${a ? ON_TINT : MUTED}"></i-con>${BADGE[t] ? badge(BADGE[t], false) : ''}</span><span style="font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: 0.5px">${t}</span></span>`; }).join('')}
<span aria-hidden="true" style="position: absolute; left: 126px; bottom: 10px; width: 108px; height: 4px; border-radius: 2px; background: ${INK}; opacity: 0.4"></span>
</nav>`;
const androidPhone = (inner) => `<div style="position: relative; width: 360px; height: 800px; border-radius: 28px; overflow: hidden; background: ${BG}; box-shadow: 0px 0px 0px 1px ${LINE}, 0px 8px 24px 0px rgba(17,26,85,0.12); flex-shrink: 0">${inner}</div>`;
const iStatus = `<div style="position: relative; height: 54px; box-sizing: border-box; padding: 0 30px 0 44px; display: flex; align-items: center; justify-content: space-between; font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; color: ${INK}"><span>9:41</span><span aria-hidden="true" style="position: absolute; left: 133px; top: 11px; width: 126px; height: 37px; border-radius: 999px; background: #000000"></span><span style="display: flex; align-items: center; gap: 5px"><i-con name="signal-cellular-3" size="17" color="${INK}"></i-con><i-con name="wifi" size="17" color="${INK}"></i-con><i-con name="battery" size="20" color="${INK}"></i-con></span></div>`;
const iGlassBtn = (icon, label) => `<span role="button" aria-label="${label}" style="width: 44px; height: 44px; border-radius: 999px; ${GLASS}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${INK}"></i-con></span>`;
const iLargeBar = (title) => `<div style="height: 104px; box-sizing: border-box; padding: 0 16px; display: flex; flex-direction: column"><div style="height: 52px; display: flex; align-items: center; justify-content: flex-end">${iGlassBtn('bell-outline', 'Notifications')}</div><span style="font-family: ${SFD}; font-size: 34px; line-height: 41px; font-weight: 700; letter-spacing: 0.4px; color: ${INK}">${title}</span></div>`;
const iTabBar = (active) => `<nav aria-label="Main" style="position: absolute; left: 21px; right: 21px; bottom: 25px; height: 62px; box-sizing: border-box; padding: 4px; border-radius: 999px; ${GLASS}; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr))">
${TABS.map(([t, off, on]) => { const a = t === active; return `<span style="border-radius: 999px; ${a ? 'background: rgba(118,118,128,0.14); ' : ''}display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; color: ${a ? NAVY : INK}"><span style="position: relative; display: flex"><i-con name="${a ? on : off}" size="24" color="${a ? NAVY : INK}"></i-con>${BADGE[t] ? badge(BADGE[t], true) : ''}</span><span style="font-family: ${SFT}; font-size: 11px; line-height: 13px; font-weight: 400; letter-spacing: 0.06px">${t}</span></span>`; }).join('')}
</nav>`;
const iPhone = (inner) => `<div style="position: relative; width: 393px; height: 852px; border-radius: 48px; overflow: hidden; background: ${BG}; box-shadow: 0px 0px 0px 1px ${LINE}, 0px 8px 24px 0px rgba(17,26,85,0.12); flex-shrink: 0">${inner}<span aria-hidden="true" style="position: absolute; left: 129px; bottom: 8px; width: 134px; height: 5px; border-radius: 3px; background: #000000"></span></div>`;

// the Trips tab with a given R, S and V
// hooks for other boards (S0-69 F board): underBar under the title, before above the list, list in place of the list, overlay on top
const trips = (ios, { r = 'R2', s = 'S2', v = 'V3', underBar = '', before = '', list: listOverride = null, overlay = '' } = {}) => {
  const top = v === 'V1' ? segmented(ios) : '';
  const list = listOverride !== null ? listOverride : v === 'V3'
    ? `${sectionLabel(ios, 'Upcoming')}${days(ios, UPCOMING, r, s, true)}${sectionLabel(ios, 'Past')}${days(ios, PAST, r, s, false)}`
    : days(ios, UPCOMING, r, s, true);
  const content = `<div style="padding: ${v === 'V2' ? 12 : 8}px 16px 0; display: flex; flex-direction: column; gap: 10px">${top}${chips(ios)}${before}${list}</div>`;
  return ios
    ? iPhone(`<div style="background: #FFFFFF">${iStatus}${iLargeBar('Trips')}${v === 'V2' ? tabs(true) : ''}</div>${underBar}${content}${iTabBar('Trips')}${overlay}`)
    : androidPhone(`<div style="background: #FFFFFF">${aStatus}${aMediumBar('Trips')}${v === 'V2' ? tabs(false) : ''}</div>${underBar}${content}${aNav('Trips')}${overlay}`);
};

// ---------- the options ----------
const CHOSEN = [
  { key: 'E', name: 'Chosen · R2 rows by day, S2 the state as an icon and a coloured word, V3 one list', chosen: true, draw: (ios) => trips(ios), says: `The Trips tab (M12) as one list: the chips All · Driving · Riding, then "Upcoming" by day, then "Past" below it, loading as you scroll; no Upcoming / Past switch, so no label to cut. Under each day, every trip is its own white card: the role's tile (a seat when you ride, a car when you drive), where it goes, the time and the person, and a chevron that opens the trip (M26); under a subtle line, the card's footer holds the state, centred, as its icon and word in the state's ink colour, no pill (your review: "a separate compartment"). The TripCard stays where you choose a ride (M23) and on Home's Next ride. Requests (M13) reads the same way: "To answer", "Sent" and "History" as sections of one list, drawn with that screen.` },
];
const R_OPTS = [
  { key: 'R1', name: 'The trip card', draw: (ios) => trips(ios, { r: 'R1' }), says: `Every trip as the TripCard of search results and Home's Next ride (07 §5.5): the passenger's card leads with the pickup range and "Arrives by", your own drive with its departure; the state goes under the person. Familiar, and the S3-Shell board drew it this way, but a card is made for choosing a ride: about two and a half trips fit on a screen, so a week of commutes is a long scroll.` },
  { key: 'R2', name: 'Rows, grouped by day', rec: true, draw: (ios) => trips(ios), says: `Each day a white group, one row per trip: the role's tile (a seat when you ride, a car when you drive, S0-52's list tiles), where it goes, the time and the person, then the state; the chevron opens the trip (M26). About five trips fit on a screen, and riding and driving read apart at a glance. The card stays where you choose a ride (M23) and on Home's Next ride; 05's M12 never asked for it.` },
  { key: 'R3', name: 'The next trip as a card', draw: (ios) => trips(ios, { r: 'R3' }), says: `The next trip as the card, as on Home, then rows for the rest. It gives the next pickup its full weight, but repeats Home's Next ride one tab away, and the list has two looks.` },
];
const sRows = (ios, look) => `<div style="width: ${ios ? 361 : 328}px; display: flex; flex-direction: column; gap: 10px">${dayLabel(ios, 'Mon 12 Oct')}${group(ios, ['a', 'b'], look)}${dayLabel(ios, 'Tue 13 Oct')}${group(ios, ['c'], look)}${dayLabel(ios, 'Fri 9 Oct')}${group(ios, ['d'], look)}</div>`;
const S_OPTS = [
  { key: 'S1', name: 'A tinted pill', says: `07 §5.7's StatusChip as written: a pill in the state's container colour with its icon and word: teal "Confirmed", grey "Open", red "Cancelled by driver", navy "Completed" (the words 13.99, 7.22, 13.26 and 12.47:1 on their fills). Clear at a glance, but every row carries a coloured shape, the loudest thing on the screen.` },
  { key: 'S2', name: 'Icon and coloured word', rec: true, says: `The same icon and word in the state's ink colour, no pill: teal 5.20:1, grey 9.34:1, red 6.46:1, navy 12.84:1 on white. The colour still sorts good news from problems, and the icon and the word carry the meaning without it (WCAG 1.4.1). Calmer: the time and the place lead the row.` },
  { key: 'S3', name: 'Plain words, colour for problems', says: `Grey words with no icon for the usual states; only a problem ("Cancelled by driver") keeps its colour and icon. The quietest list, and a problem stands out most, but "Confirmed" no longer looks different from "Open" or "Completed".` },
];
const V_OPTS = [
  { key: 'V1', name: 'Segmented, as 05 writes it', draw: (ios) => trips(ios, { v: 'V1' }), says: `Upcoming / Past as segmented buttons, then the chips All · Driving · Riding (05 M12). Two controls stacked. Paper's segmented buttons draw each label on one line (the S0-60 point that S0-68 settled for the direction): fine for "Upcoming" and "Past", tight for Requests' three ("To answer" · "Sent" · "History") at large text sizes.` },
  { key: 'V2', name: 'Tabs', draw: (ios) => trips(ios, { v: 'V2' }), says: `Upcoming and Past as tabs under the title, the active one underlined in navy (Material 3's tabs). One control lighter than V1 under the chips; on the iPhone the tabs are ours (iOS has no tab strip of this kind; its own control is the segmented one).` },
  { key: 'V3', name: 'One list', rec: true, says: `The screen drawn above as R2. No switch: the chips, then "Upcoming" by day, then "Past" below it, loading as you scroll (the ride apps' activity list). Nothing to choose before you see your trips and no label to cut. Requests (M13) would read the same way: "To answer", "Sent", "History" as sections.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${label(l)}${inner}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${o.draw ? `${col('Android', o.draw(false))}${col('iPhone', o.draw(true))}` : ''}${says(o.says, o.draw ? 640 : 1200)}</div>`);
const sCol = (o) => `<div style="display: flex; flex-direction: column; gap: 16px; width: 393px">${keyHead(o)}<div style="padding: 16px; border-radius: 20px; background: ${BG}">${col('Android · Roboto', sRows(false, o.key))}</div><div style="padding: 16px; border-radius: 20px; background: ${BG}">${col('iPhone · SF Pro', sRows(true, o.key))}</div>${says(o.says, 393)}</div>`;

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ lists</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 3 of 13 · Shell and components · E: chips, badges and list rows</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Your trips at a glance</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (07 §5.7): the red count badges on the tabs (S0-62), the Verified check after a name (S0-35), each state's word, icon and colour, the icon tiles that lead list rows (S0-52). Chosen (S0-69), drawn on the Trips tab (M12) for a member who rides to CST Mar Roukoz with Karim Haddad and drives home: rows grouped by day (R2; it settles the Trips list S0-63 left open), the state as an icon and a coloured word (S2), and one list, Upcoming then Past (V3). Not chosen: R1 every trip as a card, R3 the next trip as a card, S1 a tinted pill, S3 plain words, V1 segmented buttons, V2 tabs.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Sat 10 Oct 2026 · S0-69</span></span>
</header>
${h2('1 · The Trips tab', 'Trips (M12), Upcoming then Past')}
${CHOSEN.map(optRow).join('\n')}
${h2('2 · The four states drawn', 'The same rows, at the phones\' widths, with a past trip')}
${cardBox(`${keyHead({ key: 'S2', name: 'Chosen · icon and coloured word', chosen: true })}<div style="display: flex; gap: 32px; align-items: flex-start"><div style="padding: 16px; border-radius: 20px; background: ${BG}">${col('Android · Roboto', sRows(false, 'S2'))}</div><div style="padding: 16px; border-radius: 20px; background: ${BG}">${col('iPhone · SF Pro', sRows(true, 'S2'))}</div>${says(S_OPTS.find((o) => o.key === 'S2').says + ' The same look wherever a state shows (requests, wallet holds): the word and icon of 07 §5.7, its container colour now the ink colour (success teal, neutral grey, error red, primary container navy, warning amber #7A5300, info navy).', 560)}</div>`)}
<p style="margin: 0; max-width: 1600px; font-size: 13px; line-height: 19px; color: ${MUTED}">The states' words, icons and colours are 07 §5.7's (Confirmed: status.ok, success; Open: seats, neutral; Cancelled by driver: cancel, error; Completed: arrived, primary container). The chosen state look applies wherever a status chip appears (requests, wallet holds), not only on Trips.</p>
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
export { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, RED, OUTLINE, LEVEL2, SOFT, ROBOTO, SFT, SFD, GLASS, TILE_SHADOW, RANGE, T, dayLabel, sectionLabel, chipEl, trips, aStatus, iStatus, aMediumBar, iLargeBar, aNav, iTabBar, androidPhone, iPhone };
