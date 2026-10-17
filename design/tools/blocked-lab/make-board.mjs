// Section 4, sub-section D: the blocked screens (Step 0, Sun 11 Oct 2026; A by S0-73 … S0-76, B by S0-77/S0-78, C by S0-79/S0-81).
//   node make-board.mjs -> design/canvas-src/S4-Blocked.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M01, M09, M10; 07 §5.11 "blocking errors are full screens"): M10 "Update CoUSJ to continue" + Update, or
// "CoUSJ is under maintenance until 06:00" + Try again, with Emergency (X5, when enabled) still reachable; M01, the server not
// answering after 10 s (not offline): "We can't reach CoUSJ right now." + Try again + Help; M09 suspended until a date or closed,
// the reason category (the moderator's own words never shown, 02), "Upcoming trips and bookings were cancelled.", Download my
// data (M60), Delete my account (M61), Help & contact (M67), Sign out. Open:
//   L how the three launch problems look (update, maintenance, can't reach);
//   A how a suspended or closed account looks.
// CHOSEN (same day, S0-82): the student chose L1 "Like the splash" and A1 "A page" (both recommended); the board is redrawn as
// chosen and the options generator is kept outside the repo in the S0-82 backup as blocked-lab-options-v1.mjs (L2, L3 and A2 stay
// below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { plainLogoSvg } from '../logo-lab/full.mjs';
import { NAVY, INK, MUTED, LINE, BG, TINT, ON_TINT, ROBOTO, SFT, frame, aStatus, iStatus } from '../phone-kit/kit.mjs';
import { whitePhone, S, gap, primary, errStrip } from '../signin-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S4-Blocked.src.html');
const H = Number(process.env.BOARD_H || 2484);   // the measured height (measure.sh S4-Blocked 1840)
const W = 1840;
const OUTLINE = '#767680', RED = '#BA1A1A';
const TILE_SHADOW = 'box-shadow: 0px 1px 2px 0px rgba(17,26,85,0.14), 0px 2px 6px 0px rgba(17,26,85,0.08)';

// ---------- pieces ----------
const textBtn = (ios, label, color = NAVY) => `<span role="button" style="height: 48px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; ${S(ios).button}; color: ${color}">${label}</span>`;
const outlined = (ios, label, icon = '') => `<span role="button" style="height: 48px; flex-shrink: 0; box-sizing: border-box; padding: 0 24px 0 ${icon ? 16 : 24}px; border-radius: 999px; border: 1px solid ${OUTLINE}; background: #FFFFFF; color: ${NAVY}; ${S(ios).button}; display: flex; align-items: center; justify-content: center; gap: 8px">${icon ? `<i-con name="${icon}" size="18" color="${NAVY}"></i-con>` : ''}<span>${label}</span></span>`;
// X5: the Emergency button (07: `emergency` aliases `error`), kept reachable on M10
const emergency = (ios) => `<span role="button" style="height: 48px; display: flex; align-items: center; justify-content: center; gap: 6px; ${S(ios).link}; color: ${RED}"><i-con name="phone-alert-outline" size="18" color="${RED}"></i-con>Emergency</span>`;
const bottom = (ios, inner) => `<div style="position: absolute; left: 24px; right: 24px; bottom: ${ios ? 34 + 8 : 24 + 8}px; display: flex; flex-direction: column">${inner}</div>`;

// the three launch problems
const CASES = {
  update: { line: 'Update CoUSJ to continue.', head: 'Update CoUSJ to continue', btn: ['Update', 'download'], icon: 'cellphone-arrow-down', x5: true },
  upkeep: { line: 'CoUSJ is under maintenance until 06:00.', head: 'Under maintenance until 06:00', btn: ['Try again', 'refresh'], icon: 'wrench-outline', x5: true },
  reach: { line: "We can't reach CoUSJ right now.", head: "We can't reach CoUSJ right now", btn: ['Try again', 'refresh'], icon: 'cloud-alert-outline', help: true },
};
// L1: like the splash (USJ's logo in the middle, as "Signing you in…" of S0-73), the sentence and the button under it
const L1 = (ios, c) => whitePhone(ios, `<div style="position: absolute; left: 32px; right: 32px; top: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center">${plainLogoSvg('asset:usj-logo-fr-colour', 160)}${gap(24)}<p style="margin: 0; ${S(ios).big}; color: ${INK}">${c.line}</p>${gap(24)}<div style="align-self: stretch; display: flex; flex-direction: column">${primary(ios, c.btn[0], { icon: c.btn[1] })}${c.help ? textBtn(ios, 'Help') : ''}</div></div>${c.x5 ? bottom(ios, emergency(ios)) : ''}`);
// L2: S0-70's E1 at full screen: the icon tile, the sentence, an outlined button, on the app's grey background
const L2 = (ios, c) => frame(ios, `<div style="position: absolute; inset: 0; background: ${BG}"></div>${ios ? iStatus : aStatus}<div style="position: absolute; left: 32px; right: 32px; top: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; text-align: center"><span aria-hidden="true" style="width: 48px; height: 48px; box-sizing: border-box; border-radius: 14px; background: #FFFFFF; ${TILE_SHADOW}; display: flex; align-items: center; justify-content: center"><i-con name="${c.icon}" size="24" color="${NAVY}"></i-con></span><p style="margin: 0; ${S(ios).big}; color: ${INK}">${c.line}</p>${outlined(ios, c.btn[0], c.btn[1])}${c.help ? textBtn(ios, 'Help') : ''}</div>${c.x5 ? bottom(ios, emergency(ios)) : ''}`);
// L3: the P1 page of S0-77/S0-78: the sentence as the headline at the top, the button at the bottom
const L3 = (ios, c) => whitePhone(ios, `<div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 54 + 20 : 24 + 20}px"><h1 style="margin: 0; ${S(ios).headline28}; color: ${NAVY}">${c.head}</h1></div>${bottom(ios, `${primary(ios, c.btn[0], { icon: c.btn[1] })}${c.help ? textBtn(ios, 'Help') : ''}${c.x5 ? emergency(ios) : ''}`)}`);

// a suspended or closed account (M09)
const ACC = {
  suspended: { head: 'Account suspended', box: 'Your account is suspended until Mon 12 Oct.', when: 'Until Mon 12 Oct · Reason: unsafe driving', reason: 'Reason: unsafe driving' },
  closed: { head: 'Account closed', box: 'Your account has been closed.', when: 'Reason: harassment', reason: 'Reason: harassment' },
};
const TRIPS = 'Upcoming trips and bookings were cancelled.';
const ROWS = [['Download my data', 'download-outline'], ['Delete my account', 'account-remove-outline'], ['Help & contact', 'help-circle-outline']];
const row = (ios, [label, icon], last) => `<span role="button" style="height: ${ios ? 48 : 56}px; display: flex; align-items: center; gap: 16px${last ? '' : `; border-bottom: 1px solid ${LINE}`}"><i-con name="${icon}" size="24" color="${MUTED}"></i-con><span style="flex-grow: 1; ${S(ios).big}; color: ${INK}">${label}</span><i-con name="chevron-right" size="20" color="${MUTED}"></i-con></span>`;
// A1: a page in the first-run page's pattern
const A1 = (ios, a) => whitePhone(ios, `<div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 54 + 20 : 24 + 20}px; display: flex; flex-direction: column"><h1 style="margin: 0; ${S(ios).headline28}; color: ${NAVY}">${a.head}</h1>${gap(8)}<p style="margin: 0; ${S(ios).body}; color: ${MUTED}">${a.when}</p><p style="margin: 0; ${S(ios).body}; color: ${MUTED}">${TRIPS}</p>${gap(24)}${ROWS.map((r, i) => row(ios, r, i === ROWS.length - 1)).join('')}</div>${bottom(ios, outlined(ios, 'Sign out'))}`);
// A2: like the sign-in page (S0-74's refused box): the logo, the red box, two outlined buttons, links at the bottom
const navyLinks = (ios, list) => `<span style="display: flex; justify-content: center; align-items: center; gap: 6px; font-family: ${ios ? SFT : ROBOTO}; font-size: 13px; line-height: 18px; font-weight: ${ios ? 600 : 500}; color: ${NAVY}; white-space: nowrap">${list.map((l) => `<span role="link" style="min-height: 48px; display: flex; align-items: center">${l}</span>`).join(`<span aria-hidden="true" style="color: ${MUTED}">·</span>`)}</span>`;
const A2 = (ios, a) => whitePhone(ios, `<div style="position: absolute; left: 32px; right: 32px; top: ${ios ? 210 : 180}px; display: flex; flex-direction: column; align-items: center">${plainLogoSvg('asset:usj-logo-fr-colour', 200)}${gap(32)}<div style="align-self: stretch">${errStrip(ios, a.box)}</div>${gap(10)}<p style="margin: 0; align-self: stretch; ${S(ios).body}; color: ${MUTED}">${a.reason}. ${TRIPS}</p>${gap(24)}<div style="align-self: stretch; display: flex; flex-direction: column; gap: 12px">${outlined(ios, 'Download my data')}${outlined(ios, 'Delete my account')}</div></div><div style="position: absolute; left: 24px; right: 24px; bottom: ${ios ? 34 + 16 : 24 + 16}px; display: flex; justify-content: center">${navyLinks(ios, ['Help & contact', 'Sign out'])}</div>`);

const L_OPTS = [
  { key: 'L1', name: 'Chosen · like the splash', chosen: true, draw: (f) => [['Android · update required', () => f(false, CASES.update)], ['Android · maintenance', () => f(false, CASES.upkeep)], ['iPhone · can\'t reach CoUSJ', () => f(true, CASES.reach)]], f: L1,
    says: `Your choice (S0-82): all three happen while CoUSJ opens, so they keep the splash: USJ's logo in the middle, as on "Signing you in…" (S0-73), the sentence under it, then its button. The member goes splash → this, with nothing new to read. "Can't reach" adds Help under Try again. On update and maintenance, Emergency (X5, when enabled) stays at the bottom (05 M10). Not chosen: L2, S0-70's centred icon tile on grey; L3, the sentence as a page headline.` },
  { key: 'L2', name: 'Centred, like a list that failed (E1)', draw: null, f: L2,
    says: `S0-70's E1 at full screen: a small icon tile, the sentence and an outlined button, on the app's grey background. Every error then looks alike, from Trips that couldn't load to these; but the logo the member just saw on the splash disappears.` },
  { key: 'L3', name: 'A page, like the first-run page', draw: null, f: L3,
    says: `The page of "Before you start" and "Before you drive" (P1, S0-77): the sentence as the headline at the top, the button at the bottom within thumb reach. The same pattern as the other pages before Home, but a big headline is loud for a short wait such as maintenance.` },
];
const A_OPTS = [
  { key: 'A1', name: 'Chosen · a page, like the first-run page', chosen: true, f: A1,
    says: `Your choice (S0-82), the page pattern (P1): "Account suspended" as the headline (05's sentence, shortened), the date and the reason category, then what happened to the member's trips; three rows for what the member can still do (Download my data, Delete my account, Help & contact) and Sign out at the bottom. Only the category is shown, never the moderator's own words (02). A closed account reads "Account closed", with no date. Every other screen stays shut, even from a link (05). Not chosen: A2, the sign-in page with the red box.` },
  { key: 'A2', name: 'Like the sign-in page, with the red box', f: A2,
    says: `Your call for refused accounts (S0-74), reused: USJ's logo as on the sign-in page, the red box with the status, the reason and the trips line in grey under it, two outlined buttons (Download my data, Delete my account), and "Help & contact · Sign out" as links at the bottom. It matches the refused account, but it looks like a sign-in page for someone who is already signed in.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${label(l)}${inner}</div>`;
const lRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · update required', o.f(false, CASES.update))}${col('Android · maintenance', o.f(false, CASES.upkeep))}${col("iPhone · can't reach CoUSJ", o.f(true, CASES.reach))}${says(o.says, 460)}</div>`);
const aRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · suspended', o.f(false, ACC.suspended))}${col('iPhone · closed', o.f(true, ACC.closed))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ blocked screens</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 4 of 13 · Sign-in and onboarding · D: the blocked screens</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">When CoUSJ can't open</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M01, M09, M10; 07 §5.11, blocking problems take the whole screen): "Update CoUSJ to continue" with Update; "CoUSJ is under maintenance until 06:00" with Try again, Emergency (X5) still reachable; after 10 s without an answer, "We can't reach CoUSJ right now." with Try again and Help; a suspended or closed account with the reason category, what happened to the trips, and Download my data, Delete my account, Help & contact, Sign out. Chosen (S0-82): L1, the three launch problems keep the splash; A1, a suspended or closed account gets a page in the first-run page's pattern.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Sun 11 Oct 2026 · S0-82</span></span>
</header>
${h2('1 · Update, maintenance, can\'t reach CoUSJ (L)', 'M10 and M01: all three happen while CoUSJ opens')}
${L_OPTS.filter((o) => o.chosen).map(lRow).join('\n')}
${h2('2 · A suspended or closed account (A)', 'M09: signed in, but every other screen is shut')}
${A_OPTS.filter((o) => o.chosen).map(aRow).join('\n')}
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
