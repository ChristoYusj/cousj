// Section 3, sub-section B: the map sheet and the bottom bar, CHOSEN (S0-66, Sat 10 Oct 2026): S1 one white slab, P2 the card's two
// rows (the chevron in the handle row's corner), H1 fitted peek. The options generator is in
// AppData/Local/cousj-design/backups/2026-10-10-before-S0-66/tools/sheet-lab/make-board.options.mjs. The notes below are the
// options board's, kept for the record.
// Section 3, sub-section B: the map sheet and the bottom bar (Step 0, Sat 10 Oct 2026; the order A to F, A settled by S0-62).
//   node make-board.mjs -> design/canvas-src/S3-MapSheet.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided and drawn as such (S0-32; 07 §5.10, §5.1, §5.3, §5.4, §6; 05 §4.9): a full map with a three-height sheet
// (peek, half, full), a visible grabber and a 48 dp expand/collapse chevron so dragging is never required, the driver row at
// peek, the main action pinned outside the sheet in an ActionBar at every height, the camera keeping the markers in the part of
// the map the sheet leaves uncovered (05 §4.9), the attribution 8 above the sheet and 8 from the edge, the four MapControls
// (zoom in, zoom out, whole route, my location), the 48 dp floating back button (S0-62), the trip card's two-row first line
// (S0-65). Research with skeptics: wf_a6d97efd-349; critique before showing: wf_de03a619-06b (53 findings, 47 confirmed, fixed
// in this redraw; the first draft is kept in the S0-65 backup folder as sheet-lab-v1.mjs).
// Three open choices, drawn as options on M26 Trip detail (a prospect passenger, to the campus):
//   S how the sheet meets the bottom bar, P the peek's top row, H the three heights.
// The map is the map-lab render s3-m26-tall (360 x 1000, the pickup at its centre, no baked attribution): each phone pans it so
// the pickup sits in the middle of the part the sheet leaves uncovered (clamped so the map always fills the frame).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SRC = join(DESIGN, 'canvas-src', 'S3-MapSheet.src.html');
const H = Number(process.env.BOARD_H || 2385);   // the measured height (measure.sh S3-MapSheet 1840)
const W = 1840;

const NAVY = '#232C69', INK = '#1B1B21', MUTED = '#46464F', LINE = '#DCDCE6', BG = '#F6F7FB', TEAL = '#007A74', TINT = '#DFE0FF', ON_TINT = '#111A55', LEVEL2 = '#F2F2F6';
const ROBOTO = "Roboto, 'Noto Sans', Arial, sans-serif";
const SFT = "'SF Pro Text', -apple-system, system-ui, sans-serif";
// iOS 26 Liquid Glass, the regular variant (text-heavy surfaces and controls)
const GLASS = 'background: rgba(255,255,255,0.78); box-shadow: 0px 0px 0px 0.5px rgba(0,0,0,0.08), 0px 4px 16px 0px rgba(17,26,85,0.10); backdrop-filter: blur(28px) saturate(1.4)';
const SHADOW_UP = 'box-shadow: 0px -2px 14px 0px rgba(17,26,85,0.12)';

// text styles; k scales the text (1 = the default size; 1.3 = the larger-text row)
const T = (ios, k = 1) => {
  const z = (px) => Math.round(px * k * 10) / 10;
  return {
    f: ios ? SFT : ROBOTO,
    time: ios ? `font-family: ${SFT}; font-size: ${z(22)}px; line-height: ${z(28)}px; font-weight: 700; letter-spacing: -0.3px; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: ${z(22)}px; line-height: ${z(28)}px; font-weight: 500; font-variant-numeric: tabular-nums`,
    promise: ios ? `font-family: ${SFT}; font-size: ${z(15)}px; line-height: ${z(20)}px; font-weight: 600; letter-spacing: -0.2px; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: ${z(14)}px; line-height: ${z(20)}px; font-weight: 500; letter-spacing: 0.1px; font-variant-numeric: tabular-nums`,
    sec: ios ? `font-family: ${SFT}; font-size: ${z(15)}px; line-height: ${z(20)}px; letter-spacing: -0.2px` : `font-family: ${ROBOTO}; font-size: ${z(14)}px; line-height: ${z(20)}px; letter-spacing: 0.25px`,
    cap: ios ? `font-family: ${SFT}; font-size: ${z(12)}px; line-height: ${z(16)}px` : `font-family: ${ROBOTO}; font-size: ${z(12)}px; line-height: ${z(16)}px; letter-spacing: 0.4px`,
    name: ios ? `font-family: ${SFT}; font-size: ${z(17)}px; line-height: ${z(22)}px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: ${z(16)}px; line-height: ${z(24)}px; font-weight: 500; letter-spacing: 0.15px`,
    body: ios ? `font-family: ${SFT}; font-size: ${z(17)}px; line-height: ${z(22)}px; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: ${z(16)}px; line-height: ${z(24)}px; letter-spacing: 0.5px`,
    eta: ios ? `font-family: ${SFT}; font-size: ${z(15)}px; line-height: ${z(20)}px; font-weight: 600; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: ${z(14)}px; line-height: ${z(20)}px; font-weight: 500; letter-spacing: 0.1px; font-variant-numeric: tabular-nums`,
    button: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 18px; line-height: 24px; font-weight: 500`,
  };
};
const RANGE = '07:39&thinsp;–&thinsp;07:43';

// ---------- phone chrome ----------
const STATUS = (ios) => ios ? 54 : 24;
const aStatus = `<div style="position: absolute; left: 0; right: 0; top: 0; height: 24px; box-sizing: border-box; padding: 0 16px; background: linear-gradient(rgba(255,255,255,0.55), rgba(255,255,255,0)); display: flex; align-items: center; justify-content: space-between; font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; color: ${INK}"><span>7:12</span><span style="display: flex; align-items: center; gap: 4px"><i-con name="wifi" size="16" color="${INK}"></i-con><i-con name="network-strength-4" size="16" color="${INK}"></i-con><i-con name="battery" size="16" color="${INK}"></i-con></span></div>`;
const iStatus = `<div style="position: absolute; left: 0; right: 0; top: 0; height: 54px; box-sizing: border-box; padding: 0 30px 0 44px; background: linear-gradient(rgba(255,255,255,0.55), rgba(255,255,255,0)); display: flex; align-items: center; justify-content: space-between; font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; color: ${INK}"><span>9:41</span><span aria-hidden="true" style="position: absolute; left: 133px; top: 11px; width: 126px; height: 37px; border-radius: 999px; background: #000000"></span><span style="display: flex; align-items: center; gap: 5px"><i-con name="signal-cellular-3" size="17" color="${INK}"></i-con><i-con name="wifi" size="17" color="${INK}"></i-con><i-con name="battery" size="20" color="${INK}"></i-con></span></div>`;
const frame = (ios, inner) => ios
  ? `<div style="position: relative; width: 393px; height: 852px; border-radius: 48px; overflow: hidden; background: #F4F3F0; box-shadow: 0px 0px 0px 1px ${LINE}, 0px 8px 24px 0px rgba(17,26,85,0.12); flex-shrink: 0">${inner}<span aria-hidden="true" style="position: absolute; left: 129px; bottom: 8px; width: 134px; height: 5px; border-radius: 3px; background: #000000"></span></div>`
  : `<div style="position: relative; width: 360px; height: 800px; border-radius: 28px; overflow: hidden; background: #F4F3F0; box-shadow: 0px 0px 0px 1px ${LINE}, 0px 8px 24px 0px rgba(17,26,85,0.12); flex-shrink: 0">${inner}<span aria-hidden="true" style="position: absolute; left: 126px; bottom: 10px; width: 108px; height: 4px; border-radius: 2px; background: ${INK}; opacity: 0.4"></span></div>`;
// the 48 dp round back button over full-map screens on both phones (S0-62): white on Android, glass on the iPhone
const back = (ios) => ios
  ? `<span role="button" aria-label="Back" style="position: absolute; left: 16px; top: 62px; width: 48px; height: 48px; border-radius: 999px; ${GLASS}; display: flex; align-items: center; justify-content: center"><i-con name="chevron-left" size="28" color="${INK}"></i-con></span>`
  : `<span role="button" aria-label="Back" style="position: absolute; left: 16px; top: 32px; width: 48px; height: 48px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 4px 14px 0px rgba(17,26,85,0.12); display: flex; align-items: center; justify-content: center"><i-con name="arrow-left" size="24" color="${NAVY}"></i-con></span>`;
// the map: s3-m26-tall (360 x 1000, the pickup at y 500) scaled to the phone's width, panned so the pickup sits in the middle of the
// uncovered part (from the status bar to the attribution above the sheet), clamped so it always fills the frame (05 §4.9 camera)
const map = (ios, top) => {
  const w = ios ? 393 : 360, fh = ios ? 852 : 800, k = w / 360, h = Math.round(1000 * k);
  const c = (STATUS(ios) + top - 28) / 2;
  const y = Math.min(0, Math.max(fh - h, Math.round(c - 500 * k)));
  return `<img src="asset:s3-m26-tall" alt="Map in style D: the route to CST Mar Roukoz, my teal pickup pin with the chip You, 07:41" style="position: absolute; left: 0; top: ${y}px; width: ${w}px; height: ${h}px; display: block">`;
};
// live attribution in the phone's own face, 8 above the sheet and 8 from the end edge (07 §6)
const attrib = (ios, top) => `<span style="position: absolute; right: 8px; top: ${top - 28}px; height: 20px; box-sizing: border-box; padding: 2px 6px; border-radius: 4px; background: rgba(255,255,255,0.82); font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; color: ${INK}; white-space: nowrap">OpenFreeMap © OpenMapTiles Data from OpenStreetMap</span>`;
// MapControls (07 §5.3): a column of 48 dp round buttons on surface, level 2: zoom in, zoom out, the whole route, my location;
// above the attribution; hidden at full
const ctrl = (icon, label) => `<span role="button" aria-label="${label}" style="width: 48px; height: 48px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 4px 14px 0px rgba(17,26,85,0.12); display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${NAVY}"></i-con></span>`;
const controls = (top) => `<span style="position: absolute; right: 12px; top: ${top - 36 - 216}px; display: flex; flex-direction: column; gap: 8px">${ctrl('plus', 'Zoom in')}${ctrl('minus', 'Zoom out')}${ctrl('fit-to-screen-outline', 'Show the whole route')}${ctrl('crosshairs-gps', 'My location')}</span>`;

// ---------- the sheet's content ----------
// Android: Material 3's drag handle, 32 x 4 in on-surface-variant, centred in a 48 dp slot; iPhone: the system grabber
const grabber = (ios) => ios
  ? `<span aria-hidden="true" style="position: absolute; left: 50%; margin-left: -18px; top: 5px; width: 36px; height: 5px; border-radius: 999px; background: rgba(60,60,67,0.30)"></span>`
  : `<span aria-hidden="true" style="position: absolute; left: 50%; margin-left: -16px; top: 22px; width: 32px; height: 4px; border-radius: 999px; background: ${MUTED}"></span>`;
const chevron = (open = false) => `<span role="button" aria-label="${open ? 'Show less' : 'Show more'}" style="width: 48px; height: 48px; flex-shrink: 0; display: flex; align-items: center; justify-content: center"><i-con name="${open ? 'chevron-down' : 'chevron-up'}" size="24" color="${MUTED}"></i-con></span>`;
// the top of the sheet: the handle area, the peek's top row (P), then the driver row
const sheetTop = (ios, p, open, k = 1) => {
  const s = T(ios, k);
  const handleRow = (withChevron) => `<span style="height: 48px; display: flex; justify-content: flex-end; padding-right: 4px; flex-shrink: 0">${withChevron ? chevron(open) : ''}</span>`;
  const pad = 'padding-left: 16px';
  if (p === 'P2') return `${handleRow(true)}<span style="${pad}; padding-right: 16px; display: flex; flex-direction: column"><span style="display: flex; justify-content: space-between; gap: 8px; ${s.cap}; color: ${MUTED}; white-space: nowrap"><span>Pickup</span><span>Arrives by</span></span><span style="display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; column-gap: 8px"><span style="${s.time}; color: ${NAVY}; white-space: nowrap">${RANGE}</span><span style="${s.promise}; color: ${NAVY}; white-space: nowrap">07:55</span></span></span>`;
  const top = ios ? `<span style="height: 18px; flex-shrink: 0"></span>` : handleRow(false);
  if (p === 'P1') return `${top}<span style="${pad}; padding-right: 4px; min-height: 48px; display: flex; align-items: center; gap: 4px"><span style="flex-grow: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; column-gap: 8px"><span style="display: flex; align-items: baseline; gap: 6px; white-space: nowrap"><span style="${s.time}; color: ${NAVY}">${RANGE}</span><span style="${s.sec}; color: ${MUTED}">pickup</span></span><span style="${s.promise}; color: ${NAVY}; white-space: nowrap">by 07:55</span></span>${chevron(open)}</span>`;
  return `${top}<span style="${pad}; padding-right: 4px; min-height: 48px; display: flex; align-items: center; gap: 4px"><span style="flex-grow: 1; min-width: 0"><span style="${s.time}; color: ${NAVY}; white-space: nowrap">${RANGE}</span> <span style="${s.sec}; color: ${MUTED}">pickup ·</span> <span style="${s.promise}; color: ${NAVY}; white-space: nowrap">by 07:55</span></span>${chevron(open)}</span>`;
};
const driverRow = (ios, k = 1) => { const s = T(ios, k); return `<span style="display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 0 16px; margin-top: 4px">
<span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${s.f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">KH</span>
<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column"><span style="${s.name}; color: ${INK}">Karim Haddad<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="18" color="${TEAL}"></i-con></span></span><span style="${s.sec}; color: ${MUTED}">Grey Kia Picanto</span></span><i-con name="chevron-right" size="24" color="${MUTED}"></i-con>
</span>`; };
// the StopList before acceptance (07 §5.4): node, ETA, label, secondary line; place names only; the viewer's row "You"
const node = (bg, inner, ring = '') => `<span style="width: 24px; height: 24px; flex-shrink: 0; box-sizing: border-box; border-radius: 999px; background: ${bg}; ${ring} display: flex; align-items: center; justify-content: center">${inner}</span>`;
const glyph = (g) => `<i-con name="${g}" size="14" color="#FFFFFF"></i-con>`;
const stopRow = (ios, n, eta, label, sub, chip = '') => { const s = T(ios); return `<span style="display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 0 16px">${n}<span style="${s.eta}; color: ${NAVY}; width: 44px; flex-shrink: 0">${eta}</span><span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column"><span style="${s.body}; color: ${INK}">${label}</span><span style="${s.sec}; color: ${MUTED}">${sub}</span></span>${chip}</span>`; };
const youChip = `<span style="height: 24px; padding: 0 8px; border-radius: 999px; background: #E8FAF7; color: ${TEAL}; font-family: ${ROBOTO}; font-size: 12px; font-weight: 500; display: flex; align-items: center">You</span>`;
const divider = `<span style="display: block; height: 1px; background: #ECECF2; margin: 4px 16px"></span>`;
const halfContent = (ios) => { const s = T(ios); return `${divider}
${stopRow(ios, node(NAVY, glyph('car')), '07:25', 'Departure', 'Achrafieh, Sassine')}
${stopRow(ios, node('#FFFFFF', `<span style="font-family: ${ROBOTO}; font-size: 12px; font-weight: 700; color: ${NAVY}">2</span>`, `border: 2px solid ${NAVY};`), '07:33', 'Pickup', 'Mar Mikhael')}
${stopRow(ios, node(TEAL, glyph('account')), '07:41', 'You', 'Pickup · Gemmayzeh, near the stairs', youChip)}
${stopRow(ios, node(NAVY, glyph('school')), '07:52', 'CST Mar Roukoz', 'The campus')}
<span style="display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 16px"><i-con name="clock-check-outline" size="24" color="${NAVY}"></i-con><span style="${s.body}; color: ${INK}">Promise: at CST Mar Roukoz by 07:55</span></span>
${divider}<span style="display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 16px"><i-con name="seat-passenger" size="24" color="${MUTED}"></i-con><span style="${s.body}; color: ${INK}">1 rider booked · 2 seats left</span></span>`; };
const fullContent = (ios) => { const s = T(ios); return `${divider}
<span style="display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 0 16px"><i-con name="shield-check-outline" size="24" color="${MUTED}"></i-con><span style="display: flex; flex-direction: column"><span style="${s.body}; color: ${INK}">Reliability</span><span style="${s.sec}; color: ${MUTED}">0 late cancellations · 1 no-show · 0 late arrivals</span></span></span>
${divider}<span style="display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 16px"><i-con name="flag-outline" size="24" color="${TEAL}"></i-con><span style="${s.body}; color: ${TEAL}">Report trip</span></span>`; };

// ---------- the bottom bar (S) ----------
const BAR = (ios) => ios ? 102 : 104;   // 12 + 56 + 12 + the 24 dp gesture area on Android; 12 + 56 + the 34 pt home indicator on the iPhone
const FLOAT = (ios) => ios ? 34 + 56 + 8 : 24 + 56 + 8;   // S3: the floating button's bottom inset, its height and the 8 gap
const button = (ios) => { const s = T(ios); return `<span style="height: 56px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; gap: 8px; ${s.button}"><i-con name="seat-passenger" size="18" color="#FFFFFF"></i-con>Request a seat</span>`; };
const bar = (ios, sOpt, floatingNow) => {
  if (sOpt === 'S3' && floatingNow) return `<div style="position: absolute; left: 16px; right: 16px; bottom: 34px; border-radius: 999px; box-shadow: 0px 4px 16px 0px rgba(17,26,85,0.20)">${button(ios)}</div>`;
  const bg = sOpt === 'S2' ? `background: ${LEVEL2}` : `background: #FFFFFF; border-top: 1px solid ${LINE}`;
  return `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; ${bg}">${button(ios)}</div>`;
};

// ---------- the phone: M26 Trip detail, a prospect passenger to the campus ----------
// level: 'peek' | 'half' | 'full'; top: the sheet's top edge (px from the phone's top)
const phone = (ios, { s = 'S1', p = 'P2', level = 'peek', top }) => {
  const floating = s === 'S3' && level !== 'full';
  const r = ios ? 34 : 28;
  const sheetStyle = floating
    ? `left: 8px; right: 8px; top: ${top}px; bottom: ${FLOAT(ios)}px; border-radius: 32px; ${GLASS}`
    : `left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}`;
  const content = `${grabber(ios)}<div style="display: flex; flex-direction: column">${sheetTop(ios, p, level !== 'peek')}${driverRow(ios)}${halfContent(ios)}${fullContent(ios)}</div>`;
  return frame(ios, `${map(ios, top)}${ios ? iStatus : aStatus}${back(ios)}${level === 'full' ? '' : controls(top)}${attrib(ios, top)}
<div style="position: absolute; ${sheetStyle}; overflow: hidden">${content}</div>
${bar(ios, s === 'S3' && !floating ? 'S1' : s, floating)}`);
};
// the sheet's height at peek, as drawn (the content fits: handle area, top row, driver row, bottom padding)
// Android: the 48 handle row + the top row (P1/P3 48; P2 16 + 28) + 4 + the 56 driver row; iPhone: 18 (P2: the 48 chevron row) + the same
const PEEK = { a: { P1: 156, P2: 152, P3: 156 }, i: { P1: 126, P2: 152, P3: 126 } };
const peekTop = (ios, p = 'P2', s = 'S1') => (ios ? 852 : 800) - (s === 'S3' ? FLOAT(ios) : BAR(ios)) - PEEK[ios ? 'i' : 'a'][p];

// the sheet's top part only (for P), cropped under the driver row; k scales the text
const sheetCrop = (ios, p, k = 1) => `<div style="position: relative; width: ${ios ? 393 : 360}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; overflow: hidden; background: #FFFFFF; box-shadow: 0px 0px 0px 1px ${LINE}; padding-bottom: 8px">${grabber(ios)}<div style="display: flex; flex-direction: column">${sheetTop(ios, p, false, k)}${driverRow(ios, k)}</div></div>`;

const S_OPTS = [
  { key: 'S1', name: 'One white slab', rec: true, says: `The sheet and the bottom bar are the same white, with a 1 dp line between them; the sheet's content scrolls under the bar. The bar is 12 + 56 + 12 + the 24 dp gesture area on Android (104), 12 + 56 + the 34 pt home indicator on the iPhone (102). As the Colour board drew Trip detail in section 2, and as Bolt's ride sheet ends in a white footer. It amends 07 §5.1, which calls the bar "sticky, elevation.level2". On the iPhone an opaque sheet at peek and half is our own sheet (the library we use, @gorhom/bottom-sheet, draws it on both phones), not iOS 26's floating glass sheet (S3).` },
  { key: 'S2', name: 'A grey bar under the sheet', says: `The bar takes the level-2 tone (#F2F2F6, the Android navigation bar's tone since S0-62) under the white sheet, with no line and no shadow: two layers, the bar reading as the phone's own bottom. This is 07 §5.1's "elevation.level2" in the S0-62 way (07 §3.6's level 2 adds a 3 dp shadow), and Material 3's bottom app bar uses the same container tone, so on Android it is the platform's own reading. Same heights as S1; on the iPhone the same cost as S1.` },
  { key: 'S3', name: 'A floating glass sheet (iPhone only)', says: `Our proposal in the iOS 26 manner, for the iPhone only (Android takes S1 or S2 on its own): at peek and half the sheet floats in Liquid Glass, rounded on all corners, inset 8 from the sides (our number; Apple gives none), and the button floats under it with no bar; at full the sheet becomes opaque and meets the edges, with the button on a bar. It is not Apple's own pattern: iOS 26's partial sheet reaches the bottom with its corners nesting in the display's, and Apple shows no button under a floating sheet; we lift the sheet to keep the action outside it (S0-32). The library would build the glass and the change at full by hand (its detached mode and bottom inset). At half the glass covers more of the map and holds the route list.` },
];
const P_OPTS = [
  { key: 'P1', name: 'Times at both ends', says: `As the Colour board drew it in section 2: "07:39 – 07:43 pickup" at the start, "by 07:55" at the end, the chevron at the end of the same row. One row, so the peek is the shortest on the iPhone (126).` },
  { key: 'P2', name: 'The card\'s two rows', rec: true, says: `The trip card's first line as S0-65 decided: "Pickup" and "Arrives by" over the range and 07:55, so the sheet repeats the card the passenger just tapped. The chevron moves to the sheet's top corner, in the handle's row, where it sits on all five map screens whatever their first row; the times get the sheet's full width, so they hold at larger text. On Android the peek is no taller (Material's handle row is 48 anyway: 152 against 156); on the iPhone it is 26 taller (152 against 126).` },
  { key: 'P3', name: 'One line, as 05 writes it', says: `"07:39 – 07:43 pickup · by 07:55" in one run at the start, the chevron at the end. A different form from the card, and the first to wrap at larger text.` },
];
const H_OPTS = [
  { key: 'H1', name: 'Fitted peek', rec: true, levels: [null, 400, 120], says: `Peek fits its content exactly, ending under the driver row (152 dp on Android, 152 pt on the iPhone with P2). Half puts the sheet's top at the middle of the screen (Android 400, iPhone 426). Full stops under the back button and the attribution (Android 120, iPhone 150). The map pans so the pickup stays in the part left uncovered (05 §4.9), and the map buttons hide at full. A booked passenger's peek adds the ride status line from an hour before (S0-58), so the fitted peek grows by that row, and by more at larger text.` },
  { key: 'H2', name: 'Taller peek (the S0-32 drafts)', levels: [490, 300, 176], says: `The heights of the S0-32 drafts over the 104 dp bar (Android): peek 206 (the top row, the driver row and the start of the route list), half 396, full 520. More of the trip at a glance, less map at peek; at full a taller strip of map stays visible. The iPhone takes the same proportions.` },
];
const LEVELS = ['peek', 'half', 'full'];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}</div>`;
const card = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 520) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${label(l)}${inner}</div>`;

const sRow = (o) => card(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">
${o.key === 'S3'
    ? `${col('iPhone · peek', phone(true, { s: 'S3', top: peekTop(true, 'P2', 'S3') }))}${col('iPhone · half', phone(true, { s: 'S3', level: 'half', top: 426 }))}${col('iPhone · full', phone(true, { s: 'S3', level: 'full', top: 150 }))}`
    : `${col('Android · peek', phone(false, { s: o.key, top: peekTop(false, 'P2', o.key) }))}${col('iPhone · peek', phone(true, { s: o.key, top: peekTop(true, 'P2', o.key) }))}`}
${says(o.says, o.key === 'S3' ? 400 : 640)}</div>`);
const pRow = (o) => card(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', sheetCrop(false, o.key))}${col('iPhone', sheetCrop(true, o.key))}${says(o.says, 620)}</div>`);
const pLarge = card(`<div style="display: flex; align-items: center; gap: 12px"><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">At larger text: 130 %, Android</h3></div>
<div style="display: flex; gap: 32px; align-items: flex-start">${P_OPTS.map((o) => col(o.key, sheetCrop(false, o.key, 1.3))).join('')}</div>
${says(`The same three at 130 % text (every text 1.3 times; Android 14 grows large text a little less, so this is the harsher case). P1's "by 07:55" no longer fits beside the range and drops to a second line; P3's run wraps; P2's two rows still hold, since the chevron left the row. The iPhone's larger sizes behave the same way.`, 1400)}`);
const hRow = (o) => card(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">
${LEVELS.map((lv, i) => col(`Android · ${lv}`, phone(false, { s: 'S1', level: lv, top: o.levels[i] ?? peekTop(false, 'P2', 'S1') }))).join('\n')}
${says(o.says, 520)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ map sheet</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 3 of 13 · Shell and components · B: the map sheet and the bottom bar</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">The sheet over every map</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided and drawn as such (S0-32): a full map with a sheet at three heights (peek, half, full), a grabber and an expand chevron so dragging is never needed, the driver row at peek, the main action pinned under the sheet at every height, and the map keeping your pickup in view above the sheet. Used on Trip detail (M26, drawn here as a passenger looking at a trip), Search results, Find passengers, Trip day and the Pin picker. Chosen: one white slab for the sheet and the bottom bar (S1), the trip card's two rows at the top of the peek with the chevron in the sheet's top corner (P2), and a fitted peek (H1).</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Sat 10 Oct 2026 · S0-66</span></span>
</header>
${h2('Trip detail (M26) as chosen: S1, P2, H1', 'A passenger looking at a trip to the campus, at the three heights')}
${card(`<div style="display: flex; gap: 32px; align-items: flex-start">
${LEVELS.map((lv, i) => col(`Android · ${lv}`, phone(false, { s: 'S1', level: lv, top: [peekTop(false, 'P2', 'S1'), 400, 120][i] }))).join('')}
<div style="display: flex; flex-direction: column; gap: 16px; max-width: 520px">
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="font-weight: 600">One white slab (S1):</b> the sheet and the bottom bar are the same white, with a 1 dp line (#DCDCE6) between them; the sheet's content scrolls under the bar. The bar: 12 + the 56 dp button + 12 + the 24 dp gesture area on Android (104), 12 + 56 + the 34 pt home indicator on the iPhone (102). It amends 07 §5.1's "elevation.level2" bar.</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="font-weight: 600">The card's two rows (P2):</b> the peek opens with the trip card's first line (S0-65), "Pickup" and "Arrives by" over the range and 07:55; the chevron sits in the handle's row, in the sheet's top corner, on all five map screens; Android keeps Material's 48 dp handle row (the handle 32 × 4), the iPhone the system grabber.</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="font-weight: 600">Fitted peek (H1):</b> peek ends under the driver row (152 on both phones); half puts the sheet's top at the middle of the screen (Android 400, iPhone 426); full stops under the back button and the attribution (Android 120, iPhone 150). The map pans so the pickup stays in the part left uncovered (05 §4.9); the map buttons hide at full.</p>
</div>
</div>
<div style="display: flex; gap: 32px; align-items: flex-start">
${LEVELS.map((lv, i) => col(`iPhone · ${lv}`, phone(true, { s: 'S1', level: lv, top: [peekTop(true, 'P2', 'S1'), 426, 150][i] }))).join('')}
</div>`)}
<p style="margin: 0; max-width: 1600px; font-size: 13px; line-height: 19px; color: ${MUTED}">Not chosen: S2 a grey level-2 bar under the sheet, S3 a floating glass sheet on the iPhone; P1 the times at both ends of one row, P3 one line; H2 the taller peek of the S0-32 drafts (206 / 396 / 520). Research with each claim checked: workflow wf_a6d97efd-349; critique before showing: wf_de03a619-06b (53 findings, 47 confirmed and fixed).</p>
<p style="margin: 0; max-width: 1600px; font-size: 13px; line-height: 19px; color: ${MUTED}">Already decided, drawn for checking: the 48 dp round back button over the map on both phones (white on Android, glass on the iPhone, S0-62); Material's drag handle on Android (32 × 4 in its 48 dp row) and the iPhone's system grabber; the 48 dp chevron (its visible label and accessible name are to settle: 05 gives "Show more" / "Show less" with the names "Expand details" / "Collapse details", 07 only "Show more"); the attribution 8 above the sheet and 8 from the edge, in the phone's own face, moving with the sheet; the four map buttons (07 §5.3: zoom in, zoom out, the whole route, my location; zoom is the one-finger alternative to pinching) above the attribution, hidden at full; the stop list as 07 §5.4 draws it before a request is accepted (place names only; "You" on the viewer's stop; the promise row); the navy 56 dp button, one per screen, labelled "Request a seat" as 05 writes it for M26 (the S0-60 button board wrote "Request seat"; to settle). Open, not on this board: where M26's date and campus and its banners go now that map screens have no top bar, and Emergency's place (section 9). Map: the map-lab render s3-m26-tall, panned per height; the attribution is drawn as text.</p>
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
