// Section 12, sub-section E: X7, the comforts (05 §5.K) (Step 0, Fri 16 Oct 2026; A by S0-129, B by S0-130, C by S0-131, D by S0-132).
//   node make-board.mjs -> design/canvas-src/S12-Comforts.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 §5.K; S0-87/S0-91 saved searches as "Saved rides" under Recent on M22; S7 instant booking; S0-122 push texts;
// S0-125 Notifications in Settings). Open:
//   G a group chat per trip (05's M71) or one-to-one chats only.
//   P place-name search in the pin picker: a search bar on top of the map, or 05's full-height sheet.
// CHOSEN (same day, S0-133): G1 and P1. The options generator is kept in the S0-133 backup (G2, P2 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, SOFT, T, aStatus, iStatus } from '../list-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { frame, map, back, GLASS } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S12-Comforts.src.html');
const H = Number(process.env.BOARD_H || 3434);   // the measured height (measure.sh S12-Comforts 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#767680';
const push = (ios, title, inner, b = '') => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, title)}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 110 : 92}px; bottom: 0; overflow: hidden; display: flex; flex-direction: column">${inner}</div>${b}`);
const ini = (t, px = 32) => `<span aria-hidden="true" style="width: ${px}px; height: ${px}px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 11px; font-weight: 600; box-shadow: 0 0 0 2px #FFFFFF; display: flex; align-items: center; justify-content: center">${t}</span>`;
const bubble = (ios, who, t, mine = false) => `<div style="display: flex; flex-direction: column; align-items: ${mine ? 'flex-end' : 'flex-start'}; gap: 2px">${who && !mine ? `<span style="${T(ios).cap}; color: ${MUTED}; padding-left: 4px">${who}</span>` : ''}<span style="max-width: 250px; padding: 10px 14px; border-radius: 18px; background: ${mine ? TINT : FILL}; ${T(ios).body}; color: ${INK}">${t}</span></div>`;
const group = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}<div style="position: absolute; left: 0; right: 0; top: ${ios ? 54 : 24}px; height: 64px; display: flex; align-items: center; gap: 10px; padding: 0 12px; border-bottom: 1px solid ${SOFT}"><i-con name="${ios ? 'chevron-left' : 'arrow-left'}" size="24" color="${NAVY}"></i-con><span style="display: flex">${ini('KH')}<span style="margin-left: -6px">${ini('MK')}</span><span style="margin-left: -6px">${ini('RF')}</span></span><span style="display: flex; flex-direction: column"><span style="${T(ios).secStrong}; color: ${INK}">Monday’s ride · 3 people</span><span style="${T(ios).cap}; color: ${MUTED}">Mon 12 Oct · To CST 07:30</span></span></div><div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 140 : 110}px; display: flex; flex-direction: column; gap: 10px">${bubble(ios, 'Karim', 'Leaving in 5 minutes')}${bubble(ios, 'Rami', 'I’m at the bus stop')}${bubble(ios, '', 'On my way down!', true)}</div><div style="position: absolute; left: 12px; right: 12px; bottom: ${ios ? 34 : 20}px; display: flex; gap: 8px; align-items: center"><span style="flex-grow: 1; height: 44px; border-radius: 999px; background: ${FILL}; display: flex; align-items: center; padding: 0 16px; ${T(ios).body}; color: ${MUTED}">Message</span><span style="width: 44px; height: 44px; border-radius: 999px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="send" size="20" color="#FFFFFF"></i-con></span></div>`);

const RES = [['map-marker-outline', 'Jal el Dib roundabout', 'Jal el Dib'], ['map-marker-outline', 'Jal el Dib, Sagesse school', 'Jal el Dib'], ['city-variant-outline', 'Jal el Dib', 'Area, Metn']];
const res = (ios) => RES.map(([i, t, s]) => `<div role="button" style="display: flex; align-items: center; gap: 14px; min-height: 56px; border-bottom: 1px solid ${SOFT}"><i-con name="${i}" size="22" color="${INK}"></i-con><span style="display: flex; flex-direction: column"><span style="${T(ios).body}; color: ${INK}">${t}</span><span style="${T(ios).sec}; color: ${MUTED}">${s}</span></span></div>`).join('');
const field = (ios, q) => `<div style="display: flex; align-items: center; gap: 10px; height: 52px; padding: 0 14px; border-radius: ${ios ? 14 : 28}px; background: #FFFFFF; box-shadow: 0px 2px 10px rgba(17,26,85,0.14)"><i-con name="magnify" size="22" color="${INK}"></i-con><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${q}</span><i-con name="close" size="20" color="${MUTED}"></i-con></div>`;
const topBarSearch = (ios) => frame(ios, `${map(ios, 600)}${ios ? iStatus : aStatus}<div style="position: absolute; left: 12px; right: 12px; top: ${ios ? 60 : 32}px; display: flex; flex-direction: column; gap: 8px">${field(ios, 'Jal el D')}<div style="padding: 4px 14px; border-radius: 16px; background: #FFFFFF; box-shadow: 0px 4px 14px rgba(17,26,85,0.12)">${res(ios)}</div></div>`);
const sheetSearch = (ios) => frame(ios, `${map(ios, 600)}${ios ? iStatus : aStatus}${back(ios)}<div style="position: absolute; left: 0; right: 0; top: ${ios ? 120 : 90}px; bottom: 0; border-radius: 28px 28px 0 0; background: #FFFFFF; box-shadow: 0px -4px 16px rgba(17,26,85,0.12); padding: 8px 16px 0; display: flex; flex-direction: column; gap: 10px"><span style="align-self: center; width: 32px; height: 4px; border-radius: 2px; background: ${OUT}; opacity: 0.4"></span><span style="${T(ios).name}; color: ${INK}">Search a place</span>${field(ios, 'Jal el D').replace('box-shadow: 0px 2px 10px rgba(17,26,85,0.14)', `border: 1px solid ${OUT}`)}${res(ios)}</div>`);
const sw = (on) => `<span style="width: 52px; height: 32px; flex-shrink: 0; border-radius: 999px; background: ${on ? NAVY : FILL}; ${on ? '' : `box-shadow: inset 0 0 0 2px ${OUT};`} position: relative"><span style="position: absolute; ${on ? 'right: 4px' : 'left: 6px'}; top: ${on ? 4 : 8}px; width: ${on ? 24 : 16}px; height: ${on ? 24 : 16}px; border-radius: 999px; background: ${on ? '#FFFFFF' : OUT}"></span></span>`;
const notif = (ios) => push(ios, 'Notifications', `<div style="height: 8px"></div>${[['Requests and invites', true], ['Trip changes and cancellations', true], ['Reminders before a trip', true], ['Messages', true], ['Saved rides', false]].map(([t, on]) => `<div style="display: flex; align-items: center; gap: 12px; min-height: 56px; border-bottom: 1px solid ${SOFT}"><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${t}</span>${sw(on)}</div>`).join('')}<span style="padding-top: 12px; ${T(ios).sec}; color: ${MUTED}">Safety and account notices always come through.</span>`);

const G_OPTS = [
  { key: 'G1', name: 'Chosen · a group chat per trip (05)', chosen: true, phones: [['Android', group(false)], ['iPhone', group(true)]],
    says: `Your choice (S0-133). Besides the one-to-one chats, everyone booked on a trip shares one group ("Monday's ride · 3 people"), names over the bubbles; a passenger who cancels leaves it at once. Handy for "leaving in 5 minutes" to all.` },
  { key: 'G2', name: 'One-to-one chats only', phones: [],
    says: `No group: each passenger chats with the driver alone, as now (S0-119, S0-120). Passengers never see each other's messages and nobody gets a phone full of chatter; the driver's "I'm here" already reaches everyone. One less thing to moderate.` },
];
const P_OPTS = [
  { key: 'P1', name: 'Chosen · a search bar on the map', chosen: true, phones: [['Android', topBarSearch(false)], ['iPhone', topBarSearch(true)]],
    says: `Your choice (S0-133). A floating search bar at the top of the pin picker, results dropping under it, like Google Maps. Picking one moves the map there; you then place the pin on the corner.` },
  { key: 'P2', name: 'A full-height sheet (05)', phones: [['Android', sheetSearch(false)], ['iPhone', sheetSearch(true)]],
    says: `05: "Search a place" opens a sheet over the map with the field and the results. More room for results; the map is hidden while you type.` },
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
const notifRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: notification types (M65)' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', notif(false))}${says(`05 M65, from Settings' Notifications (S0-125): one switch per kind; safety and account notices cannot be turned off. Saved rides (S0-91) and instant booking (section 7) are already designed.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ comforts</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 12 of 13 · Extras · E: comforts (X7)</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">The small extras</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 §5.K; S0-87, S0-91, S0-125; section 7): saved rides under Recent with a push when one matches; instant booking for drivers who want it; the offline trip card for booked trips; per-type notification switches. Chosen (S0-133): G1, a group chat per trip; P1, a search bar on the map.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-133</span></span>
</header>
${h2('1 · Group chat (G)', 'Karim, Maya and Rami on Monday\'s ride')}
${G_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · Searching a place (P)', 'Maya types "Jal el D" in the pin picker')}
${P_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('3 · Notification types', 'For checking')}
${notifRow}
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
export { topBarSearch, notif };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
