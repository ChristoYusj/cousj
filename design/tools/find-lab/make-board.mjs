// Section 7, sub-section E: Find passengers (M28), the driver's view of ride requests on the route (Step 0, Wed 14 Oct 2026; A to D by
// S0-100 to S0-103).
//   node make-board.mjs -> design/canvas-src/S7-Find.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M28; 08 V-3 with S0-96: requests reach drivers as approximate areas with the name and the verified check, the exact
// point only once the passenger accepts an invite; S0-95's area rule (250 m, shifted centre, >= 100 m, merged); 07 RequestPinMarker:
// the taupe of map.pinOther, never the numbered white circle of a booked stop; the map chip carries the time only, no name (05 M28);
// S0-66: Invite in the bar for the selected row, at every height; S0-93 no chevron; S0-59: the empty state). The trip is Karim
// Haddad's (S0-100 to S0-103): leave 07:30, at CST Mar Roukoz by 07:55, usually 22 min. Two fictitious requests: Maya Khoury near
// Jal el Dib (arrive by 07:55, adds 3 min) and Elie Nassar near Sin El Fil (arrive by 08:00, adds 6 min: Karim would reach CST at
// 07:58, 3 min after his promise). New render s7-m28 (map-lab, routes=direct, page.html's new probe option gives the requests' px).
// Open:
//   I what Invite does: send at once (a confirmation only when it makes you late), or a short sheet first (like "Request a seat").
// CHOSEN (Thu 15 Oct 2026, S0-104): I1 "Sends at once" (not the recommended I2). The options generator is kept outside the repo in the
// S0-104 backup as find-lab-options-v1.mjs (I2 stays below, unused).
// S0-109 (Thu 15 Oct 2026): the student: "what is the answer by 7 10 thing ... also the yellow warning is ugly"; the deadline is dropped from
// requests and invites (How CoUSJ works explains that they expire), and the late warning is a plain red line with the clock icon, no fill.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, T, frame, back, BAR, SHADOW_UP, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { credit, handle } from '../results-lab/make-board.mjs';
import { scrim, sheetGrab, titleStyle, outlinedBtn, noteField } from '../detail-lab/make-board.mjs';
import { statusOver } from '../home-lab/make-board.mjs';
import { barWith } from '../seats-lab/make-board.mjs';
import { snackbar } from '../publish-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S7-Find.src.html');
const H = Number(process.env.BOARD_H || 3460);   // the measured height (measure.sh S7-Find 1840)
const W = 1840;
const FILL = '#EBECF2', TAUPE = '#6B5B4C', WARN = '#FFDEA6', ON_WARN = '#281800';
const k = (ios) => (ios ? 393 / 360 : 1);
const s = (ios) => T(ios);
const REQ = [
  { ini: 'MK', name: ['Maya', 'Khoury'], v: true, area: 'Near Jal el Dib', by: '07:55', adds: 3, late: 0, x: 195, y: 275 },
  { ini: 'EN', name: ['Elie', 'Nassar'], v: false, area: 'Near Sin El Fil', by: '08:00', adds: 6, late: 3, x: 89, y: 356 },
];

// ---------- the map: the request badges (an area of 250 m is ~7 px at this zoom, so only the badge shows) and their time chips ----------
const reqBadge = (ios, r, sel) => { const x = Math.round(r.x * k(ios)), y = Math.round(r.y * k(ios)), d = sel ? 32 : 28; return `<span aria-hidden="true" style="position: absolute; left: ${x - d / 2}px; top: ${y - d / 2}px; width: ${d}px; height: ${d}px; box-sizing: border-box; border-radius: 999px; background: ${TAUPE}; border: 2px solid #FFFFFF; box-shadow: ${sel ? `0px 0px 0px 2px ${NAVY}, ` : ''}0px 2px 6px rgba(17,26,85,0.3); display: flex; align-items: center; justify-content: center"><i-con name="account-clock" size="${sel ? 18 : 16}" color="#FFFFFF"></i-con></span><span style="position: absolute; left: ${x + d / 2 + 4}px; top: ${y - 12}px; height: 24px; box-sizing: border-box; padding: 0 10px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 2px 6px rgba(17,26,85,0.18); display: flex; align-items: center; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 600; color: ${INK}; white-space: nowrap">by ${r.by}</span>`; };
const mapPic = (ios, sel) => `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:s7-m28" alt="" style="position: absolute; left: 0; top: 0; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k(ios))}px; display: block">${REQ.map((r, i) => reqBadge(ios, r, i === sel)).join('')}`;

// ---------- the rows ----------
const check = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="18" color="${TEAL}"></i-con></span>`;
const latePill = (ios, n) => `<span style="margin-top: 2px; display: flex; align-items: center; gap: 4px; ${s(ios).sec}; font-weight: 600; color: #BA1A1A"><i-con name="clock-alert-outline" size="16" color="#BA1A1A"></i-con>${n} min after your 07:55</span>`;   // S0-109: a plain red line
const reqRow = (ios, r, { sel = false, invited = false } = {}) => `<span role="radio" aria-checked="${sel}" style="flex-shrink: 0; display: flex; align-items: flex-start; gap: 12px; margin: 0 -8px; padding: 10px 8px; border-radius: 12px; background: ${sel ? '#F1F1F8' : 'transparent'}"><span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${st(ios).f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">${r.ini}</span><span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column"><span style="${st(ios).name}; color: ${INK}">${r.name[0]} <span style="white-space: nowrap">${r.name[1]}${r.v ? check : ''}</span></span><span style="${s(ios).sec}; color: ${MUTED}">${r.area} · by ${r.by}</span>${r.late && !invited ? latePill(ios, r.late) : ''}</span>${invited ? `<span style="flex-shrink: 0; display: flex; align-items: center; gap: 4px; padding-top: 2px; ${s(ios).sec}; font-weight: 600; color: ${NAVY}"><i-con name="check" size="18" color="${NAVY}"></i-con>Invited</span>` : `<span style="flex-shrink: 0; padding-top: 2px; ${s(ios).sec}; color: ${MUTED}">adds ${r.adds} min</span>`}</span>`;
const head = (ios, n) => `<span style="display: flex; flex-direction: column; gap: 2px; padding-bottom: 4px"><span style="${st(ios).name}; color: ${INK}">${n} passengers match</span><span style="${s(ios).sec}; color: ${MUTED}">Mon 12 Oct · To CST Mar Roukoz · leave 07:30</span></span>`;

// ---------- M28 ----------
const m28 = (ios, { level = 'peek', sel = 0, invited = [], barLab, overlay = '', snack = '' } = {}) => {
  const fh = ios ? 852 : 800, r = ios ? 34 : 28;
  const rows = level === 'peek' ? [REQ[0]] : REQ;
  const rowsH = rows.reduce((h, q, i) => h + 66 + (q.late && !invited.includes(i) ? 26 : 0), 0);
  const top = fh - BAR(ios) - ((ios ? 26 : 44) + 46 + rowsH + 16);
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, level === 'peek' ? 'Show more' : 'Show less')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column">${head(ios, 2)}${rows.map((q, i) => reqRow(ios, q, { sel: i === sel, invited: invited.includes(i) })).join('')}</div></div>`;
  const lab = barLab || `Invite ${REQ[sel].name.join(' ')}`;
  return frame(ios, `${mapPic(ios, sel)}${statusOver(ios)}${back(ios)}${credit(ios, top)}${sheet}${barWith(ios, lab, 'account-plus-outline')}${snack ? snackbar(ios, snack, fh - top + 8) : ''}${overlay}`);
};

// ---------- I1: Invite sends at once; a confirmation only when it makes you late ----------
const sheetBox = (ios, label, inner) => `${scrim}<div role="dialog" aria-label="${label}" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 14px">${sheetGrab(ios)}${inner}</div>`;
const lateConfirm = (ios) => sheetBox(ios, 'Invite anyway?', `<span style="${titleStyle(ios)}; color: ${INK}">Invite anyway?</span><span style="${st(ios).sec}; color: ${INK}">With Elie Nassar's stop you'd reach CST Mar Roukoz at about 07:58, 3 min after your promise (07:55).</span><span style="display: flex; flex-direction: column; gap: 12px; margin-top: 4px">${button(ios, 'Invite anyway', 'account-plus-outline')}${outlinedBtn(ios, 'Cancel')}</span>`);
// ---------- I2: a short sheet first ----------
const line = (ios, icon, t, color = INK) => `<span style="display: flex; align-items: center; gap: 10px; ${s(ios).sec}; font-size: ${ios ? 15 : 14}px; color: ${color}"><i-con name="${icon}" size="20" color="${MUTED}"></i-con><span>${t}</span></span>`;
const lateStrip = (ios) => `<span role="note" style="display: flex; align-items: center; gap: 8px; min-height: 36px; box-sizing: border-box; padding: 0 12px; border-radius: 8px; background: ${WARN}; color: ${ON_WARN}; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 600"><i-con name="clock-alert-outline" size="16" color="${ON_WARN}"></i-con>You'd reach CST at about 07:58, 3 min after your promise.</span>`;
const inviteSheet = (ios, r) => sheetBox(ios, `Invite ${r.name.join(' ')}`, `<span style="${titleStyle(ios)}; color: ${INK}">Invite ${r.name.join(' ')}</span><span style="display: flex; flex-direction: column; gap: 8px">${line(ios, 'map-marker-radius-outline', `${r.area} · arrive by ${r.by}`)}${line(ios, 'car-clock', r.late ? `Adds ${r.adds} min · at CST about 07:58` : `Adds ${r.adds} min · at CST by 07:55`)}</span>${r.late ? lateStrip(ios) : ''}${noteField(ios).replace('Note to the driver (optional)', `Note to ${r.name[0]} (optional)`)}${button(ios, r.late ? 'Invite anyway' : 'Send invite', r.late ? 'account-plus-outline' : 'send-outline')}`);

const I_OPTS = [
  { key: 'I1', name: 'Chosen · Invite sends at once', chosen: true,
    a: () => m28(false, { level: 'half', sel: 1, invited: [0], snack: 'Invite sent to Maya Khoury' }), al: 'Android · after inviting Maya',
    i: () => m28(true, { level: 'half', sel: 1, overlay: lateConfirm(true) }), il: 'iPhone · Elie would make you late',
    says: `Your choice (S0-104). One tap on Invite sends it: the row says "Invited" and a short "Invite sent to Maya Khoury" message shows above the sheet (Android); the next match is selected. Only when the stop would make you miss your promise does a confirmation come first (iPhone): "Invite anyway?", with when you'd arrive, Invite anyway / Cancel (05: the late risk is acknowledged). No note to the passenger. Not chosen: I2, a short sheet first.` },
  { key: 'I2', name: 'A short sheet first',
    a: () => m28(false, { level: 'half', sel: 0, overlay: inviteSheet(false, REQ[0]) }), al: 'Android · Invite Maya',
    i: () => m28(true, { level: 'half', sel: 1, overlay: inviteSheet(true, REQ[1]) }), il: 'iPhone · Invite Elie, who would make you late',
    says: `Like "Request a seat" on the passenger's side (S0-95): Invite opens a short sheet with the passenger's area and time, what the stop adds to your trip, an optional note, and Send invite (Android). When the stop makes you miss your promise, one line says by how much and the button reads "Invite anyway" (iPhone): the same sheet, no second dialog. After sending, the row says "Invited". One more tap than I1, but you see the cost of the stop before you commit, and you can say something ("I'll wait at the bus stop").` },
];

// ---------- checks ----------
const emptyM28 = (ios) => { const fh = ios ? 852 : 800, r = ios ? 34 : 28, top = fh - BAR(ios) - ((ios ? 26 : 44) + 92); const tile = `<span aria-hidden="true" style="width: 48px; height: 48px; flex-shrink: 0; border-radius: 14px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="account-search-outline" size="24" color="${INK}"></i-con></span>`;
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show more')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; gap: 14px; align-items: flex-start">${tile}<span style="${s(ios).body}; color: ${INK}">Nobody is looking along your route right now. We'll notify you when someone posts a request that fits.</span></div></div>`;
  return frame(ios, `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:s7-m28" alt="" style="position: absolute; left: 0; top: 0; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k(ios))}px; display: block">${statusOver(ios)}${back(ios)}${credit(ios, top)}${sheet}${barWith(ios, 'Back to my trip', 'arrow-left')}`); };

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col(o.al, o.a())}${col(o.il, o.i())}${says(o.says)}</div>`);
const decided = cardBox(`${keyHead({ key: '✓', name: 'Already decided: the passengers on your route' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · at peek', m28(false))}${col('iPhone · at half, Elie selected', m28(true, { level: 'half', sel: 1 }))}${says(`From Find passengers now (or the trip), the map shows your route and each matching request as a taupe badge with a clock (the request colour, not the navy of booked stops), with its time, "by 07:55", and no name (05 M28). Zoomed in, the badge sits in its 250 m area, as for stops (S0-95, S0-96): you see the exact point only once the passenger accepts your invite. The sheet: "2 passengers match", the trip, then one row per request: the name with the check when verified, the area and the arrival time, and what the stop adds to your trip. A stop that would make you miss your promise says so in a red line ("3 min after your 07:55", iPhone; S0-109); it is shown, never hidden. Tapping a row or a badge selects it; Invite in the bar acts on the selected one (S0-66).`)}</div>`);
const emptyRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: nobody yet' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · no request matches', emptyM28(false))}${says(`S0-59's empty state at peek: the icon tile and one line, "Nobody is looking along your route right now. We'll notify you when someone posts a request that fits.", and Back to my trip in the bar.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ find passengers</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 7 of 13 · Offer a ride · E: find passengers</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Who is going your way?</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M28; 08 V-3 with S0-96; S0-59, S0-66, S0-93, S0-95): requests on your route show as approximate areas with the passenger's name in the list and the time on the map, never the exact point before they accept; Invite sits in the bar for the selected request; nobody matching gives the empty state. Chosen (S0-104): I1, Invite sends at once; a confirmation only when the stop would make you late.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Thu 15 Oct 2026 · S0-104</span></span>
</header>
${h2('1 · The passengers on your route', 'For checking')}
${decided}
${h2('2 · What Invite does (I)', 'The selected request, from the bar')}
${I_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('3 · Nobody yet', 'For checking')}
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
export { REQ, reqBadge, reqRow, m28, inviteSheet, lateConfirm };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
