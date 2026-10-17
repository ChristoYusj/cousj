// Shared phone drawing for the Step 0 boards: Android 360 x 800 and iPhone 393 x 852 with the decided chrome, and the map
// screen as S0-66 settled it (S1 one white slab, P2 the card's two rows with the chevron in the handle row, H1 fitted peek).
// Extracted Sat 10 Oct 2026 from tools/sheet-lab/make-board.mjs (built by a script; the sheet-lab board keeps its own copy).
// Hooks: phone(ios, { head, mapOverlay, overlay, label, icon, controlsOn }).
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
const sheetTop = (ios, p, open, k = 1, head = '') => {
  const s = T(ios, k);
  const handleRow = (withChevron) => `<span style="height: 48px; display: flex; justify-content: flex-end; padding-right: 4px; flex-shrink: 0">${withChevron ? chevron(open) : ''}</span>`;
  const pad = 'padding-left: 16px';
  if (p === 'P2') return `${handleRow(true)}${head}<span style="${pad}; padding-right: 16px; display: flex; flex-direction: column"><span style="display: flex; justify-content: space-between; gap: 8px; ${s.cap}; color: ${MUTED}; white-space: nowrap"><span>Pickup</span><span>Arrives by</span></span><span style="display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; column-gap: 8px"><span style="${s.time}; color: ${NAVY}; white-space: nowrap">${RANGE}</span><span style="${s.promise}; color: ${NAVY}; white-space: nowrap">07:55</span></span></span>`;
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
const button = (ios, lab = 'Request a seat', ic = 'seat-passenger') => { const s = T(ios); return `<span style="height: 56px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; gap: 8px; ${s.button}"><i-con name="${ic}" size="18" color="#FFFFFF"></i-con>${lab}</span>`; };
const bar = (ios, sOpt, floatingNow, lab, ic) => {
  if (sOpt === 'S3' && floatingNow) return `<div style="position: absolute; left: 16px; right: 16px; bottom: 34px; border-radius: 999px; box-shadow: 0px 4px 16px 0px rgba(17,26,85,0.20)">${button(ios, lab, ic)}</div>`;
  const bg = sOpt === 'S2' ? `background: ${LEVEL2}` : `background: #FFFFFF; border-top: 1px solid ${LINE}`;
  return `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; ${bg}">${button(ios, lab, ic)}</div>`;
};

// ---------- the phone: M26 Trip detail, a prospect passenger to the campus ----------
// level: 'peek' | 'half' | 'full'; top: the sheet's top edge (px from the phone's top)
const phone = (ios, { s = 'S1', p = 'P2', level = 'peek', top, head = '', mapOverlay = '', overlay = '', label = 'Request a seat', icon = 'seat-passenger', controlsOn = true }) => {
  const floating = s === 'S3' && level !== 'full';
  const r = ios ? 34 : 28;
  const sheetStyle = floating
    ? `left: 8px; right: 8px; top: ${top}px; bottom: ${FLOAT(ios)}px; border-radius: 32px; ${GLASS}`
    : `left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}`;
  const content = `${grabber(ios)}<div style="display: flex; flex-direction: column">${sheetTop(ios, p, level !== 'peek', 1, head)}${driverRow(ios)}${halfContent(ios)}${fullContent(ios)}</div>`;
  return frame(ios, `${map(ios, top)}${ios ? iStatus : aStatus}${back(ios)}${level === 'full' || !controlsOn ? '' : controls(top)}${attrib(ios, top)}${mapOverlay}
<div style="position: absolute; ${sheetStyle}; overflow: hidden">${content}</div>
${bar(ios, s === 'S3' && !floating ? 'S1' : s, floating, label, icon)}${overlay}`);
};
// the sheet's height at peek, as drawn (the content fits: handle area, top row, driver row, bottom padding)
// Android: the 48 handle row + the top row (P1/P3 48; P2 16 + 28) + 4 + the 56 driver row; iPhone: 18 (P2: the 48 chevron row) + the same
const PEEK = { a: { P1: 156, P2: 152, P3: 156 }, i: { P1: 126, P2: 152, P3: 126 } };
const peekTop = (ios, p = 'P2', s = 'S1') => (ios ? 852 : 800) - (s === 'S3' ? FLOAT(ios) : BAR(ios)) - PEEK[ios ? 'i' : 'a'][p];

export { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, LEVEL2, ROBOTO, SFT, GLASS, SHADOW_UP, T, RANGE, STATUS, aStatus, iStatus, frame, back, map, attrib, controls, grabber, chevron, sheetTop, driverRow, stopRow, node, glyph, youChip, divider, halfContent, fullContent, BAR, FLOAT, button, bar, phone, PEEK, peekTop };
