// Section 13, sub-section C: users (C05) and staff (C06) in the console (Step 0, Fri 16 Oct 2026; A by S0-135, B by S0-136).
//   node make-board.mjs -> design/canvas-src/S13-Users.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (06 §9.5: search by full e-mail or 3+ letters of a name, at most 20 results, no listing; the member's page shows
// identity, Verified, attestations, sanctions, reports, reliability, never places, trips, chats or blocks; the e-mail to admins only;
// §9.6 staff list, grant with a typed confirmation; S0-136 the Decide panel; S0-136b no small grey helper lines). Open:
//   U a member's page: 06's sections as one list, or the same two columns as a report (the record left, the Decide panel right).
// CHOSEN (same day, S0-137): U2 (recommended). The options generator is kept in the S0-137 backup (U1 stays below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, RED, SOFT } from '../list-lab/make-board.mjs';
import { shell, tag } from '../moderation-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S13-Users.src.html');
const H = Number(process.env.BOARD_H || 3164);   // the measured height (measure.sh S13-Users 1840)
const W = 1840;
const OUT = '#C7C5D0';
const kv = (k, v) => `<div style="display: grid; grid-template-columns: 180px 1fr; gap: 12px; padding: 10px 0; border-top: 1px solid ${SOFT}; font-size: 14px"><span style="color: ${MUTED}">${k}</span><span style="color: ${INK}">${v}</span></div>`;
const check = `<i-con name="check-decagram" size="16" color="${TEAL}"></i-con>`;
const head = `<div style="display: flex; align-items: center; gap: 12px; padding-bottom: 14px"><i-con name="arrow-left" size="20" color="${NAVY}"></i-con><span style="width: 40px; height: 40px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 14px; font-weight: 600; display: flex; align-items: center; justify-content: center">KH</span><h1 style="margin: 0; font-size: 22px; font-weight: 700; color: ${INK}; display: flex; align-items: center; gap: 6px">Karim Haddad ${check}</h1>${tag('Active')}</div>`;
const record = [kv('Faculty', 'ESIB · Faculty of Engineering'), kv('Campus', 'CST Mar Roukoz'), kv('Member since', 'Sep 2026'), kv('Verified', 'Since 14 Sep 2026'), kv('Attestations', '18+ · Charter v1.0 · Drives'), kv('Reports', '1 received · 0 filed'), kv('Sanctions', 'None'), kv('Reliability', '0 late cancellations · 0 no-shows · 1 late arrival'), kv('Car', 'White Kia Picanto · B 123456')].join('');
const btnO = (t, red = false) => `<span style="height: 34px; padding: 0 12px; border-radius: 999px; border: 1px solid ${red ? RED : OUT}; color: ${red ? RED : NAVY}; display: flex; align-items: center; font-size: 13px; font-weight: 600; white-space: nowrap">${t}</span>`;
const oneList = shell('account-multiple-outline', `${head}<div style="max-width: 720px">${record}<div style="display: flex; gap: 8px; padding-top: 16px">${['Warn', 'Suspend 7 days', 'Suspend 30 days'].map((t) => btnO(t)).join('')}${btnO('Ban', true)}</div></div>`);
const radio = (t, on) => `<div style="display: flex; align-items: center; gap: 10px; padding: 6px 0"><span style="width: 18px; height: 18px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${on ? NAVY : OUT}; display: flex; align-items: center; justify-content: center">${on ? `<span style="width: 8px; height: 8px; border-radius: 999px; background: ${NAVY}"></span>` : ''}</span><span style="font-size: 14px; color: ${INK}">${t}</span></div>`;
const decide = `<aside style="width: 300px; flex-shrink: 0; padding: 16px 18px; border-radius: 16px; border: 1px solid ${SOFT}; display: flex; flex-direction: column; gap: 4px"><span style="font-size: 15px; font-weight: 700; color: ${INK}; padding-bottom: 6px">Decide</span>${radio('Warn', false)}${radio('Suspend 7 days', true)}${radio('Suspend 30 days', false)}<span style="display: flex; flex-direction: column; gap: 4px; padding-top: 10px"><span style="font-size: 12px; color: ${MUTED}">Reason</span><span style="height: 64px; border-radius: 10px; border: 1px solid ${OUT}; padding: 8px 10px; font-size: 13px; color: ${MUTED}">Complaint received by e-mail</span></span><span style="margin-top: 10px; height: 40px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 600">Suspend Karim for 7 days</span></aside>`;
const twoCol = shell('account-multiple-outline', `${head}<div style="display: flex; gap: 22px; align-items: flex-start"><div style="flex-grow: 1; min-width: 0">${record}</div>${decide}</div>`);
const search = shell('account-multiple-outline', `<h1 style="margin: 0 0 14px; font-size: 24px; font-weight: 700; color: ${INK}">Users</h1><div style="display: flex; gap: 8px; max-width: 640px"><span style="height: 40px; padding: 0 12px; border: 1px solid ${OUT}; border-radius: 10px; display: flex; align-items: center; gap: 4px; font-size: 14px; color: ${INK}">Name <i-con name="menu-down" size="18" color="${INK}"></i-con></span><span style="flex-grow: 1; height: 40px; padding: 0 12px; border: 1px solid ${NAVY}; border-radius: 10px; display: flex; align-items: center; gap: 8px; font-size: 14px; color: ${INK}"><i-con name="magnify" size="20" color="${INK}"></i-con>kari</span></div><div style="margin-top: 16px; border: 1px solid ${SOFT}; border-radius: 14px; overflow: hidden; max-width: 860px">${[['KH', 'Karim Haddad', 'Active', '', 'Sep 2026'], ['KS', 'Karine Saad', 'Active', 'Moderator', 'Sep 2026'], ['KA', 'Karim Azar', 'Suspended', '', 'Oct 2026']].map(([i, n, st, r, d], k) => `<div style="display: grid; grid-template-columns: 1.6fr 1fr 1fr 1fr; align-items: center; padding: 12px 16px; ${k ? `border-top: 1px solid ${SOFT};` : ''} font-size: 14px; color: ${INK}"><span style="display: flex; align-items: center; gap: 10px"><span style="width: 30px; height: 30px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 11px; font-weight: 600; display: flex; align-items: center; justify-content: center">${i}</span>${n}</span><span>${st === 'Suspended' ? tag('Suspended', true) : tag(st)}</span><span>${r}</span><span>${d}</span></div>`).join('')}</div>`);
const staff = shell('account-multiple-outline', `<div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 14px"><h1 style="margin: 0; font-size: 24px; font-weight: 700; color: ${INK}">Staff</h1><span style="height: 36px; padding: 0 14px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600"><i-con name="plus" size="18" color="#FFFFFF"></i-con>Add staff</span></div><div style="border: 1px solid ${SOFT}; border-radius: 14px; overflow: hidden"><div style="display: grid; grid-template-columns: 1.4fr 1fr 1fr 1fr 80px; padding: 10px 16px; background: #F7F7FA; font-size: 12px; font-weight: 600; color: ${MUTED}"><span>Name</span><span>Role</span><span>Granted by</span><span>Last sign-in</span><span>Code</span></div>${[['Nadine Sfeir', 'Moderator', 'Elie Khoury', '16 Oct'], ['Karine Saad', 'Moderator', 'Elie Khoury', '14 Oct'], ['Elie Khoury', 'Admin', '—', '16 Oct']].map((r) => `<div style="display: grid; grid-template-columns: 1.4fr 1fr 1fr 1fr 80px; align-items: center; padding: 12px 16px; border-top: 1px solid ${SOFT}; font-size: 14px; color: ${INK}">${r.map((c) => `<span>${c}</span>`).join('')}<span><i-con name="check" size="18" color="${TEAL}"></i-con></span></div>`).join('')}</div>`);

const U_OPTS = [
  { key: 'U1', name: 'One list, buttons at the end (06)', view: oneList,
    says: `06 §9.5's fields as label and value rows, then the sanction buttons (Ban in red, admins only). Simple; deciding means scrolling to the end.` },
  { key: 'U2', name: 'Chosen · record left, Decide right', chosen: true, view: twoCol,
    says: `Your choice (S0-137). The same two columns as a report (S0-136): the record on the left, the Decide panel on the right with the sanctions, the reason and one button named after the choice. One way of working across the console.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 420) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${o.view}${says(o.says)}</div>`);
const fixed = (n, v, t) => cardBox(`${keyHead({ key: '✓', name: n })}<div style="display: flex; gap: 32px; align-items: flex-start">${v}${says(t)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ console users</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 13 of 13 · Admin console · C: users and staff</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Members and staff</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (06 §9.5–§9.6; S0-136): find a member by full e-mail or three letters of a name, never a full list; a member's page never shows places, trips, chats or who they blocked; the e-mail only to admins; staff granted and removed by admins with a typed confirmation. Chosen (S0-137): U2, the record on the left and the Decide panel on the right.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-137</span></span>
</header>
${h2('1 · Search', 'For checking')}
${fixed('Already decided: finding a member (C05)', search, `06 §9.5: Name or E-mail, then the query; up to 20 results; no list without a query and nothing in the address bar.`)}
${h2('2 · A member’s page (U)', 'Nadine opens Karim Haddad')}
${U_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('3 · Staff', 'For checking')}
${fixed('Already decided: staff and roles (C06)', staff, `06 §9.6, admins only: who is staff, their role, who granted it, last sign-in, whether their code is set up; Add staff searches a member, picks Moderator or Admin, and asks to type GRANT.`)}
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
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
