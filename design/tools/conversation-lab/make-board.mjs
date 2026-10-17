// Section 10, sub-section B: a conversation (M42) (Step 0, Fri 16 Oct 2026; A by S0-119).
//   node make-board.mjs -> design/canvas-src/S10-Conversation.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M42, §13.4 quick replies, P2 no phone numbers; S0-34/S0-35 names and the check; S0-119 the trip is not on the Chats
// rows, so the conversation shows it): plain text only, no links or images; per-message time and state; the composer; read-only 24 h after
// the trip; Report and Block from the header menu (drawn with safety, section 11). The chat is Maya's with Karim, the morning of the trip.
// Open:
//   H where the trip shows: under the name in the top bar (05), or as a small pinned card at the top of the messages;
//   Q the quick replies: always above the composer (05), or only on trip day (from an hour before until arrival).
// CHOSEN (same day, S0-120): H1 and Q2 (both recommended). The options generator is kept in the S0-120 backup (H2, Q1 stay below).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, GLASS, T, frame, aStatus, iStatus } from '../phone-kit/kit.mjs';
import * as F from '../form-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S10-Conversation.src.html');
const H = Number(process.env.BOARD_H || 2432);   // the measured height (measure.sh S10-Conversation 1840)
const W = 1840;
const OUT = '#767680', SOFT = '#ECECF2';
const s = (ios) => T(ios);
const check = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="16" color="${TEAL}"></i-con></span>`;

// ---------- the top bar ----------
const avatar = (ios, d = 36) => `<span aria-hidden="true" style="width: ${d}px; height: ${d}px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${s(ios).f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">KH</span>`;
const topBar = (ios, withTrip) => { const backBtn = ios ? `<span role="button" aria-label="Back" style="width: 44px; height: 44px; flex-shrink: 0; border-radius: 999px; ${GLASS}; display: flex; align-items: center; justify-content: center"><i-con name="chevron-left" size="26" color="${INK}"></i-con></span>` : `<span role="button" aria-label="Back" style="width: 48px; height: 48px; flex-shrink: 0; display: flex; align-items: center; justify-content: center"><i-con name="arrow-left" size="24" color="${NAVY}"></i-con></span>`;
  return `<div style="position: absolute; left: 0; right: 0; top: ${ios ? 54 : 24}px; height: ${ios ? 56 : 64}px; box-sizing: border-box; padding: 0 ${ios ? 12 : 4}px; display: flex; align-items: center; gap: 10px; background: #FFFFFF; border-bottom: 1px solid ${SOFT}">${backBtn}<span role="button" style="flex-grow: 1; min-width: 0; display: flex; align-items: center; gap: 10px">${avatar(ios)}<span style="display: flex; flex-direction: column; min-width: 0"><span style="${s(ios).name}; color: ${INK}">Karim Haddad${check}</span>${withTrip ? `<span style="${s(ios).cap}; color: ${MUTED}; white-space: nowrap">Mon 12 Oct · To CST 07:30</span>` : ''}</span></span><span role="button" aria-label="More" style="width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center"><i-con name="dots-vertical" size="24" color="${MUTED}"></i-con></span></div>`; };

// ---------- the messages ----------
const bubble = (ios, mine, t, at, state = '') => `<span style="align-self: ${mine ? 'flex-end' : 'flex-start'}; max-width: 78%; display: flex; flex-direction: column; align-items: ${mine ? 'flex-end' : 'flex-start'}; gap: 2px"><span style="box-sizing: border-box; padding: 8px 12px; border-radius: 18px ${mine ? '4px' : '18px'} 18px ${mine ? '18px' : '4px'}; background: ${mine ? TINT : '#F1F1F6'}; color: ${mine ? ON_TINT : INK}; ${s(ios).body}">${t}</span><span style="display: flex; align-items: center; gap: 4px; ${s(ios).cap}; color: ${MUTED}">${at}${state ? `<i-con name="${state}" size="14" color="${MUTED}"></i-con>` : ''}</span></span>`;
const day = (ios, t) => `<span style="align-self: center; padding: 2px 10px; border-radius: 999px; background: #F1F1F6; ${s(ios).cap}; color: ${MUTED}">${t}</span>`;
const pinned = (ios) => `<span role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 14px; border: 1px solid ${LINE}; background: #FFFFFF"><i-con name="car-outline" size="22" color="${NAVY}"></i-con><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s(ios).secStrong}; color: ${INK}">Mon 12 Oct · To CST Mar Roukoz</span><span style="${s(ios).cap}; color: ${MUTED}">Pickup 07:39 – 07:43 · Jal el Dib</span></span><i-con name="chevron-right" size="20" color="${MUTED}"></i-con></span>`;
const thread = (ios, today = true) => `${day(ios, 'Yesterday')}${bubble(ios, true, 'Hi Karim, I\'ll be at the bus stop in Jal el Dib.', '18:20', 'check-all')}${bubble(ios, false, 'Perfect, see you tomorrow!', '18:31')}${today ? `${day(ios, 'Today')}${bubble(ios, false, 'On my way', '07:31')}${bubble(ios, true, 'I\'m at the pickup', '07:38', 'check')}` : ''}`;

// ---------- the composer ----------
const chips = (ios) => `<span style="display: flex; gap: 8px; overflow: hidden; margin-right: -16px">${["I'm at the pickup", '5 min late', 'On my way', "I can't find you"].map((t) => F.chipEl(ios, t)).join('')}</span>`;
const composer = (ios, withChips) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 10px 16px ${ios ? 34 : 24}px; background: #FFFFFF; border-top: 1px solid ${SOFT}; display: flex; flex-direction: column; gap: 10px">${withChips ? chips(ios) : ''}<span style="display: flex; align-items: center; gap: 8px"><span style="flex-grow: 1; min-height: 44px; box-sizing: border-box; padding: 0 16px; border-radius: 22px; border: 1px solid ${OUT}; display: flex; align-items: center; ${s(ios).body}; color: ${MUTED}">Message</span><span role="button" aria-label="Send" style="width: 44px; height: 44px; flex-shrink: 0; border-radius: 999px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="send" size="20" color="#FFFFFF"></i-con></span></span></div>`;
const chat = (ios, { withTrip = true, pin = false, withChips = true, today = true } = {}) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${topBar(ios, withTrip)}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 122 : 100}px; bottom: ${withChips ? (ios ? 140 : 130) : (ios ? 92 : 82)}px; overflow: hidden; display: flex; flex-direction: column; gap: 10px; padding-top: 10px">${pin ? pinned(ios) : ''}${thread(ios, today)}</div>${composer(ios, withChips)}`);

const H_OPTS = [
  { key: 'H1', name: 'Chosen · the trip under the name (05)', chosen: true,
    a: () => chat(false), al: 'Android · trip day', i: () => chat(true), il: 'iPhone',
    says: `Your choice (S0-120). The top bar holds who and which ride: Karim Haddad with the check, and under it "Mon 12 Oct · To CST 07:30". Tapping the name opens the person card (M35); the trip line opens the trip. Nothing takes room from the messages; the ⋯ menu has Report and Block (section 11).` },
  { key: 'H2', name: 'A pinned trip card',
    a: () => chat(false, { withTrip: false, pin: true }), al: 'Android · trip day', i: () => chat(true, { withTrip: false, pin: true }), il: 'iPhone',
    says: `The name alone in the top bar, and the trip as a small card at the top of the messages ("Mon 12 Oct · To CST Mar Roukoz", the pickup), tapping it opens the trip. More detail about the ride; it takes a row of the screen and scrolls away with the older messages.` },
];
const Q_OPTS = [
  { key: 'Q1', name: 'Quick replies always (05)',
    a: () => chat(false, { withChips: true, today: false }), al: 'Android · the evening before', i: () => chat(true, { withChips: true }), il: 'iPhone · trip day',
    says: `05: the role's quick replies always sit above the composer. Always handy; but the evening before, "I'm at the pickup" and "5 min late" make no sense and take a row.` },
  { key: 'Q2', name: 'Chosen · quick replies on trip day only', chosen: true,
    a: () => chat(false, { withChips: false, today: false }), al: 'Android · the evening before: no chips', i: () => chat(true, { withChips: true }), il: 'iPhone · trip day: the chips',
    says: `Your choice (S0-120). The chips show from an hour before the trip until arrival (when trip day opens, S0-113), and the composer stands alone the rest of the time. They are the trip-day replies (05 §13.4: at the pickup, late, on my way, can't find you), so they appear when they mean something.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col(o.al, o.a())}${col(o.il, o.i())}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ conversation</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 10 of 13 · Chat and notifications · B: a conversation</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Talking before the ride</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M42, §13.4; P2; S0-34, S0-35, S0-119): plain text only, no links or pictures; my messages on the right, in the light navy tint, with their time and a sent / read mark; the composer at the bottom; read-only 24 h after the trip; no phone numbers needed (a tip appears if a message looks like one); Report and Block in the ⋯ menu (section 11). Chosen (S0-120): H1, the trip under the name; Q2, quick replies on trip day only.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-120</span></span>
</header>
${h2('1 · The trip in the chat (H)', 'Maya and Karim')}
${H_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · Quick replies (Q)', 'Above the composer')}
${Q_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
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
export { chat };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
