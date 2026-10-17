// Section 10, sub-section C: the notifications inbox behind the bell (M43) (Step 0, Fri 16 Oct 2026; A by S0-119, B by S0-120).
//   node make-board.mjs -> design/canvas-src/S10-Inbox.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M43; APP-CONCEPT §2: the inbox is the source of truth, every push has a row; S0-62 the bell on the tabs' top bars; S0-69
// one list with sections; S0-109 no deadlines, late in red; teal only for good news): Today, then Earlier; each row an icon by type, the
// title, one line and the time; unread rows marked; tapping a row opens what it is about. Open:
//   M marking as read: 05's "Mark all as read" button, or opening the inbox marks everything read (unread rows stay marked until you leave).
// CHOSEN (same day, S0-121): M2 (recommended), with the student's change "the layout in this section looks kinda off" (the row above).
// The options generator is kept in the S0-121 backup (M1 stays below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, T, frame, aStatus, iStatus } from '../phone-kit/kit.mjs';
import * as F from '../form-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S10-Inbox.src.html');
const H = Number(process.env.BOARD_H || 2380);   // the measured height (measure.sh S10-Inbox 1840)
const W = 1840;
const FILL = '#EBECF2', SOFT = '#ECECF2';
const s = (ios) => T(ios);
const ITEMS = [
  { sec: 'Today', icon: 'account-clock', t: 'Maya Khoury asks for a seat', b: 'Mon 12 Oct · to CST', at: '07:05', unread: true },
  { sec: 'Today', icon: 'clock-outline', t: 'Your ride is in an hour', b: 'Pickup 07:39 – 07:43 with Karim', at: '06:39', unread: true },
  { sec: 'Earlier', icon: 'pencil-outline', t: 'Karim changed Monday\'s trip', b: 'Departure 07:30 → 07:40', at: 'Yesterday' },
  { sec: 'Earlier', icon: 'check-circle', t: 'Rami Fares accepted your invite', b: 'Mon 12 Oct · to CST', at: 'Sun', good: true },
];
// S0-121 (the student: "the layout in this section looks kinda off"): the title gets the whole width (no wrapping against the time), the
// time joins the second line ("Departure 07:30 → 07:40 · Yesterday"), the unread dot sits centred at the right edge, no tinted background
const row = (ios, it, showUnread) => { const u = it.unread && showUnread; return `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 14px; min-height: 64px; padding: 10px 0; border-bottom: 1px solid ${SOFT}"><span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${it.good ? '#E8FAF7' : FILL}; display: flex; align-items: center; justify-content: center"><i-con name="${it.icon}" size="22" color="${it.good ? TEAL : INK}"></i-con></span><span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="${s(ios).body}; font-weight: ${u ? 600 : 400}; color: ${INK}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${it.t}</span><span style="display: flex; align-items: baseline; gap: 8px; ${s(ios).sec}; color: ${MUTED}"><span style="flex-grow: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${it.b}</span><span style="flex-shrink: 0">${it.at}</span></span></span>${u ? '<span aria-label="Unread" style="width: 10px; height: 10px; flex-shrink: 0; border-radius: 999px; background: ' + NAVY + '"></span>' : '<span style="width: 10px; flex-shrink: 0"></span>'}</div>`; };
const head = (ios, t) => `<span style="flex-shrink: 0; padding: 14px 0 4px; ${s(ios).secStrong}; color: ${MUTED}">${t}</span>`;
const page = (ios, m) => { const markAll = m === 'M1' ? `<span role="button" style="position: absolute; right: 16px; top: ${ios ? 54 + 14 : 24 + 20}px; ${s(ios).secStrong}; color: ${NAVY}">Mark all as read</span>` : '';
  const list = ['Today', 'Earlier'].map((sec) => `${head(ios, sec)}${ITEMS.filter((i) => i.sec === sec).map((i) => row(ios, i, true)).join('')}`).join('');
  return frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Notifications')}${markAll}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 110 : 92}px; bottom: 0; overflow: hidden; display: flex; flex-direction: column">${list}</div>`); };
const emptyPage = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Notifications')}<div style="position: absolute; left: 32px; right: 32px; top: 260px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center"><span aria-hidden="true" style="width: 56px; height: 56px; border-radius: 16px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="bell-outline" size="28" color="${INK}"></i-con></span><span style="${s(ios).body}; color: ${INK}">No notifications yet.</span></div>`);

const M_OPTS = [
  { key: 'M1', name: '"Mark all as read" (05)',
    says: `05: a "Mark all as read" text button in the top bar; each row is marked read when you tap it. Unread rows have a light tint, a bold title and a navy dot. You decide what counts as read; one more control.` },
  { key: 'M2', name: 'Chosen · opening the inbox reads it', chosen: true,
    says: `Your choice (S0-121), with the rows tidied ("the layout looks kinda off"): the title on one full-width line, then the line with the time at its right end, the unread dot centred at the right edge, bold for new rows, no tinted background. No button: opening the inbox clears the bell's count; the rows that were new keep their bold title and dot while you are here, so you still see what's new, and are plain the next time. As in most apps' activity lists.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const mRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', page(false, o.key))}${col('iPhone', page(true, o.key))}${says(o.says)}</div>`);
const emptyRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: nothing yet' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', emptyPage(false))}${says(`05's empty state: the bell tile and "No notifications yet." No action: the inbox only reports.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ notifications inbox</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 10 of 13 · Chat and notifications · C: the inbox</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Everything that happened</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M43; APP-CONCEPT §2; S0-62, S0-69, S0-109): the bell opens the inbox; every push also lands here; Today, then Earlier; each row an icon for its kind (a teal check only for good news), the title, one line and the time; tapping a row opens what it is about. Chosen (S0-121): M2, opening the inbox reads it; tidier rows.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-121</span></span>
</header>
${h2('1 · Marking as read (M)', 'Maya opens the bell')}
${M_OPTS.filter((o) => o.chosen).map(mRow).join('\n')}
${h2('2 · Nothing yet', 'For checking')}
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
export { page as inboxPage, row as inboxRow, ITEMS };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
