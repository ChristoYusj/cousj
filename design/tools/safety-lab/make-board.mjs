// Section 11, sub-section D: safety: Report (M62), Block (M63) and Emergency (M50) (Step 0, Fri 16 Oct 2026; A by S0-124/S0-124b, B by S0-125,
// C by S0-126).
//   node make-board.mjs -> design/canvas-src/S11-Safety.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M62, M63, M50; S0-113b the red Emergency button on the trip-day map; S0-120 Report and Block in the chat's ⋯ menu;
// APP-CONCEPT §2 no "SOS", no monitoring promised; the reported member is never told who reported). Open:
//   R reporting: a page (05), or two sheets over the chat (pick what happened, then send).
//   E Emergency: 05's full page, or a sheet over the trip-day map.
// CHOSEN (same day, S0-127): R2 and E1, with the student's change "red is too overwhelming, dont fill the card with it" (bigCall below:
// white cards, a red icon disc and the number in red). The options generator is kept in the S0-127 backup (R1, E2 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, RED, SOFT, T, aStatus, iStatus } from '../list-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { frame } from '../phone-kit/kit.mjs';
import { chat } from '../conversation-lab/make-board.mjs';
import { passengerDay } from '../tripday-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S11-Safety.src.html');
const H = Number(process.env.BOARD_H || 3408);   // the measured height (measure.sh S11-Safety 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#767680';
const CATS = ['Unsafe driving', 'Harassment or threats', 'Inappropriate messages', 'Asked for cash or more money', 'Didn’t respect the charter', 'Fake profile', 'Other'];
const radio = (ios, t, on = false) => `<div role="radio" style="flex-shrink: 0; display: flex; align-items: center; gap: 14px; min-height: 48px; border-bottom: 1px solid ${SOFT}"><span style="width: 20px; height: 20px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${on ? NAVY : OUT}; display: flex; align-items: center; justify-content: center">${on ? `<span style="width: 10px; height: 10px; border-radius: 999px; background: ${NAVY}"></span>` : ''}</span><span style="${T(ios).body}; color: ${INK}">${t}</span></div>`;
const btn = (ios, t, bg, fg = '#FFFFFF') => `<span role="button" style="height: 52px; flex-shrink: 0; border-radius: 999px; background: ${bg}; color: ${fg}; display: flex; align-items: center; justify-content: center; gap: 10px; ${T(ios).button}">${t}</span>`;
const bar = (ios, inner) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 12px 16px ${ios ? 34 : 24}px; background: #FFFFFF; border-top: 1px solid ${SOFT}">${inner}</div>`;
const check = (ios, t) => `<div style="display: flex; align-items: center; gap: 12px; padding: 14px 0"><span style="width: 20px; height: 20px; border-radius: 4px; border: 2px solid ${OUT}; flex-shrink: 0"></span><span style="${T(ios).body}; color: ${INK}">${t}</span></div>`;
const note = (ios) => `<span style="display: flex; align-items: flex-start; min-height: 88px; box-sizing: border-box; padding: 14px 16px; border: 1px solid ${OUT}; border-radius: ${ios ? 12 : 4}px; ${T(ios).body}; color: ${MUTED}">Add details (optional)</span>`;
const push = (ios, title, inner, b = '') => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, title)}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 110 : 92}px; bottom: 0; overflow: hidden; display: flex; flex-direction: column">${inner}</div>${b}`);
const over = (ios, base, inner) => `<div style="position: relative; flex-shrink: 0">${base}<div style="position: absolute; inset: 0; border-radius: ${ios ? 48 : 28}px; overflow: hidden">${inner}</div></div>`;
const sheet = (ios, inner) => `<div style="position: absolute; inset: 0; background: rgba(17,26,85,0.32)"></div><div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 8px 16px ${ios ? 34 : 24}px; border-radius: 28px 28px 0 0; background: #FFFFFF; display: flex; flex-direction: column"><span style="align-self: center; width: 32px; height: 4px; border-radius: 2px; background: ${OUT}; opacity: 0.4; margin-bottom: 12px"></span>${inner}</div>`;
const sTitle = (ios, t) => `<span style="padding: 4px 0 8px; ${T(ios).name}; color: ${INK}">${t}</span>`;
const line = (ios, t) => `<span style="padding: 8px 0; ${T(ios).sec}; color: ${MUTED}">${t}</span>`;

const reportPage = (ios) => push(ios, 'Report Karim Haddad', `<span style="padding: 8px 0 4px; ${T(ios).secStrong}; color: ${MUTED}">What happened?</span>${CATS.map((c, i) => radio(ios, c, i === 2)).join('')}<div style="height: 12px"></div>${note(ios)}${check(ios, 'Also block Karim')}${line(ios, 'A moderator reviews every report. Karim isn’t told who reported.')}`, bar(ios, btn(ios, 'Send report', NAVY)));
const catRow = (ios, t) => `<div role="button" style="display: flex; align-items: center; min-height: 48px; border-bottom: 1px solid ${SOFT}"><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${t}</span><i-con name="chevron-right" size="22" color="${MUTED}"></i-con></div>`;
const reportSheet1 = (ios) => over(ios, chat(ios), sheet(ios, `${sTitle(ios, 'Report Karim Haddad')}${line(ios, 'What happened?')}${CATS.map((c) => catRow(ios, c)).join('')}`));
const reportSheet2 = (ios) => over(ios, chat(ios), sheet(ios, `${sTitle(ios, 'Inappropriate messages')}${note(ios)}${check(ios, 'Also block Karim')}${line(ios, 'A moderator reviews every report. Karim isn’t told who reported.')}${btn(ios, 'Send report', NAVY)}`));
const blockSheet = (ios) => over(ios, chat(ios), sheet(ios, `${sTitle(ios, 'Block Karim Haddad?')}<p style="margin: 0; ${T(ios).body}; color: ${INK}">You won’t see each other’s trips, requests or messages. Your trip together on Mon 12 Oct 07:30 will be cancelled, with no penalty for either of you.</p><div style="height: 16px"></div>${btn(ios, 'Block', RED)}<div style="height: 8px"></div>${btn(ios, 'Cancel', '#FFFFFF', NAVY)}`));

const CALLS = [['police-badge-outline', 'Police', '112'], ['medical-bag', 'Red Cross', '140'], ['fire-truck', 'Civil Defence', '125']];
const bigCall = (ios, [icon, t, n]) => `<span role="button" aria-label="Call ${t}, ${n}" style="min-height: 72px; flex-shrink: 0; box-sizing: border-box; padding: 0 20px 0 14px; border-radius: 20px; background: #FFFFFF; border: 1px solid #E4E1EC; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06); display: flex; align-items: center; gap: 14px"><span aria-hidden="true" style="width: 44px; height: 44px; flex-shrink: 0; border-radius: 999px; background: ${RED}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="#FFFFFF"></i-con></span><span style="flex-grow: 1; ${T(ios).name}; color: ${INK}">${t}</span><span style="${T(ios).time}; color: ${RED}">${n}</span></span>`;
const callRow = (ios, [icon, t, n]) => `<div role="button" aria-label="Call ${t}, ${n}" style="display: flex; align-items: center; gap: 14px; min-height: 64px; border-bottom: 1px solid ${SOFT}"><span style="width: 44px; height: 44px; border-radius: 999px; background: ${RED}; display: flex; align-items: center; justify-content: center"><i-con name="phone" size="22" color="#FFFFFF"></i-con></span><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${t}</span><span style="${T(ios).name}; color: ${RED}; font-variant-numeric: tabular-nums">${n}</span></div>`;
const share = (ios) => `<span role="button" style="height: 52px; flex-shrink: 0; box-sizing: border-box; border-radius: 999px; border: 1px solid ${OUT}; color: ${NAVY}; display: flex; align-items: center; justify-content: center; gap: 8px; ${T(ios).button}"><i-con name="share-variant-outline" size="20" color="${NAVY}"></i-con>Share trip details</span>`;
const emPage = (ios) => push(ios, 'Emergency', `<div style="display: flex; flex-direction: column; gap: 12px; padding-top: 12px">${CALLS.map((c) => bigCall(ios, c)).join('')}<div style="height: 8px"></div>${share(ios)}</div>${line(ios, 'CoUSJ does not monitor trips. In danger, call 112.')}`);
const emSheet = (ios) => passengerDay(ios, { e: 'E1', overlay: sheet(ios, `${sTitle(ios, 'Emergency')}${CALLS.map((c) => callRow(ios, c)).join('')}<div style="height: 16px"></div>${share(ios)}${line(ios, 'CoUSJ does not monitor trips. In danger, call 112.')}`) });

const R_OPTS = [
  { key: 'R1', name: 'A page (05)', phones: [['Android', reportPage(false)], ['iPhone', reportPage(true)]],
    says: `05's page: what happened (one choice), details, "Also block Karim", one line on what happens, Send report. Everything visible at once.` },
  { key: 'R2', name: 'Chosen · two sheets over the chat', chosen: true, phones: [['Android · 1', reportSheet1(false)], ['Android · 2', reportSheet2(false)]],
    says: `Your choice (S0-127). From the chat's ⋯ menu: a sheet lists what happened; tapping one opens the second sheet with details, "Also block Karim" and Send report. You never leave the chat, like the cancel sheets (S0-111).` },
];
const E_OPTS = [
  { key: 'E1', name: 'Chosen · a full page, white cards', chosen: true, phones: [['Android', emPage(false)], ['iPhone', emPage(true)]],
    says: `Your choice (S0-127), with your change: "red is too overwhelming, dont fill the card with it". Three large white cards, each with a red disc with the service's icon, the service and its number in red, then Share trip details and the line that CoUSJ does not monitor trips. Still big targets for a shaky hand.` },
  { key: 'E2', name: 'A sheet over the trip map', phones: [['Android', emSheet(false)], ['iPhone', emSheet(true)]],
    says: `The red button on the map opens a sheet: three call rows with their numbers, Share trip details, the same line. The map stays visible above.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${o.phones.map(([l, p]) => col(l, p)).join('')}${says(o.says)}</div>`);
const blockRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: Block (M63)' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', blockSheet(false))}${says(`05 M63 as a sheet from the chat's ⋯ menu: what blocking does, the shared trip that gets cancelled with no penalty, a red Block. Karim is not told; he only gets the normal cancellation notice. Blocked members are listed under Profile with Unblock.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ safety</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 11 of 13 · Profile, settings, privacy, safety · D: safety</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Report, block, emergency</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M62, M63, M50; S0-113b, S0-120; APP-CONCEPT §2): Report and Block from the chat's ⋯ menu (and the person card); a moderator reviews every report and the member is never told who reported; Emergency from the red button on the trip-day map, numbers that work offline, no "SOS" and no monitoring promised. Chosen (S0-127): R2, two sheets over the chat; E1, a full page with white cards.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-127</span></span>
</header>
${h2('1 · Reporting (R)', 'Maya reports Karim from the chat')}
${R_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · Emergency (E)', 'Maya taps the red button on the trip-day map')}
${E_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('3 · Block', 'For checking')}
${blockRow}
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
export { emPage, emSheet };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
