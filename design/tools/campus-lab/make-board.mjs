// Section 13, sub-section D: campuses (C07), calendar (C08), rules (C09) and app settings (C10) in the console (Step 0, Fri 16 Oct 2026;
// A by S0-135, B by S0-136, C by S0-137).
//   node make-board.mjs -> design/canvas-src/S13-Campuses.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (06 §9.7: every campus with code, names, reference point, geofence or fallback circle, gates; closing a campus in use is
// refused; moving the point over 500 m asks to type MOVE; "View on OpenStreetMap"; §9.8 the holiday list; §9.9–§9.10 versioned settings
// with a diff before saving; S0-136b no small grey helper lines). Open:
//   K a campus page: 06's form with the OpenStreetMap link only, or the form beside a small map preview of the point and the outline.
// CHOSEN (same day, S0-138): K2 (recommended). The options generator is kept in the S0-138 backup (K1 stays below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, RED, SOFT } from '../list-lab/make-board.mjs';
import { shell, tag } from '../moderation-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S13-Campuses.src.html');
const H = Number(process.env.BOARD_H || 4060);   // the measured height (measure.sh S13-Campuses 1840)
const W = 1840;
const OUT = '#C7C5D0';
const shellA = (a, i) => shell(a, i).replace('Nadine Sfeir', 'Elie Khoury').replace('Moderator · Sign out', 'Admin · Sign out');
const th = (cols, heads) => `<div style="display: grid; grid-template-columns: ${cols}; gap: 10px; padding: 10px 16px; background: #F7F7FA; font-size: 12px; font-weight: 600; color: ${MUTED}">${heads.map((h) => `<span>${h}</span>`).join('')}</div>`;
const tr = (cols, cells) => `<div style="display: grid; grid-template-columns: ${cols}; gap: 10px; align-items: center; padding: 11px 16px; border-top: 1px solid ${SOFT}; font-size: 14px; color: ${INK}">${cells.map((c) => `<span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${c}</span>`).join('')}</div>`;
const table = (cols, heads, rows) => `<div style="border: 1px solid ${SOFT}; border-radius: 14px; overflow: hidden">${th(cols, heads)}${rows.map((r) => tr(cols, r)).join('')}</div>`;
const titleBar = (t, btn) => `<div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 14px"><h1 style="margin: 0; font-size: 24px; font-weight: 700; color: ${INK}">${t}</h1>${btn ? `<span style="height: 36px; padding: 0 14px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600"><i-con name="plus" size="18" color="#FFFFFF"></i-con>${btn}</span>` : ''}</div>`;
const C = '1.6fr 70px 1fr 1fr 1fr 90px';
const campuses = shellA('school-outline', `${titleBar('Campuses', 'Add campus')}${table(C, ['Campus', 'Code', 'Trips, 7 days', 'Open pins', 'Outline', 'Status'], [['CST Mar Roukoz', 'CST', '42', '9', 'Outline', tag('Open')], ['CSM Medical Sciences', 'CSM', '18', '4', 'Circle', tag('Open')], ['CSS Social Sciences', 'CFDSS', '11', '2', 'Circle', tag('Open')], ['CSH Huvelin', 'CSH', '6', '1', 'Outline', tag('Open')], ['Zahlé', 'CZB', '0', '0', 'Circle', tag('Open')]])}`);
const field = (l, v, w = '') => `<div style="display: flex; flex-direction: column; gap: 4px; ${w}"><span style="font-size: 12px; color: ${MUTED}">${l}</span><span style="height: 38px; box-sizing: border-box; padding: 0 12px; border: 1px solid ${OUT}; border-radius: 10px; display: flex; align-items: center; font-size: 14px; color: ${INK}">${v}</span></div>`;
const toggle = `<div style="display: flex; align-items: center; justify-content: space-between; padding: 6px 0"><span style="font-size: 14px; color: ${INK}">Open</span><span style="width: 44px; height: 26px; border-radius: 999px; background: ${NAVY}; position: relative"><span style="position: absolute; right: 3px; top: 3px; width: 20px; height: 20px; border-radius: 999px; background: #FFFFFF"></span></span></div>`;
const head = `<div style="display: flex; align-items: center; gap: 10px; padding-bottom: 14px"><i-con name="arrow-left" size="20" color="${NAVY}"></i-con><h1 style="margin: 0; font-size: 22px; font-weight: 700; color: ${INK}">CSM Medical Sciences</h1>${tag('Open')}<span style="margin-left: auto; display: flex; gap: 18px; font-size: 14px"><span style="color: ${NAVY}; font-weight: 600; border-bottom: 2px solid ${NAVY}; padding-bottom: 4px">Details</span><span style="color: ${INK}">Gates and pickup points</span></span></div>`;
const form = `<div style="display: flex; flex-direction: column; gap: 12px">${field('Name', 'Medical Sciences Campus')}<div style="display: flex; gap: 10px">${field('Short name', 'CSM Medical Sciences', 'flex: 2')}${field('Code', 'CSM', 'flex: 1')}</div>${field('Address', 'Damascus Road, Beirut')}<div style="display: flex; gap: 10px">${field('Latitude', '33.88315', 'flex: 1')}${field('Longitude', '35.51194', 'flex: 1')}</div>${field('Outline', 'None · 300 m circle')}${toggle}</div>`;
const save = `<span style="height: 40px; padding: 0 22px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; font-size: 14px; font-weight: 600">Save</span>`;
const osm = `<span style="font-size: 14px; font-weight: 600; color: ${NAVY}">View on OpenStreetMap ↗</span>`;
const k1 = shellA('school-outline', `${head}<div style="max-width: 560px">${form}<div style="display: flex; align-items: center; gap: 18px; padding-top: 16px">${save}${osm}</div></div>`);
const preview = `<div style="position: relative; width: 340px; height: 340px; flex-shrink: 0; border-radius: 16px; overflow: hidden; border: 1px solid ${SOFT}"><img src="asset:s6-pin-gemmayzeh" alt="Map preview around the campus point" style="position: absolute; left: -10px; top: -200px; width: 360px; display: block"><span style="position: absolute; left: 50%; top: 50%; width: 180px; height: 180px; margin: -90px 0 0 -90px; border-radius: 999px; border: 2px solid ${NAVY}; background: rgba(35,44,105,0.10)"></span><span style="position: absolute; left: 50%; top: 50%; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 999px; background: ${NAVY}; box-shadow: 0 0 0 3px #FFFFFF"></span><span style="position: absolute; left: 10px; bottom: 10px; padding: 4px 8px; border-radius: 8px; background: rgba(255,255,255,0.9); font-size: 12px; color: ${INK}">OpenFreeMap © OpenMapTiles Data from OpenStreetMap</span></div>`;
const k2 = shellA('school-outline', `${head}<div style="display: flex; gap: 24px; align-items: flex-start"><div style="flex-grow: 1; min-width: 0">${form}<div style="display: flex; align-items: center; gap: 18px; padding-top: 16px">${save}${osm}</div></div>${preview}</div>`);
const cal = shellA('calendar-outline', `${titleBar('Calendar', 'Add date')}${table('110px 1.6fr 1fr 1.2fr 100px', ['Date', 'Name', 'Kind', 'Campus', 'Status'], [['Sat 22 Nov', 'Independence Day', 'Public', 'All campuses', tag('Confirmed')], ['Thu 25 Dec', 'Christmas', 'Public', 'All campuses', tag('Confirmed')], ['Mon 19 Jan', 'Saint Joseph’s Day', 'USJ', 'All campuses', tag('Confirmed')], ['Fri 20 Mar', 'Eid al-Fitr', 'Public', 'All campuses', tag('To confirm', true)], ['Tue 3 Feb', 'Campus closed', 'Closure', 'CZB Zahlé', tag('Confirmed')]])}`);
const setRow = (k, v) => `<div style="display: grid; grid-template-columns: 1.6fr 1fr 70px; align-items: center; padding: 12px 16px; border-top: 1px solid ${SOFT}; font-size: 14px; color: ${INK}"><span>${k}</span><span style="font-variant-numeric: tabular-nums">${v}</span><span style="font-size: 13px; font-weight: 600; color: ${NAVY}">Edit</span></div>`;
const rules = shellA('tune-variant', `${titleBar('Rules', '')}<span style="display: block; font-size: 13px; font-weight: 600; color: ${MUTED}; padding-bottom: 8px">Requests and cancellations</span><div style="border: 1px solid ${SOFT}; border-radius: 14px; overflow: hidden; margin-bottom: 18px">${setRow('Requests close before departure', '15 min').replace('border-top', 'border-top-color: transparent; border-top')}${setRow('Late cancellation from', '2 h before')}${setRow('Seats per trip, at most', '4')}</div><span style="display: block; font-size: 13px; font-weight: 600; color: ${MUTED}; padding-bottom: 8px">Arrival</span><div style="border: 1px solid ${SOFT}; border-radius: 14px; overflow: hidden">${setRow('Late arrival after the promise', '5 min').replace('border-top', 'border-top-color: transparent; border-top')}${setRow('Campus circle when no outline', '300 m')}</div>`);

const K_OPTS = [
  { key: 'K1', name: 'The form and an OpenStreetMap link (06)', view: k1,
    says: `06 §9.7: the fields, the Open switch, Save, and "View on OpenStreetMap" to check the point in a new tab. No map in the console.` },
  { key: 'K2', name: 'Chosen · the form beside a map preview', chosen: true, view: k2,
    says: `Your choice (S0-138). The same form with a small map beside it showing the reference point and the outline or the 300 m circle, refreshed as the numbers change. A wrong point is seen at once, before it moves every ETA; still no dragging on the map.` },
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
<title>CoUSJ console setup</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 13 of 13 · Admin console · D: campuses, calendar, rules, settings</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Setting things up</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (06 §9.7–§9.10): admins edit every campus (moderators read); a campus in use cannot be closed; moving its point far asks to type MOVE; holidays and closures are a dated list; rules and settings are values with an Edit that shows old and new before saving, each change with a reason. Chosen (S0-138): K2, the campus form beside a map preview.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-138</span></span>
</header>
${h2('1 · Campuses', 'For checking')}
${fixed('Already decided: the campus list (C07)', campuses, `Every campus with its code, trips in the next 7 days, open pins, whether it has an outline or the 300 m circle, and its status. Add campus creates it closed.`)}
${h2('2 · A campus page (K)', 'Elie, an admin, opens CSM')}
${K_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('3 · Calendar and rules', 'For checking')}
${fixed('Already decided: the calendar (C08)', cal, `Public and USJ holidays for every campus, closures for one; moon-dependent dates stay "To confirm" until an admin confirms them. Repeating trips skip these dates.`)}
${fixed('Already decided: rules and settings (C09, C10)', rules, `Values grouped by topic, each with Edit; saving shows the old and the new value and asks for a reason. App settings use the same page.`)}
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
