// Section 8, sub-section C: a request or an invite, to accept or decline (M29) (Step 0, Thu 15 Oct 2026; A by S0-106, B by S0-107).
//   node make-board.mjs -> design/canvas-src/S8-Accept.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M29: the map with the current route and the new route dashed through the new stop, the other member's name with
// the check, what the stop changes, the note, Accept (a late risk is acknowledged first: "Accept anyway"), Decline with no reason, the
// stale and closed states; S0-107: the To answer row opens this screen; S0-104: a confirmation sheet only for a late risk; S0-95: the
// driver sees a requester's exact point; S0-66 the map sheet and its bar; S0-93 no chevron). New render s8-m29 (map-lab, zoom 14 on Jal
// el Dib: Karim's route solid, the route through the stop dashed where it differs; page.html's new dashed option). Open:
//   A where Decline goes: beside Accept in the bar, or as red text in the sheet with Accept alone in the bar.
// CHOSEN (same day, S0-108): A1 "Beside Accept" (recommended). The options generator is kept outside the repo in the S0-108 backup
// (A2 stays below, unused).
// S0-109 (Thu 15 Oct 2026): the student: "what is the answer by 7 10 thing ... also the yellow warning is ugly"; the deadline is dropped from
// requests and invites (How CoUSJ works explains that they expire), and the late warning is a plain red line with the clock icon, no fill.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, T, frame, back, BAR, SHADOW_UP, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { credit, handle } from '../results-lab/make-board.mjs';
import { scrim, sheetGrab, titleStyle, outlinedBtn } from '../detail-lab/make-board.mjs';
import { statusOver } from '../home-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S8-Accept.src.html');
const H = Number(process.env.BOARD_H || 2432);   // the measured height (measure.sh S8-Accept 1840)
const W = 1840;
const TAUPE = '#6B5B4C', WARN = '#FFDEA6', ON_WARN = '#281800', RED = '#BA1A1A';
const k = (ios) => (ios ? 393 / 360 : 1);
const s = (ios) => T(ios);
const PICK = { x: 180, y: 235 };   // __info.probe of the s8-m29 render (Jal el Dib)

// the stop: for the driver, the requester's exact point as the taupe request teardrop (07 RequestPinMarker); for the passenger, their own teal pin
const stopPin = (ios, mine) => { const x = Math.round(PICK.x * k(ios)), y = Math.round(PICK.y * k(ios)), c = mine ? TEAL : TAUPE; return `<span aria-hidden="true" style="position: absolute; left: ${x - 22}px; top: ${y - 44}px; width: 44px; height: 44px"><i-con name="map-marker" size="44" color="${c}"></i-con><span style="position: absolute; left: 12px; top: 7px; width: 20px; height: 20px; border-radius: 999px; background: #FFFFFF; display: flex; align-items: center; justify-content: center"><i-con name="${mine ? 'account' : 'account-clock'}" size="14" color="${c}"></i-con></span></span>`; };
const mapPic = (ios, mine) => `<div aria-hidden="true" style="position: absolute; inset: 0; background: #F4F3F0"></div><img src="asset:s8-m29" alt="" style="position: absolute; left: 0; top: 0; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k(ios))}px; display: block">${stopPin(ios, mine)}`;

const check = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="18" color="${TEAL}"></i-con></span>`;
const avatar = (ios, ini) => `<span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${st(ios).f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">${ini}</span>`;
const line = (ios, icon, t) => `<span style="display: flex; align-items: center; gap: 10px; ${s(ios).sec}; font-size: ${ios ? 15 : 14}px; color: ${INK}"><i-con name="${icon}" size="20" color="${MUTED}"></i-con><span>${t}</span></span>`;
const lateStrip = (ios) => `<span role="note" style="display: flex; align-items: center; gap: 10px; ${s(ios).secStrong}; font-size: ${ios ? 15 : 14}px; color: ${RED}"><i-con name="clock-alert-outline" size="20" color="${RED}"></i-con>3 min after your promise (07:55)</span>`;   // S0-109: a plain red line
const noteQuote = (ios, t) => `<span style="display: flex; gap: 10px; padding: 10px 12px; border-radius: 12px; background: #F3F3F8; ${s(ios).sec}; color: ${INK}"><i-con name="message-text-outline" size="18" color="${MUTED}"></i-con><span>"${t}"</span></span>`;

const PEOPLE = {
  maya: { ini: 'MK', name: 'Maya Khoury', v: true, head: 'asks for a seat', sub: 'Mon 12 Oct · to CST', lines: [['map-marker-account-outline', 'Jal el Dib, by the bus stop'], ['car-clock', 'Adds 3 min · at CST 07:55, your promise 07:55']], note: 'I\'ll wait at the bus stop.' },
  elie: { ini: 'NS', name: 'Nour Saliba', v: false, head: 'asks for a seat', sub: 'Mon 12 Oct · to CST', lines: [['map-marker-account-outline', 'Jal el Dib, near the school'], ['car-clock', 'Adds 6 min · at CST about 07:58']], late: true },
  karim: { ini: 'KH', name: 'Karim Haddad', v: true, head: 'invites you', sub: 'Mon 12 Oct · to CST', lines: [['clock-outline', 'Pickup 07:39 – 07:43 · arrives by 07:55'], ['cash', '$1.65 per seat']], mine: true },
};
const sheetBody = (ios, p, a) => `<span style="display: flex; align-items: center; gap: 12px">${avatar(ios, p.ini)}<span style="display: flex; flex-direction: column"><span style="${st(ios).name}; color: ${INK}">${p.name}${p.v ? check : ''} <span style="font-weight: 400; color: ${INK}">${p.head}</span></span><span style="${s(ios).sec}; color: ${MUTED}">${p.sub}</span></span></span><span style="display: flex; flex-direction: column; gap: 8px">${p.lines.map(([i, t]) => line(ios, i, t)).join('')}</span>${p.late ? lateStrip(ios) : ''}${p.note ? noteQuote(ios, p.note) : ''}${a === 'A2' ? `<span role="button" style="align-self: flex-start; min-height: 44px; display: flex; align-items: center; ${s(ios).secStrong}; color: ${RED}">Decline</span>` : ''}`;
const sheetH = (p, a) => 24 + 48 + 10 + p.lines.length * 28 + (p.late ? 28 : 0) + (p.note ? 52 : 0) + (a === 'A2' ? 48 : 0) + 20;
const bar = (ios, a, acceptLab = 'Accept') => `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${a === 'A1' ? `<span style="display: grid; grid-template-columns: 1fr 1.4fr; gap: 12px">${outlinedBtn(ios, 'Decline')}${button(ios, acceptLab, 'check')}</span>` : button(ios, acceptLab, 'check')}</div>`;
const m29 = (ios, who, a, overlay = '') => {
  const p = PEOPLE[who], fh = ios ? 852 : 800, r = ios ? 34 : 28, top = fh - BAR(ios) - ((ios ? 26 : 44) + sheetH(p, a));
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show more')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column; gap: 12px">${sheetBody(ios, p, a)}</div></div>`;
  return frame(ios, `${mapPic(ios, p.mine)}${statusOver(ios)}${back(ios)}${credit(ios, top)}${sheet}${bar(ios, a)}${overlay}`);
};
const confirmLate = (ios) => `${scrim}<div role="dialog" aria-label="Accept anyway?" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 14px">${sheetGrab(ios)}<span style="${titleStyle(ios)}; color: ${INK}">Accept anyway?</span><span style="${st(ios).sec}; color: ${INK}">With Nour Saliba's stop you'd reach CST Mar Roukoz at about 07:58, 3 min after your promise (07:55). The late-arrival rules still apply.</span><span style="display: flex; flex-direction: column; gap: 12px; margin-top: 4px">${button(ios, 'Accept anyway', 'check')}${outlinedBtn(ios, 'Cancel')}</span></div>`;

const A_OPTS = [
  { key: 'A1', name: 'Chosen · Decline beside Accept', chosen: true,
    a: () => m29(false, 'maya', 'A1'), al: 'Android · the driver: Maya asks for a seat', i: () => m29(true, 'karim', 'A1'), il: 'iPhone · the passenger: Karim invites you',
    says: `Your choice (S0-108). The two answers side by side in the bar, Decline outlined, Accept filled and a little wider. The map shows your route and, dashed, the way through the new stop: the driver sees the requester's exact point (taupe, as a request), the passenger their own pickup (teal). The sheet: who and what they ask, the stop and what it changes (for a passenger, the pickup time and the price), and the note if there is one. Declining needs no reason. Not chosen: A2, Decline as red text.` },
  { key: 'A2', name: 'Accept in the bar, Decline as red text',
    a: () => m29(false, 'maya', 'A2'), al: 'Android · the driver', i: () => m29(true, 'karim', 'A2'), il: 'iPhone · the passenger',
    says: `Accept alone in the bar, full width; Decline as quiet red text at the foot of the sheet, as Remove my request and Withdraw are (S0-99, S0-107). Accept stands out more; Decline is still one tap, but further from the thumb.` },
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
const lateRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: a stop that makes you late' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · Nour would make you late', m29(false, 'elie', 'A1'))}${col('iPhone · after tapping Accept', m29(true, 'elie', 'A1', confirmLate(true)))}${says(`05 and S0-104: the late risk is said on the request (a plain red line with the clock, "3 min after your promise (07:55)", S0-109), and Accept asks first: "Accept anyway?", when you'd arrive and that the late-arrival rules still apply, Accept anyway / Cancel. If the trip changed meanwhile, the numbers are recomputed before you can accept (05's stale state); a full trip or a withdrawn request closes the screen's actions.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ accept a request</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 8 of 13 · Requests and trips · C: accept or decline</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Yes or no, with the full picture</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M29; S0-66, S0-93, S0-95, S0-104, S0-107): a request or an invite opens on the map, your route and the way through the new stop dashed; the sheet says who, what it changes, and the note; a late risk is shown and asked about before accepting; declining needs no reason. Chosen (S0-108): A1, Decline beside Accept in the bar.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Thu 15 Oct 2026 · S0-108</span></span>
</header>
${h2('1 · Accept and Decline (A)', 'A request on your trip; an invite to you')}
${A_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · When it makes you late', 'For checking')}
${lateRow}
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
export { m29, confirmLate, PEOPLE };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
