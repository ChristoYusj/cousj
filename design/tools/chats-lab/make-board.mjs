// Section 10, sub-section A: the Chats tab (M14) (Step 0, Fri 16 Oct 2026; section 9 locked by S0-117; the student chose the order A Chats,
// B a conversation, C the notifications inbox, D push notifications).
//   node make-board.mjs -> design/canvas-src/S10-Chats.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M14; S0-34/S0-35 full names and the verified check; S0-59 the empty state; S0-62 the large title and the red
// badge; S0-69 one list with sections: Active, then Past (read-only until deletion)). Open:
//   R what a row says: the name, the trip line and the last message (05's fields), or like a messaging app, the name and the last message.
// CHOSEN (same day, S0-119): R2 (recommended). The options generator is kept in the S0-119 backup (R1 stays below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, RED, SOFT, T, aStatus, iStatus, aMediumBar, iLargeBar, aNav, iTabBar, androidPhone, iPhone, sectionLabel } from '../list-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S10-Chats.src.html');
const H = Number(process.env.BOARD_H || 2380);   // the measured height (measure.sh S10-Chats 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#767680';
const check = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="16" color="${TEAL}"></i-con></span>`;
const avatar = (ios, ini, past = false) => `<span aria-hidden="true" style="width: 48px; height: 48px; flex-shrink: 0; border-radius: 999px; background: ${past ? FILL : TINT}; color: ${past ? MUTED : ON_TINT}; font-family: ${T(ios).f}; font-size: 16px; font-weight: 500; display: flex; align-items: center; justify-content: center">${ini}</span>`;
const unread = (ios, n) => `<span style="min-width: 20px; height: 20px; box-sizing: border-box; padding: 0 6px; border-radius: 999px; background: ${RED}; color: #FFFFFF; font-family: ${T(ios).f}; font-size: 12px; line-height: 20px; font-weight: 600; text-align: center">${n}</span>`;
const CHATS = [
  { ini: 'KH', name: 'Karim Haddad', v: true, trip: 'Mon 12 Oct · To CST 07:30', last: 'I\'ll be at the bus stop at 07:40', at: '07:12', n: 1 },
  { ini: 'RF', name: 'Rami Fares', v: false, trip: 'Mon 12 Oct · To CST 07:30', last: 'You: See you tomorrow', at: 'Yesterday' },
];
const PAST = [{ ini: 'GA', name: 'Georges Abi Nader', v: true, trip: 'Fri 9 Oct · To CST 07:45', last: 'Thanks, have a good day!', at: 'Fri' }];
const row = (ios, c, r, past = false) => { const s = T(ios); return `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 14px; min-height: 72px; padding: 10px 0; border-bottom: 1px solid ${SOFT}">${avatar(ios, c.ini, past)}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px"><span style="${s.name}; color: ${past ? MUTED : INK}">${c.name}${c.v ? check : ''}</span><span style="flex-shrink: 0; ${s.cap}; color: ${c.n ? NAVY : MUTED}; font-weight: ${c.n ? 600 : 400}">${c.at}</span></span>${r === 'R1' ? `<span style="${s.sec}; color: ${MUTED}">${c.trip}</span>` : ''}<span style="display: flex; align-items: center; justify-content: space-between; gap: 8px"><span style="${s.sec}; color: ${c.n ? INK : MUTED}; font-weight: ${c.n ? 600 : 400}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${past ? 'Read-only · ' : ''}${c.last}</span>${c.n ? unread(ios, c.n) : ''}</span></span></div>`; };
const list = (ios, r) => `<div style="padding: 8px 16px 0; display: flex; flex-direction: column"><div style="padding-bottom: 4px">${sectionLabel(ios, 'Active')}</div>${CHATS.map((c) => row(ios, c, r)).join('')}<div style="padding: 14px 0 4px">${sectionLabel(ios, 'Past')}</div>${PAST.map((c) => row(ios, c, r, true)).join('')}</div>`;
const screen = (ios, body) => ios ? iPhone(`<div style="background: #FFFFFF">${iStatus}${iLargeBar('Chats')}</div><div style="background: #FFFFFF; position: absolute; left: 0; right: 0; top: 158px; bottom: 0">${body}</div>${iTabBar('Chats')}`) : androidPhone(`<div style="background: #FFFFFF">${aStatus}${aMediumBar('Chats')}</div><div style="background: #FFFFFF; position: absolute; left: 0; right: 0; top: 136px; bottom: 0">${body}</div>${aNav('Chats')}`);
const outBtn = (ios, t) => `<span role="button" style="height: 40px; box-sizing: border-box; padding: 0 16px; border-radius: 999px; border: 1px solid ${OUT}; display: flex; align-items: center; ${T(ios).secStrong}; color: ${NAVY}">${t}</span>`;
const empty = (ios) => `<div style="margin-top: 60px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; padding: 0 32px"><span aria-hidden="true" style="width: 56px; height: 56px; border-radius: 16px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="message-text-outline" size="28" color="${INK}"></i-con></span><span style="${T(ios).body}; color: ${INK}">No chats yet. A chat opens when a ride is booked.</span>${outBtn(ios, 'Find a ride')}</div>`;

const R_OPTS = [
  { key: 'R1', name: 'Name, trip and last message (05)',
    says: `05's fields on three lines: the name with the check and the time of the last message, the trip ("Mon 12 Oct · To CST 07:30"), then the last message, bold with a red count while unread. You see which ride each chat belongs to; the rows are taller.` },
  { key: 'R2', name: 'Chosen · like a messaging app', chosen: true,
    says: `Your choice (S0-119). Two lines, as in WhatsApp or Messages: the name with the check and the time, then the last message (bold, with the red count, while unread). The trip shows at the top of the conversation itself (B). Shorter rows, a familiar look. Past chats are greyed and start with "Read-only".` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const rRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', screen(false, list(false, o.key)))}${col('iPhone', screen(true, list(true, o.key)))}${says(o.says)}</div>`);
const emptyRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: no chats yet' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', screen(false, empty(false)))}${says(`S0-59's empty state: the icon tile, one line and Find a ride. 05's line said "when a driver accepts a request"; a chat also opens when a passenger accepts an invite, so the line reads "A chat opens when a ride is booked."`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ chats tab</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 10 of 13 · Chat and notifications · A: the Chats tab</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Your conversations</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M14; S0-34, S0-35, S0-59, S0-62, S0-69): a chat opens when a ride is booked, one per pair of people; Active chats first, newest on top, then Past ones, read-only until they are deleted; full names with the check when verified; the red count on the tab. Chosen (S0-119): R2, two lines like a messaging app.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-119</span></span>
</header>
${h2('1 · A row (R)', 'Maya\'s chats')}
${R_OPTS.filter((o) => o.chosen).map(rRow).join('\n')}
${h2('2 · No chats yet', 'For checking')}
${emptyRow}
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
export { row as chatRow, screen as chatsScreen, CHATS };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
