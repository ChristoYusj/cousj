// Section 13, sub-section B: reports (C03) and contests (C04) in the console (Step 0, Fri 16 Oct 2026; A by S0-135).
//   node make-board.mjs -> design/canvas-src/S13-Reports.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (06 §9.3, §9.4: the queue's filters and columns, escalated then oldest first, Overdue in red; the evidence snapshot;
// the actions warn / suspend 7 or 30 days / ban (admin) / dismiss / escalate / remove a message / cancel a trip for safety, each with a
// reason; the reporter only hears "Your report was reviewed"; S0-135 the sidebar). Open:
//   D a report's page: 06's blocks one under the other, or two columns (the evidence on the left, a "Decide" panel on the right).
// CHOSEN (same day, S0-136): D2 (recommended). The options generator is kept in the S0-136 backup (D1 stays below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, RED, SOFT } from '../list-lab/make-board.mjs';
import { browser, sidebar } from '../console-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S13-Reports.src.html');
const H = Number(process.env.BOARD_H || 2200);   // the measured height (measure.sh S13-Reports 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#C7C5D0';
const nav = (active) => sidebar.replace(`background: ${TINT}; color: ${ON_TINT}; font-weight: 600`, `color: ${INK}`).replace(`<i-con name="view-dashboard-outline" size="20" color="${ON_TINT}">`, `<i-con name="view-dashboard-outline" size="20" color="${INK}">`).replace(`<div style="display: flex; align-items: center; gap: 10px; height: 38px; padding: 0 10px; border-radius: 10px; color: ${INK}; font-size: 14px"><i-con name="${active}" size="20" color="${INK}">`, `<div style="display: flex; align-items: center; gap: 10px; height: 38px; padding: 0 10px; border-radius: 10px; background: ${TINT}; color: ${ON_TINT}; font-weight: 600; font-size: 14px"><i-con name="${active}" size="20" color="${ON_TINT}">`);
const shell = (active, inner) => browser(`${nav(active)}<main style="flex-grow: 1; min-width: 0; padding: 22px 26px; overflow: hidden">${inner}</main>`);
const tag = (t, red = false) => `<span style="height: 22px; padding: 0 8px; border-radius: 6px; background: ${red ? '#FCE8E6' : FILL}; color: ${red ? RED : INK}; font-size: 12px; font-weight: 600; line-height: 22px; white-space: nowrap">${t}</span>`;
const ROWS = [['3 days', 'Harassment', 'Chat', 'Karim Haddad', 'Maya Khoury', '2', '—', tag('Overdue', true)], ['2 days', 'Unsafe driving', 'Trip', 'Fadi Nassar', 'Rana Nassar', '1', 'Nadine', tag('In review')], ['5 h', 'Asked for cash', 'Chat', 'Joe Rizk', 'Lea Haddad', '1', '—', tag('Open')]];
const queue = shell('flag-outline', `<div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 14px"><h1 style="margin: 0; font-size: 24px; font-weight: 700; color: ${INK}">Reports</h1><span style="display: flex; gap: 8px">${['Open and in review', 'Any category', 'Anyone'].map((f) => `<span style="height: 34px; padding: 0 12px; border: 1px solid ${OUT}; border-radius: 10px; display: flex; align-items: center; gap: 4px; font-size: 13px; color: ${INK}">${f} <i-con name="menu-down" size="18" color="${INK}"></i-con></span>`).join('')}</span></div><div style="border: 1px solid ${SOFT}; border-radius: 14px; overflow: hidden"><div style="display: grid; grid-template-columns: 70px 1.2fr 70px 1.2fr 1.2fr 70px 90px 100px; gap: 10px; padding: 10px 16px; background: #F7F7FA; font-size: 12px; font-weight: 600; color: ${MUTED}"><span>Age</span><span>Category</span><span>Source</span><span>About</span><span>Filed by</span><span>Others</span><span>Assignee</span><span>Status</span></div>${ROWS.map((r) => `<div style="display: grid; grid-template-columns: 70px 1.2fr 70px 1.2fr 1.2fr 70px 90px 100px; gap: 10px; align-items: center; padding: 12px 16px; border-top: 1px solid ${SOFT}; font-size: 14px; color: ${INK}">${r.map((c) => `<span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${c}</span>`).join('')}</div>`).join('')}</div>`);

const msg = (who, t, them) => `<div style="display: flex; flex-direction: column; align-items: ${them ? 'flex-start' : 'flex-end'}; gap: 2px"><span style="font-size: 11px; color: ${MUTED}">${who}</span><span style="max-width: 360px; padding: 8px 12px; border-radius: 14px; background: ${them ? FILL : TINT}; font-size: 14px; color: ${INK}">${t}</span></div>`;
const evidence = `<div style="display: flex; flex-direction: column; gap: 8px">${msg('Karim Haddad (reported) · 18:40', 'Why didn’t you answer my calls?', true)}${msg('Maya Khoury · 18:42', 'I was in class.', false)}${msg('Karim Haddad (reported) · 18:43', 'Next time answer or don’t book with me again.', true)}</div>`;
const sec = (t, inner) => `<div style="display: flex; flex-direction: column; gap: 8px; padding: 14px 0; border-top: 1px solid ${SOFT}"><span style="font-size: 13px; font-weight: 600; color: ${MUTED}">${t}</span>${inner}</div>`;
const p = (t) => `<span style="font-size: 14px; line-height: 20px; color: ${INK}">${t}</span>`;
const head = `<div style="display: flex; align-items: center; gap: 10px; padding-bottom: 12px"><i-con name="arrow-left" size="20" color="${NAVY}"></i-con><h1 style="margin: 0; font-size: 22px; font-weight: 700; color: ${INK}">Harassment · about Karim Haddad</h1>${tag('Overdue', true)}<span style="margin-left: auto; height: 34px; padding: 0 14px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; font-size: 13px; font-weight: 600">Take</span></div>`;
const btnO = (t, red = false) => `<span style="height: 34px; padding: 0 12px; border-radius: 999px; border: 1px solid ${red ? RED : OUT}; color: ${red ? RED : NAVY}; display: flex; align-items: center; font-size: 13px; font-weight: 600; white-space: nowrap">${t}</span>`;
const stacked = shell('flag-outline', `${head}${sec('Report · filed 3 days ago from the chat by Maya Khoury', p('"He keeps calling and threatening not to take me again if I don’t answer."'))}${sec('Evidence · captured when filed', evidence)}${sec('Karim Haddad', p('Active · 1 report in 12 months (this one) · no sanctions · reliability 0 / 0 / 1'))}${sec('Actions', `<div style="display: flex; gap: 8px; flex-wrap: wrap">${['Dismiss', 'Escalate', 'Warn', 'Suspend 7 days', 'Suspend 30 days', 'Remove message', 'Cancel trip for safety'].map((t) => btnO(t)).join('')}${btnO('Ban', true)}</div>`)}`);
const radio = (t, on, sub = '') => `<div style="display: flex; align-items: flex-start; gap: 10px; padding: 6px 0"><span style="margin-top: 2px; width: 18px; height: 18px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${on ? NAVY : OUT}; display: flex; align-items: center; justify-content: center">${on ? `<span style="width: 8px; height: 8px; border-radius: 999px; background: ${NAVY}"></span>` : ''}</span><span style="display: flex; flex-direction: column"><span style="font-size: 14px; color: ${INK}">${t}</span>${sub ? `<span style="font-size: 12px; color: ${MUTED}">${sub}</span>` : ''}</span></div>`;
const decide = `<aside style="width: 330px; flex-shrink: 0; padding: 16px 18px; border-radius: 16px; border: 1px solid ${SOFT}; display: flex; flex-direction: column; gap: 4px"><span style="font-size: 15px; font-weight: 700; color: ${INK}">Decide</span><div style="height: 6px"></div>${radio('Dismiss', false)}${radio('Warn', true)}${radio('Suspend 7 days', false)}${radio('Suspend 30 days', false)}${radio('Escalate to an admin', false)}<span style="display: flex; flex-direction: column; gap: 4px; padding-top: 10px"><span style="font-size: 12px; color: ${MUTED}">Reason</span><span style="height: 64px; border-radius: 10px; border: 1px solid ${OUT}; padding: 8px 10px; font-size: 13px; color: ${MUTED}">Threatening messages in the chat</span></span><span style="margin-top: 10px; height: 40px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 600">Warn Karim</span></aside>`;
const twoCol = shell('flag-outline', `${head}<div style="display: flex; gap: 22px; align-items: flex-start"><div style="flex-grow: 1; min-width: 0">${sec('Report · filed 3 days ago from the chat by Maya Khoury', p('"He keeps calling and threatening not to take me again if I don’t answer."'))}${sec('Evidence · captured when filed', `${evidence}<span style="font-size: 13px; font-weight: 600; color: ${NAVY}; padding-top: 4px">View full conversation · Remove a message</span>`)}${sec('Also', p('No other open report on Karim · no contest on this trip'))}</div>${decide}</div>`);

const D_OPTS = [
  { key: 'D1', name: 'Blocks one under the other (06)', view: stacked,
    says: `06 §9.3's blocks in order: the report, the evidence, the person's history, then every action as a row of buttons (Ban in red), each opening the reason dialog. Everything on one scroll; the decision is at the bottom.` },
  { key: 'D2', name: 'Chosen · evidence left, "Decide" right', chosen: true, view: twoCol,
    says: `Your choice (S0-136). The report and the evidence (the messages as a chat) on the left; on the right a "Decide" panel that stays in view: the choices as a plain list, the reason, one button that says what will happen ("Warn Karim"); no grey helper lines (S0-136b, "all these small grey text remove them"). Read on the left, decide on the right; the ban stays an admin action.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 420) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${o.view}${says(o.says)}</div>`);
const queueRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: the queue (C03)' })}<div style="display: flex; gap: 32px; align-items: flex-start">${queue}${says(`06 §9.3: filters (status, category, assignee), one row per report: age, category, where it was filed, about whom, by whom, other open reports on the same person, assignee, status; escalated first, then oldest; Overdue in red. Contests (C04) use the same queue and the same report page.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ console reports</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&amp;display=swap" rel="stylesheet">
<style>body{margin:0} p, span, li { text-wrap-style: pretty }</style>
</helmet>
<div style="width: ${W}px; height: ${H}px; box-sizing: border-box; padding: 56px; display: flex; flex-direction: column; gap: 32px; background: ${BG}; font-family: Inter, system-ui, sans-serif; color: ${INK}">
<header style="display: flex; align-items: flex-end; justify-content: space-between; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 13 of 13 · Admin console · B: reports and contests</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Moderation</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (06 §9.3–§9.4; S0-135): a queue of reports with filters, escalated then oldest first; each report shows what was filed, the evidence captured at that moment and the person's record; every decision needs a reason and is audited; a ban is an admin's call; the reporter only hears "Your report was reviewed. Thank you." Chosen (S0-136): D2, the evidence on the left and a "Decide" panel on the right.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-136</span></span>
</header>
${h2('1 · The queue', 'For checking')}
${queueRow}
${h2('2 · A report’s page (D)', 'Nadine opens Maya’s report about Karim')}
${D_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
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
export { shell, tag };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
