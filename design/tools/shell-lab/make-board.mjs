// Section 3, sub-section A: tab bar and top bars, CHOSEN (S0-62, Fri 9 Oct 2026): T2 a large title on the four tab screens
// with a top bar, B2 red count badges (#BA1A1A on both phones), H3 no "by USJ" mark on Home (the options generator is in
// AppData/Local/cousj-design/backups/2026-10-09-before-S0-62/tools/shell-lab/make-board.options.mjs). The notes below are the
// options board's, kept for the record.
// Amended Fri 9 Oct 2026 (S0-63): tripCard draws the trip card as amended on S3-CardDetails: a thin space (&thinsp;, U+2009)
// on each side of the dash in the pickup range, kept on one line, and the seats chip at the end of the driver row (the name
// block takes the rest of the row, the check kept with the last word; the chip 8 after it and 12 before the chevron).
// Amended Sat 10 Oct 2026 (S0-64): tripCard draws the first line as chosen on S3-CardArrival (A1, tools/arrival-lab): the
// promise "by 07:55" becomes the time 07:55 under a small "Arrives by" (the caption role: iOS Caption 1 12/16, Android
// bodySmall 12/16 with 0.4 tracking; the secondary grey #46464F), right-aligned above the time; the time keeps its role and
// navy, and its baseline stays on the range's (last baseline), so the label sits above the line.
// Amended Sat 10 Oct 2026 (S0-65): tripCard draws the first line as chosen on S3-ArrivalFit (F3, tools/arrivalfit-lab firstLine
// 'F3'): two rows, a label row ("Pickup" at the start, "Arrives by" at the end, both in the caption role, #46464F) over the
// range and the time on one baseline; the word "pickup" after the range is gone (it is the "Pickup" label above).
// Section 3, sub-section A: tab bar and top bars (Step 0, Fri 9 Oct 2026; the student chose the order A to F):
//   node make-board.mjs -> design/canvas-src/S3-Shell.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided and drawn as such: native chrome per platform (S0-22: the Material navigation bar on Android, iOS 26's
// floating Liquid Glass tab bar and glass bar buttons on the iPhone), five tabs Home · Trips · Requests · Chats · Profile
// with labels always visible (05 §3.3), outline icons that fill when active (07 §4 tab.*), navy for the active state and
// grey for the rest (S0-52, research §6), count badges on Trips, Requests and Chats and on Home's bell (05 §3.3, 07 §5.7),
// the 48 dp round back button over full-map screens (07 §5.12). Three open choices, drawn as options: T the title on the
// four tab screens with a top bar (small bar / large title; Home has none, 05 §3.3), B the count badge colour (navy / red;
// S0-58 made the live dot "the one red that is not an error"), H the Home "by USJ" mark (07 OQ-UI-12: logo / words / none).
// Revised after the critique wf_f1b32aca-82e (28 findings confirmed): iOS 26 glass bar buttons, the Android gesture inset,
// M3's 64 x 32 indicator and level-2 bar, white app bars, the S0-58 card rows, badge sizes, the logo's clear space.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { plainLogoSvg } from '../logo-lab/full.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SRC = join(DESIGN, 'canvas-src', 'S3-Shell.src.html');
const H = Number(process.env.BOARD_H || 2222);   // the measured height (measure.sh S3-Shell 1840; 2203 until the S0-64 caption)
const W = 1840;

const NAVY = '#232C69', INK = '#1B1B21', MUTED = '#46464F', LINE = '#DCDCE6', BG = '#F6F7FB', TEAL = '#007A74', TINT = '#DFE0FF', ON_TINT = '#111A55', RED = '#BA1A1A', OUTLINE = '#767680', LEVEL2 = '#F2F2F6';
const ROBOTO = "Roboto, 'Noto Sans', Arial, sans-serif";
const SFT = "'SF Pro Text', -apple-system, system-ui, sans-serif";
const SFD = "'SF Pro Display', 'SF Pro Text', -apple-system, system-ui, sans-serif";
// iOS 26 Liquid Glass, as the tab bar and the bar buttons draw it
const GLASS = 'background: rgba(255,255,255,0.78); box-shadow: 0px 0px 0px 0.5px rgba(0,0,0,0.08), 0px 4px 16px 0px rgba(0,0,0,0.10); backdrop-filter: blur(12px)';

// ---------- shared content: the Trips tab (M12), Upcoming; two planned trips (S0-58: no status line before trip day) ----------
const TABS = [['Home', 'home-outline', 'home'], ['Trips', 'calendar-outline', 'calendar'], ['Requests', 'inbox-outline', 'inbox'], ['Chats', 'message-text-outline', 'message-text'], ['Profile', 'account-circle-outline', 'account-circle']];
const BADGE = { Requests: 2, Chats: 1 };                 // section 1: on Trips, nothing needs a decision
const BADGE_ALL = { Trips: 1, Requests: 2, Chats: 1 };   // section 2: every badged tab (05 §3.3)

const tripCard = (ios) => {
  const f = ios ? SFT : ROBOTO;
  const time = ios ? `font-family: ${SFT}; font-size: 22px; line-height: 28px; font-weight: 700; letter-spacing: -0.3px; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: 22px; line-height: 28px; font-weight: 500; font-variant-numeric: tabular-nums`;
  const name = ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px`;
  const promise = ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; font-weight: 600; letter-spacing: -0.2px; font-variant-numeric: tabular-nums` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px; font-variant-numeric: tabular-nums`;
  // the labels "Arrives by" (S0-64) and "Pickup" (S0-65): the caption role, as tools/arrivalfit-lab draws them (F3)
  const cap = ios ? `font-family: ${SFT}; font-size: 12px; line-height: 16px; letter-spacing: 0px` : `font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; letter-spacing: 0.4px`;
  return `<div style="border-radius: 16px; background: #FFFFFF; box-sizing: border-box; padding: 14px 14px 8px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08)">
<span style="display: flex; flex-direction: column"><span style="display: flex; justify-content: space-between; gap: 8px; ${cap}; color: ${MUTED}; white-space: nowrap"><span>Pickup</span><span>Arrives by</span></span><span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px"><span style="${time}; color: ${NAVY}; white-space: nowrap">07:39&thinsp;–&thinsp;07:43</span><span style="${promise}; color: ${NAVY}; white-space: nowrap">07:55</span></span></span>
<span style="display: flex; align-items: center; gap: 12px; min-height: 48px; border-top: 1px solid #ECECF2; padding-top: 4px">
<span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">KH</span>
<span style="flex-grow: 1; min-width: 0; display: flex; align-items: center; column-gap: 8px; ${name}; color: ${INK}"><span style="flex-grow: 1; min-width: 0">Karim <span style="white-space: nowrap">Haddad<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="18" color="${TEAL}"></i-con></span></span></span><span style="display: flex; align-items: center; gap: 4px; flex-shrink: 0; min-height: 24px; box-sizing: border-box; padding: 3px 10px 3px 8px; border-radius: 999px; background: #E8FAF7; color: ${TEAL}; font-family: ${f}; font-size: 12px; line-height: 16px; font-weight: ${ios ? 600 : 500}; letter-spacing: ${ios ? 0 : 0.5}px"><i-con name="seat-passenger" size="18" color="${TEAL}"></i-con><span>2 left</span></span></span>
<i-con name="chevron-right" size="24" color="${MUTED}"></i-con>
</span>
</div>`;
};
const segmented = (ios) => ios
  ? `<div style="height: 32px; box-sizing: border-box; padding: 2px; border-radius: 9px; background: rgba(118,118,128,0.12); display: grid; grid-template-columns: 1fr 1fr; font-family: ${SFT}; font-size: 13px; line-height: 18px; letter-spacing: -0.1px"><span style="border-radius: 7px; background: #FFFFFF; box-shadow: 0px 3px 8px rgba(0,0,0,0.12); display: flex; align-items: center; justify-content: center; font-weight: 600; color: ${INK}">Upcoming</span><span style="display: flex; align-items: center; justify-content: center; color: ${INK}">Past</span></div>`
  : `<div style="display: grid; grid-template-columns: 1fr 1fr; height: 40px; box-sizing: border-box; border: 1px solid ${OUTLINE}; border-radius: 999px; overflow: hidden; font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px"><span style="display: flex; align-items: center; justify-content: center; gap: 8px; background: ${TINT}; color: ${ON_TINT}"><i-con name="check" size="18" color="${ON_TINT}"></i-con>Upcoming</span><span style="display: flex; align-items: center; justify-content: center; border-left: 1px solid ${OUTLINE}; color: ${INK}">Past</span></div>`;
const dayLabel = (ios, t) => `<span style="${ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; font-weight: 600; letter-spacing: -0.2px` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px`}; color: ${NAVY}">${t}</span>`;
const tripsContent = (ios) => `${segmented(ios)}
${dayLabel(ios, 'Mon 12 Oct · to CST Mar Roukoz')}
${tripCard(ios)}
${dayLabel(ios, 'Wed 14 Oct · to CST Mar Roukoz')}
${tripCard(ios)}`;

// ---------- badges (07 §5.7 CountBadge; the chip role, 12) ----------
const badge = (n, color, ios, pos = ios ? { top: -4, left: 17 } : { top: 2, left: 32 }) => `<span aria-hidden="true" style="position: absolute; top: ${pos.top}px; left: ${pos.left}px; min-width: ${ios ? 18 : 16}px; height: ${ios ? 18 : 16}px; box-sizing: border-box; padding: 0 4px; border-radius: 999px; background: ${color}; color: #FFFFFF; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: ${ios ? 18 : 16}px; font-weight: ${ios ? 600 : 500}; text-align: center; font-variant-numeric: tabular-nums">${n}</span>`;

// ---------- Android chrome ----------
const aStatus = `<div style="height: 24px; box-sizing: border-box; padding: 0 16px; display: flex; align-items: center; justify-content: space-between; font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; color: ${INK}"><span>7:12</span><span style="display: flex; align-items: center; gap: 4px"><i-con name="wifi" size="16" color="${INK}"></i-con><i-con name="network-strength-4" size="16" color="${INK}"></i-con><i-con name="battery" size="16" color="${INK}"></i-con></span></div>`;
const aIconBtn = (icon, label, color = MUTED) => `<span role="button" aria-label="${label}" style="width: 48px; height: 48px; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${color}"></i-con></span>`;
// the app bars are `surface` white with navy titles (07 §3.2.6, §5.12); Paper's Appbar.Header paints the status inset too
const aSmallBar = (title) => `<div style="height: 64px; box-sizing: border-box; padding: 0 4px 0 16px; display: flex; align-items: center; justify-content: space-between"><span style="font-family: ${ROBOTO}; font-size: 22px; line-height: 28px; font-weight: 400; color: ${NAVY}">${title}</span>${aIconBtn('bell-outline', 'Notifications')}</div>`;
const aMediumBar = (title) => `<div style="height: 112px; box-sizing: border-box; padding: 0 4px 0 16px; display: flex; flex-direction: column"><div style="height: 64px; display: flex; align-items: center; justify-content: flex-end">${aIconBtn('bell-outline', 'Notifications')}</div><span style="font-family: ${ROBOTO}; font-size: 24px; line-height: 32px; font-weight: 400; color: ${NAVY}">${title}</span></div>`;   // M3 medium top app bar: headlineSmall
// the Material navigation bar: 80 dp, a 64 x 32 active indicator, labelMedium 12/16 500, level 2 (#F2F2F6) with no shadow (S0-62), and below
// it the 24 dp gesture area of an edge-to-edge app (SDK 36)
const aNav = (active, badgeColor, badges = BADGE, inset = 24) => `<nav aria-label="Main" style="position: absolute; left: 0; right: 0; bottom: 0; height: ${80 + inset}px; box-sizing: border-box; padding: 12px 0 ${16 + inset}px; background: ${LEVEL2}; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr))">
${TABS.map(([t, off, on]) => { const a = t === active; return `<span style="display: flex; flex-direction: column; align-items: center; gap: 4px; color: ${a ? ON_TINT : MUTED}"><span style="position: relative; width: 64px; height: 32px; border-radius: 999px; ${a ? `background: ${TINT}; ` : ''}display: flex; align-items: center; justify-content: center"><i-con name="${a ? on : off}" size="24" color="${a ? ON_TINT : MUTED}"></i-con>${badges[t] ? badge(badges[t], badgeColor, false) : ''}</span><span style="font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: 0.5px">${t}</span></span>`; }).join('')}
${inset ? `<span aria-hidden="true" style="position: absolute; left: 126px; bottom: 10px; width: 108px; height: 4px; border-radius: 2px; background: ${INK}; opacity: 0.4"></span>` : ''}
</nav>`;
const androidPhone = (inner, o = {}) => `<div style="position: relative; width: 360px; height: ${o.h || 800}px; border-radius: 28px; overflow: hidden; background: ${BG}; box-shadow: 0px 0px 0px 1px ${LINE}, 0px 8px 24px 0px rgba(17,26,85,0.12); flex-shrink: 0">${inner}</div>`;

// ---------- iPhone chrome (iOS 26: Liquid Glass bars) ----------
const iStatus = `<div style="position: relative; height: 54px; box-sizing: border-box; padding: 0 30px 0 44px; display: flex; align-items: center; justify-content: space-between; font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; color: ${INK}"><span>9:41</span><span aria-hidden="true" style="position: absolute; left: 133px; top: 11px; width: 126px; height: 37px; border-radius: 999px; background: #000000"></span><span style="display: flex; align-items: center; gap: 5px"><i-con name="signal-cellular-3" size="17" color="${INK}"></i-con><i-con name="wifi" size="17" color="${INK}"></i-con><i-con name="battery" size="20" color="${INK}"></i-con></span></div>`;
// bar buttons sit in glass circles, monochrome by default (iOS 26)
const iGlassBtn = (icon, label, size = 24) => `<span role="button" aria-label="${label}" style="width: 44px; height: 44px; border-radius: 999px; ${GLASS}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="${size}" color="${INK}"></i-con></span>`;
const iInlineBar = (title) => `<div style="position: relative; height: 52px; box-sizing: border-box; padding: 0 16px; display: flex; align-items: center; justify-content: flex-end"><span style="position: absolute; left: 0; right: 0; text-align: center; font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px; color: ${INK}">${title}</span>${iGlassBtn('bell-outline', 'Notifications')}</div>`;
const iLargeBar = (title) => `<div style="height: 104px; box-sizing: border-box; padding: 0 16px; display: flex; flex-direction: column"><div style="height: 52px; display: flex; align-items: center; justify-content: flex-end">${iGlassBtn('bell-outline', 'Notifications')}</div><span style="font-family: ${SFD}; font-size: 34px; line-height: 41px; font-weight: 700; letter-spacing: 0.4px; color: ${INK}">${title}</span></div>`;
const iTabBar = (active, badgeColor, badges = BADGE) => `<nav aria-label="Main" style="position: absolute; left: 21px; right: 21px; bottom: 25px; height: 62px; box-sizing: border-box; padding: 4px; border-radius: 999px; ${GLASS}; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr))">
${TABS.map(([t, off, on]) => { const a = t === active; return `<span style="border-radius: 999px; ${a ? 'background: rgba(118,118,128,0.14); ' : ''}display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; color: ${a ? NAVY : INK}"><span style="position: relative; display: flex"><i-con name="${a ? on : off}" size="24" color="${a ? NAVY : INK}"></i-con>${badges[t] ? badge(badges[t], badgeColor, true) : ''}</span><span style="font-family: ${SFT}; font-size: 11px; line-height: 13px; font-weight: 400; letter-spacing: 0.06px">${t}</span></span>`; }).join('')}
</nav>`;
const iPhone = (inner, o = {}) => `<div style="position: relative; width: 393px; height: ${o.h || 852}px; border-radius: 48px; overflow: hidden; background: ${BG}; box-shadow: 0px 0px 0px 1px ${LINE}, 0px 8px 24px 0px rgba(17,26,85,0.12); flex-shrink: 0">${inner}${o.h ? '' : `<span aria-hidden="true" style="position: absolute; left: 129px; bottom: 8px; width: 134px; height: 5px; border-radius: 3px; background: #000000"></span>`}</div>`;

// ---------- T: the title on the four tab screens with a top bar ----------
const tripsAndroid = (bar, badgeColor = NAVY) => androidPhone(`<div style="background: #FFFFFF">${aStatus}${bar}</div><div style="padding: 8px 16px 0; display: flex; flex-direction: column; gap: 10px">${tripsContent(false)}</div>${aNav('Trips', badgeColor)}`);
const tripsIos = (bar, badgeColor = NAVY) => iPhone(`${iStatus}${bar}<div style="padding: 8px 16px 0; display: flex; flex-direction: column; gap: 10px">${tripsContent(true)}</div>${iTabBar('Trips', badgeColor)}`);
const TITLE_OPTS = [
  { key: 'T1', name: 'Small bar everywhere', a: tripsAndroid(aSmallBar('Trips')), i: tripsIos(iInlineBar('Trips')),
    says: 'Today\'s spec: Android\'s small top bar (22) and the iPhone\'s centred title (17). The most room for the trips; every screen looks the same, so the tab screens and the pages under them read alike.' },
  { key: 'T2', name: 'Large title on the tab screens', rec: true, a: tripsAndroid(aMediumBar('Trips')), i: tripsIos(iLargeBar('Trips')),
    says: 'The four tab screens with a top bar (Trips, Requests, Chats, Profile; Home keeps its row over the map, 05 §3.3) open with a big title (Android 24 in Material\'s medium top bar, iPhone 34, Apple\'s Large Title), as Apple and Material suggest for top-level screens; pages under them keep the small bar. The list starts 48 dp lower on Android and 52 pt lower on the iPhone until you scroll; on scroll the title shrinks into the bar.' },
];

// ---------- B: the count badge colour ----------
const BADGE_OPTS = [
  { key: 'B1', name: 'Navy badges', color: NAVY, rec: true, says: 'The brand navy with white numbers (12.84:1): calm, and red stays for errors, cancellations, Emergency and the live dot (S0-58). Shape and number carry the meaning.' },
  { key: 'B2', name: 'Red badges', color: RED, says: 'Material\'s error red #BA1A1A on both phones, white numbers 6.46:1 (Apple\'s own badge red gives only 3.57:1, so the iPhone would be set to #BA1A1A too). The loudest, but a second non-error red next to the live dot, which S0-58 made the only one.' },
];
const navStrip = (color) => `<div style="position: relative; width: 360px; height: 80px; border-radius: 16px; overflow: hidden; box-shadow: 0px 0px 0px 1px ${LINE}">${aNav('Requests', color, BADGE_ALL, 0)}</div>`;
const tabStrip = (color) => `<div style="position: relative; width: 393px; height: 112px; border-radius: 16px; overflow: hidden; background: ${BG}; box-shadow: 0px 0px 0px 1px ${LINE}">${iTabBar('Requests', color, BADGE_ALL)}</div>`;

// ---------- H: the Home "by USJ" mark ----------
const pill = (inner, label, pad = '0 14px') => `<span role="img" aria-label="${label}" style="height: 48px; box-sizing: border-box; padding: ${pad}; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 2px 8px rgba(17,26,85,0.16); display: flex; align-items: center; gap: 8px">${inner}</span>`;
const bellBtn = (color = NAVY) => `<span role="button" aria-label="Notifications, 3 unread" style="position: relative; width: 48px; height: 48px; flex-shrink: 0; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 2px 8px rgba(17,26,85,0.16); display: flex; align-items: center; justify-content: center"><i-con name="bell-outline" size="24" color="${NAVY}"></i-con>${badge(3, color, false, { top: 6, left: 28 })}</span>`;
const MARK_OPTS = [
  { key: 'H1', name: '"by" and the USJ logo', rec: true, mark: pill(`<span style="font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; color: ${MUTED}">by</span>${plainLogoSvg('asset:usj-logo-fr-colour', 76)}`, 'by USJ', '0 18px 0 14px'),
    says: 'Today\'s spec (S0-27): the word "by" beside USJ\'s full logo, unaltered, on a white pill (never straight on the map), with the 25 % clear space of 07 §2.2 inside the pill. The logo\'s letters read; its small university line does not at this size (the one place below the 120 dp minimum, 07 §2.2).' },
  { key: 'H2', name: 'The words "by USJ"', mark: pill(`<span style="font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; color: ${MUTED}">by</span><span style="font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 700; letter-spacing: 0.3px; color: ${NAVY}">USJ</span>`, 'by USJ'),
    says: 'The same message in text: sharp at any size, grows with the phone\'s text size, needs no logo file. USJ\'s logo stays on the splash, sign-in and About. A change to 07 §2.2 (the mark is the word "by" beside the logo).' },
  { key: 'H3', name: 'No mark', mark: '<span></span>',
    says: 'Only the bell. USJ already greets the member on the splash and the sign-in screen; Home stays a plain map, as in taxi apps. A change to S0-27 ("by USJ" on Home).' },
];
const homeTop = (mark, color = NAVY) => androidPhone(`<img src="asset:s2-home-beirut" alt="" style="position: absolute; left: 0; top: -118px; width: 360px; height: 800px; object-fit: cover; display: block">
<div style="position: absolute; left: 0; right: 0; top: 0; background: linear-gradient(rgba(255,255,255,0.55), rgba(255,255,255,0))">${aStatus}</div>
<div style="position: absolute; left: 16px; right: 16px; top: 32px; display: flex; align-items: center; justify-content: space-between">${mark}${bellBtn(color)}</div>`, { h: 310 });

// ---------- decided, drawn for checking: a page under a tab (M44 Edit profile, from Profile) and the map back button ----------
const aPushedBar = `<div style="height: 64px; box-sizing: border-box; padding: 0 16px 0 4px; display: flex; align-items: center; gap: 4px">${aIconBtn('arrow-left', 'Back', INK)}<span style="flex-grow: 1; font-family: ${ROBOTO}; font-size: 22px; line-height: 28px; font-weight: 400; color: ${NAVY}">Edit profile</span></div>`;
const iPushedBar = `<div style="position: relative; height: 52px; box-sizing: border-box; padding: 0 16px; display: flex; align-items: center"><span style="position: absolute; left: 0; right: 0; text-align: center; font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px; color: ${INK}; pointer-events: none">Edit profile</span>${iGlassBtn('chevron-left', 'Back', 28)}</div>`;
const decidedAndroid = androidPhone(`<div style="background: #FFFFFF">${aStatus}${aPushedBar}</div>`, { h: 104 });
const decidedIos = iPhone(`${iStatus}${iPushedBar}`, { h: 118 });
const floatingBack = androidPhone(`<img src="asset:s2-home-beirut" alt="" style="position: absolute; left: 0; top: -330px; width: 360px; height: 800px; object-fit: cover; display: block">
<div style="position: absolute; left: 0; right: 0; top: 0; background: linear-gradient(rgba(255,255,255,0.55), rgba(255,255,255,0))">${aStatus}</div>
<span role="button" aria-label="Back" style="position: absolute; left: 12px; top: 36px; width: 48px; height: 48px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 4px 14px 0px rgba(17,26,85,0.16); display: flex; align-items: center; justify-content: center"><i-con name="arrow-left" size="24" color="${NAVY}"></i-con></span>`, { h: 150 });

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}</div>`;
const card = (inner, extra = '') => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06); ${extra}">${inner}</section>`;
const says = (t, w) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ shell</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 3 of 13 · Shell and components · A: tab bar and top bars</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">The frame around every screen</h1>
<p style="margin: 0; max-width: 1200px; font-size: 17px; line-height: 26px; color: ${MUTED}">Chosen: a large title on the four tab screens with a top bar (T2), red count badges (B2), and no mark on Home (H3). Already decided and drawn as such: each phone's own bars (Android's navigation bar; on the iPhone, iOS 26's floating glass tab bar and glass bar buttons), five tabs with their labels always shown, outline icons that fill when active, navy for the active tab.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 9 Oct 2026 · S0-62</span></span>
</header>
${h2('Tab screens: a large title, red badges (T2, B2)', 'Trips (M12) on Android, 360 × 800, and the iPhone, 393 × 852')}
${card(`<div style="display: flex; gap: 32px; align-items: flex-start">${tripsAndroid(aMediumBar('Trips'), RED)}${tripsIos(iLargeBar('Trips'), RED)}<div style="display: flex; flex-direction: column; gap: 16px; max-width: 760px">
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="font-weight: 600">A large title on the four tab screens with a top bar</b> (Trips, Requests, Chats, Profile; Home keeps its row over the map): Android's medium top app bar, the title in headlineSmall 24/32; the iPhone's Large Title, 34/41 Bold. On scroll it shrinks into the small bar (Android 22, iPhone 17). Pages under a tab keep the small bar.</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="font-weight: 600">Red count badges</b> on Trips, Requests, Chats and Home's bell: Material's error red #BA1A1A with white numbers (6.46:1) on both phones; Apple's own badge red reaches only 3.57:1, so the iPhone is set to the same red. Red now marks errors, cancellations, Emergency, the live dot and the count badges (S0-58's rule amended).</p>
<div style="display: flex; flex-direction: column; gap: 12px">${navStrip(RED)}${tabStrip(RED)}</div>
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}">On the open tab (Requests, 2 to answer) and the others; badges cap at "9+".</p>
</div></div>`)}
${h2('Home: the bell only (H3)', 'Home\'s header row over the map (M11), top of the screen, Android; the iPhone is the same')}
${card(`<div style="display: flex; gap: 32px; align-items: flex-start">${homeTop('<span></span>', RED)}<div style="display: flex; flex-direction: column; gap: 16px; max-width: 760px">
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}"><b style="font-weight: 600">No "by USJ" mark on Home</b> (S0-27 amended; 07 OQ-UI-12 settled): Home is the map with the bell at the top end, its unread count in the red badge. USJ's full logo stays on the splash (M01), sign-in (M02) and About (M66b).</p>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: ${INK}">The bell stays a white round button on the map (never straight on it), 48 dp, as before.</p>
</div></div>`)}
${h2('Already decided, for checking', '')}
${card(`<div style="display: flex; gap: 32px; align-items: flex-start; flex-wrap: wrap">
<div style="display: flex; flex-direction: column; gap: 10px">${decidedAndroid}<p style="margin: 0; width: 360px; font-size: 13px; line-height: 19px; color: ${MUTED}">A page under a tab (Edit profile, M44, from Profile), Android: back arrow and title on the white app bar.</p></div>
<div style="display: flex; flex-direction: column; gap: 10px">${decidedIos}<p style="margin: 0; width: 393px; font-size: 13px; line-height: 19px; color: ${MUTED}">The same on the iPhone: iOS 26's own back button, a glass circle with the chevron (no previous title by default; 05 §4.10's "with the previous title" follows iOS 26), the centred title.</p></div>
<div style="display: flex; flex-direction: column; gap: 10px">${floatingBack}<p style="margin: 0; width: 360px; font-size: 13px; line-height: 19px; color: ${MUTED}">Full-map screens have no bar: a 48 dp round back button floats over the map (07 §5.12), on both phones. Where Emergency sits on the full-map trip screens is drawn with Trip day (section 9).</p></div>
</div>`)}
<p style="margin: 0; font-size: 13px; line-height: 19px; color: ${MUTED}">The tab bar hides inside modal flows, such as publishing a trip (05 §3.3). Badges cap at "9+" and are read aloud with the tab ("Requests, 2 to answer"). Android draws the active tab's pill in the navy tint (#DFE0FF) on the level-2 bar; the iPhone tints the active icon and label navy. Bar titles are navy on Android (Material's top app bar) and Apple's label colour on the iPhone, whose glass buttons stay monochrome. Profile's active icon is the filled account-circle (07 §4). At the tab labels' 1.5× text cap, "Requests" (about 79 dp at 18 sp) no longer fits its 72 dp slot: to check in the component library (D4). The Trips list shows the passenger's trip card (the trip card as amended by S0-63, S0-64 and S0-65, Fri 9 and Sat 10 Oct 2026): a thin space on each side of the dash in the pickup range, the seats chip at the end of the driver row, the promise under a small "Arrives by" label (S0-64; until then "by 07:55"), and "Pickup" as a label over the range, the two labels in one row over the two times (S0-65; until then the word "pickup" after the range).</p>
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
