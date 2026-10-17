// Section 13, sub-section A: the admin console's shell, sign-in (C01) and Overview (C02) (Step 0, Fri 16 Oct 2026; section 12 locked by
// S0-134; the student chose the order A shell and Overview, B reports and contests, C users and staff, D campuses to settings, E the rest).
//   node make-board.mjs -> design/canvas-src/S13-Console.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (06 §4 sign-in with the USJ account and a TOTP code for staff; §8.1 a sidebar filtered by role, queue counts, the
// staff member and Sign out; §8.2 shared components; §9.2 Overview counts, the campus filter; the app's navy and Inter). Open:
//   N navigation: a sidebar (06), or tabs across the top.
//   O the Overview: tiles with numbers (06), or one "needs you" list with the campuses under it.
// CHOSEN (same day, S0-135): N1 and O2 (both recommended). The options generator is kept in the S0-135 backup (N2, O1 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, RED, SOFT } from '../list-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S13-Console.src.html');
const H = Number(process.env.BOARD_H || 2200);   // the measured height (measure.sh S13-Console 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#C7C5D0', BW = 1200, BH = 760;
const F = 'Inter, system-ui, sans-serif';
const browser = (inner) => `<div style="width: ${BW}px; height: ${BH}px; flex-shrink: 0; border-radius: 14px; overflow: hidden; background: #FFFFFF; box-shadow: 0px 0px 0px 1px ${OUT}, 0px 8px 24px rgba(17,26,85,0.12); display: flex; flex-direction: column; font-family: ${F}"><div style="height: 36px; flex-shrink: 0; background: #F1F1F4; display: flex; align-items: center; gap: 8px; padding: 0 14px"><span style="width: 11px; height: 11px; border-radius: 999px; background: #E0DFE6"></span><span style="width: 11px; height: 11px; border-radius: 999px; background: #E0DFE6"></span><span style="width: 11px; height: 11px; border-radius: 999px; background: #E0DFE6"></span><span style="margin-left: 16px; flex-grow: 1; max-width: 420px; height: 22px; border-radius: 6px; background: #FFFFFF; font-size: 12px; line-height: 22px; padding: 0 10px; color: ${MUTED}">console.cousj.usj.edu.lb</span></div><div style="position: relative; flex-grow: 1; display: flex; min-height: 0">${inner}</div></div>`;
const NAV = [['view-dashboard-outline', 'Overview', ''], ['flag-outline', 'Reports', '3'], ['scale-balance', 'Contests', '1'], ['account-multiple-outline', 'Users', ''], ['school-outline', 'Campuses', ''], ['calendar-outline', 'Calendar', ''], ['tune-variant', 'Rules', ''], ['cog-outline', 'Settings', ''], ['history', 'Audit log', '']];
const badge = (n) => n ? `<span style="min-width: 20px; height: 20px; box-sizing: border-box; padding: 0 6px; border-radius: 999px; background: ${RED}; color: #FFFFFF; font-size: 12px; font-weight: 600; line-height: 20px; text-align: center">${n}</span>` : '';
const sidebar = `<nav style="width: 220px; flex-shrink: 0; border-right: 1px solid ${SOFT}; padding: 16px 10px; display: flex; flex-direction: column; gap: 2px"><div style="display: flex; align-items: center; gap: 8px; padding: 4px 10px 16px"><span style="width: 28px; height: 28px; border-radius: 8px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="car" size="18" color="#FFFFFF"></i-con></span><span style="font-size: 15px; font-weight: 700; color: ${NAVY}">CoUSJ Console</span></div>${NAV.map(([i, t, n], k) => `<div style="display: flex; align-items: center; gap: 10px; height: 38px; padding: 0 10px; border-radius: 10px; ${k === 0 ? `background: ${TINT}; color: ${ON_TINT}; font-weight: 600` : `color: ${INK}`}; font-size: 14px"><i-con name="${i}" size="20" color="${k === 0 ? ON_TINT : INK}"></i-con><span style="flex-grow: 1">${t}</span>${badge(n)}</div>`).join('')}<div style="margin-top: auto; padding: 10px; border-top: 1px solid ${SOFT}; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 13px; font-weight: 600; color: ${INK}">Nadine Sfeir</span><span style="font-size: 12px; color: ${MUTED}">Moderator · Sign out</span></div></nav>`;
const topTabs = `<div style="position: absolute; left: 0; right: 0; top: 0; height: 56px; border-bottom: 1px solid ${SOFT}; display: flex; align-items: center; gap: 4px; padding: 0 20px"><span style="display: flex; align-items: center; gap: 8px; margin-right: 18px"><span style="width: 28px; height: 28px; border-radius: 8px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="car" size="18" color="#FFFFFF"></i-con></span><span style="font-size: 15px; font-weight: 700; color: ${NAVY}">CoUSJ Console</span></span>${NAV.slice(0, 7).map(([, t, n], k) => `<span style="height: 56px; box-sizing: border-box; display: flex; align-items: center; gap: 6px; padding: 0 10px; font-size: 14px; ${k === 0 ? `color: ${NAVY}; font-weight: 600; border-bottom: 3px solid ${NAVY}` : `color: ${INK}`}">${t}${badge(n)}</span>`).join('')}<span style="padding: 0 10px; font-size: 14px; color: ${INK}">More ▾</span><span style="margin-left: auto; font-size: 13px; color: ${MUTED}">Nadine Sfeir · Sign out</span></div>`;
const campusFilter = `<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; border: 1px solid ${OUT}; border-radius: 10px; font-size: 14px; color: ${INK}">All campuses <i-con name="menu-down" size="20" color="${INK}"></i-con></span>`;
const title = (t) => `<div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 18px"><h1 style="margin: 0; font-size: 24px; line-height: 30px; font-weight: 700; color: ${INK}">${t}</h1>${campusFilter}</div>`;
const tile = (t, big, lines, warn = false) => `<div style="flex: 1; min-width: 0; padding: 16px 18px; border-radius: 16px; border: 1px solid ${SOFT}; display: flex; flex-direction: column; gap: 6px"><span style="font-size: 13px; font-weight: 600; color: ${MUTED}">${t}</span><span style="font-size: 32px; line-height: 38px; font-weight: 700; color: ${warn ? RED : INK}">${big}</span>${lines.map((l) => `<span style="font-size: 13px; color: ${MUTED}">${l}</span>`).join('')}<span style="margin-top: auto; padding-top: 8px; font-size: 13px; font-weight: 600; color: ${NAVY}">Open →</span></div>`;
const CAMPUS = [['CST Mar Roukoz', '42', '61', '9'], ['CSM Medical Sciences', '18', '22', '4'], ['CSS Social Sciences', '11', '13', '2'], ['CSH Huvelin', '6', '7', '1'], ['Zahlé', '0', '0', '0']];
const ctable = `<div style="border: 1px solid ${SOFT}; border-radius: 16px; overflow: hidden"><div style="display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; padding: 10px 16px; background: #F7F7FA; font-size: 12px; font-weight: 600; color: ${MUTED}"><span>Campus</span><span style="text-align: right">Trips, next 7 days</span><span style="text-align: right">Booked seats</span><span style="text-align: right">Open pins</span></div>${CAMPUS.map((r) => `<div style="display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; padding: 10px 16px; border-top: 1px solid ${SOFT}; font-size: 14px; color: ${INK}"><span>${r[0]}</span>${r.slice(1).map((v) => `<span style="text-align: right; font-variant-numeric: tabular-nums">${v}</span>`).join('')}</div>`).join('')}</div>`;
const tilesView = `${title('Overview')}<div style="display: flex; gap: 14px; padding-bottom: 18px">${tile('Reports', '3', ['1 assigned to you', 'Oldest: 2 days'])}${tile('Contests', '1', ['Opened 6 h ago'])}${tile('Overdue', '1', ['A report older than 48 h'], true)}${tile('Campuses', '9 open', ['77 trips in the next 7 days'])}</div>${ctable}`;
const todo = (icon, t, s, red = false) => `<div role="button" style="display: flex; align-items: center; gap: 14px; min-height: 60px; padding: 0 16px; border-top: 1px solid ${SOFT}"><span style="width: 36px; height: 36px; border-radius: 999px; background: ${red ? '#FCE8E6' : TINT}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="20" color="${red ? RED : ON_TINT}"></i-con></span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="font-size: 15px; font-weight: 600; color: ${red ? RED : INK}">${t}</span><span style="font-size: 13px; color: ${MUTED}">${s}</span></span><span style="font-size: 13px; font-weight: 600; color: ${NAVY}">Open →</span></div>`;
const listView = `${title('Overview')}<span style="font-size: 13px; font-weight: 600; color: ${MUTED}; padding-bottom: 8px; display: block">Needs you</span><div style="border: 1px solid ${SOFT}; border-radius: 16px; overflow: hidden; margin-bottom: 22px; margin-top: -1px">${todo('alert-circle-outline', '1 report overdue', 'Harassment · filed 3 days ago · unassigned', true).replace('border-top', 'border-top-color: transparent; border-top')}${todo('flag-outline', '2 more reports waiting', '1 assigned to you · oldest 2 days')}${todo('scale-balance', '1 contest to decide', 'A no-show mark · opened 6 h ago')}</div><span style="font-size: 13px; font-weight: 600; color: ${MUTED}; padding-bottom: 8px; display: block">Campuses this week</span>${ctable}`;
const page = (nav, view) => browser(nav === 'N1'
  ? `${sidebar}<main style="flex-grow: 1; padding: 24px 28px; overflow: hidden">${view}</main>`
  : `${topTabs}<main style="position: absolute; left: 0; right: 0; top: 56px; bottom: 0; padding: 24px 28px; overflow: hidden">${view}</main>`);
const signin = browser(`<div style="flex-grow: 1; display: flex; align-items: center; justify-content: center; background: ${BG}"><div style="width: 380px; padding: 32px; border-radius: 20px; background: #FFFFFF; box-shadow: 0px 2px 12px rgba(17,26,85,0.08); display: flex; flex-direction: column; gap: 14px"><span style="display: flex; align-items: center; gap: 8px"><span style="width: 32px; height: 32px; border-radius: 9px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="car" size="20" color="#FFFFFF"></i-con></span><span style="font-size: 17px; font-weight: 700; color: ${NAVY}">CoUSJ Console</span></span><span style="font-size: 22px; font-weight: 700; color: ${INK}">Enter your code</span><span style="font-size: 14px; color: ${MUTED}">From your authenticator app, after signing in with your USJ account.</span><div style="display: flex; gap: 8px">${['4', '8', '1', '', '', ''].map((d) => `<span style="flex: 1; height: 52px; border-radius: 10px; border: 1px solid ${d ? NAVY : OUT}; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 600; color: ${INK}">${d}</span>`).join('')}</div><span style="height: 46px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: 600">Continue</span></div></div>`);

const N_OPTS = [
  { key: 'N1', name: 'Chosen · a sidebar, with the "needs you" Overview', chosen: true, view: page('N1', listView),
    says: `Your choices (S0-135): N1 and O2. 06 §8.1: the pages listed down the left with an icon, red counts on the queues, the staff member and Sign out at the bottom. Every page one click away; room for the X pages later. Like most admin tools. The Overview lists what needs a moderator, overdue first in red, then the campuses this week.` },
  { key: 'N2', name: 'Tabs across the top', view: page('N2', tilesView),
    says: `The pages as tabs in the top bar, the rarely used ones under More. The page gets the full width; nine pages and more do not fit, so some hide under More.` },
];
const O_OPTS = [
  { key: 'O1', name: 'Tiles with numbers (06)', view: page('N1', tilesView),
    says: `06 §9.2: one tile per queue (reports, contests, overdue in red, campuses) with its number and two short lines, each opening its page; the campuses table under them. A dashboard at a glance.` },
  { key: 'O2', name: 'A "needs you" list', rec: true, view: page('N1', listView),
    says: `What needs a moderator, as rows sorted by urgency (overdue first, in red), each saying what it is and how old; then the campuses table. Reads like a to-do list, like the app's attention strip (S0-87); no number boxes.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 420) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${o.view}${says(o.says)}</div>`);
const signRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: staff sign-in (C01)' })}<div style="display: flex; gap: 32px; align-items: flex-start">${signin}${says(`06 §4: staff sign in with their USJ account, then a 6-digit code from an authenticator app (set up the first time). A member account lands on "No access". Nothing is kept in the browser; a reload or 15 idle minutes signs out.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ console shell</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 13 of 13 · Admin console · A: the shell and Overview</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">The console</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (06 §4, §8, §9.1–§9.2): a web app for moderators and admins on its own address; USJ sign-in plus a code; pages filtered by role; red counts on the queues; the Overview counts what needs attention, with a campus filter; the app's navy and Inter. Chosen (S0-135): N1, a sidebar; O2, the Overview as a "needs you" list.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-135</span></span>
</header>
${h2('1 · The shell and the Overview', 'Nadine, a moderator, opens the console')}
${N_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · Sign-in', 'For checking')}
${signRow}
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
export { browser, sidebar, title, page };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
