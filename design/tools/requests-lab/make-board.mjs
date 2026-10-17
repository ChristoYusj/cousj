// Section 8, sub-section B: the Requests tab (M13) (Step 0, Thu 15 Oct 2026; A by S0-106).
//   node make-board.mjs -> design/canvas-src/S8-Requests.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M13; S0-69 one list with the sections To answer, Sent, History (7 days); S0-59 the empty lines; S0-87 / S0-99 the
// member's ride request is a card in Sent with Remove my request in red text (confirm first), no screen of its own; S0-62 the large
// title and the red count badge on the tab; 05: accepting happens on M29, so the full impact is seen first). The member drives
// (Karim's trip, S0-100 to S0-104) and rides; the people are the fictitious ones of sections 6 and 7. Open:
//   R how a row in To answer acts: 05's inline Decline and Review, or the whole row opens the request (M29), where Accept and Decline are.
// CHOSEN (same day, S0-107): R2 "Row opens it" (recommended) with the student's change: "fix the placement and alignment of the yellow
// warning": the late risk is no longer a pill inside the text but the card's footer, a full-width amber strip, centred, as the trip cards'
// state footer (S0-71). The options generator is kept outside the repo in the S0-107 backup (R1 stays below, unused).
// S0-109 (Thu 15 Oct 2026): the student: "what is the answer by 7 10 thing ... also the yellow warning is ugly"; the deadline is dropped from
// requests and invites (How CoUSJ works explains that they expire), and the late warning is a plain red line with the clock icon, no fill.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, RED, SOFT, T, aStatus, iStatus, aMediumBar, iLargeBar, aNav, iTabBar, androidPhone, iPhone, sectionLabel } from '../list-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S8-Requests.src.html');
const H = Number(process.env.BOARD_H || 2380);   // the measured height (measure.sh S8-Requests 1840)
const W = 1840;
const FILL = '#EBECF2', WARN = '#FFDEA6', ON_WARN = '#281800', OUT = '#767680';
const check = `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="16" color="${TEAL}"></i-con></span>`;
const avatar = (ios, ini) => `<span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${T(ios).f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">${ini}</span>`;
const latePill = (ios, t) => `<span style="display: flex; align-items: center; gap: 4px; ${T(ios).secStrong}; color: ${RED}"><i-con name="clock-alert-outline" size="16" color="${RED}"></i-con>${t}</span>`;   // S0-109: a plain red line
const lateFoot = (ios, t) => `<span role="note" style="display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px; margin: 0 -4px -12px -14px; background: ${WARN}; color: ${ON_WARN}; ${T(ios).chip}"><i-con name="clock-alert-outline" size="16" color="${ON_WARN}"></i-con>${t}</span>`;   // S0-107
const smallBtn = (ios, t, filled) => `<span role="button" style="flex: 1 1 0; height: 40px; box-sizing: border-box; border-radius: 999px; ${filled ? `background: ${NAVY}; color: #FFFFFF;` : `border: 1px solid ${OUT}; color: ${NAVY};`} display: flex; align-items: center; justify-content: center; ${T(ios).secStrong}; ${filled ? 'color: #FFFFFF' : ''}">${t}</span>`;
const redText = (ios, t) => `<span role="button" style="display: flex; align-items: center; justify-content: center; min-height: 44px; border-top: 1px solid ${SOFT}; ${T(ios).secStrong}; color: ${RED}">${t}</span>`;

// a request or invite to answer
const ANSWER = [
  { ini: 'MK', name: ['Maya', 'Khoury'], v: true, what: 'Asks for a seat · Mon 12 Oct, to CST', detail: 'Adds 3 min · at CST 07:55', until: 'until 07:10' },
  { ini: 'EN', name: ['Elie', 'Nassar'], v: false, what: 'Asks for a seat · Mon 12 Oct, to CST', detail: 'Adds 6 min · at CST about 07:58', until: 'until 07:15', late: '3 min after your 07:55' },
  { ini: 'RS', name: ['Rita', 'Saad'], v: false, what: 'Invites you · Tue 13 Oct, to CST', detail: 'Pickup 07:44 – 07:48 · arrives by 08:05', until: 'until 07:20' },
];
const answerCard = (ios, a, r) => { const s = T(ios); return `<div role="button" style="flex-shrink: 0; border-radius: 16px; background: #FFFFFF; overflow: hidden; box-sizing: border-box; padding: 12px ${r === 'R2' ? 4 : 14}px 12px 14px; display: flex; flex-direction: column; gap: 10px"><span style="display: flex; align-items: flex-start; gap: 12px">${avatar(ios, a.ini)}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="display: flex; justify-content: space-between; gap: 8px"><span style="${s.name}; color: ${INK}">${a.name[0]} <span style="white-space: nowrap">${a.name[1]}${a.v ? check : ''}</span></span></span><span style="${s.sec}; color: ${MUTED}">${a.what}</span><span style="${s.sec}; color: ${INK}">${a.detail}</span>${a.late ? latePill(ios, a.late) : ''}</span>${r === 'R2' ? `<span style="width: 36px; align-self: center; display: flex; justify-content: center; flex-shrink: 0"><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span>` : ''}</span>${r === 'R1' ? `<span style="display: flex; gap: 8px; padding-left: 52px">${smallBtn(ios, 'Decline', false)}${smallBtn(ios, 'Review', true)}</span>` : ''}</div>`; };
// Sent: the member's ride request (S0-99) and a request to a driver
const pill = (ios, t) => `<span style="align-self: flex-start; display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px 0 8px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; ${T(ios).chip}"><i-con name="clock-outline" size="16" color="${ON_TINT}"></i-con>${t}</span>`;
const sentPinCard = (ios) => { const s = T(ios); return `<div style="flex-shrink: 0; border-radius: 16px; background: #FFFFFF; overflow: hidden"><span style="display: flex; align-items: flex-start; gap: 12px; padding: 12px 14px"><span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="map-marker-account-outline" size="22" color="${INK}"></i-con></span><span style="flex-grow: 1; display: flex; flex-direction: column; gap: 4px"><span style="${s.name}; color: ${INK}">Your ride request · Mon 12 Oct</span><span style="${s.sec}; color: ${MUTED}">Jal el Dib to CST Mar Roukoz, arrive by 07:55</span>${pill(ios, 'Waiting for invites')}</span></span>${redText(ios, 'Remove my request')}</div>`; };
const sentReqCard = (ios) => { const s = T(ios); return `<div style="flex-shrink: 0; border-radius: 16px; background: #FFFFFF; overflow: hidden"><span style="display: flex; align-items: flex-start; gap: 12px; padding: 12px 14px">${avatar(ios, 'GA')}<span style="flex-grow: 1; display: flex; flex-direction: column; gap: 4px"><span style="${s.name}; color: ${INK}">Georges Abi Nader${check}</span><span style="${s.sec}; color: ${MUTED}">Your request · Wed 14 Oct, to CST</span>${pill(ios, 'Pending')}</span></span>${redText(ios, 'Withdraw')}</div>`; };
const histRow = (ios) => `<div style="flex-shrink: 0; border-radius: 16px; background: #FFFFFF; display: flex; align-items: center; gap: 12px; padding: 12px 14px">${avatar(ios, 'KH')}<span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${T(ios).name}; color: ${INK}">Karim Haddad${check}</span><span style="${T(ios).sec}; color: ${MUTED}">Accepted your request · Fri 9 Oct</span></span></div>`;

const screen = (ios, r) => { const list = `<div style="padding: 8px 16px 0; display: flex; flex-direction: column; gap: 10px">${sectionLabel(ios, 'To answer')}${ANSWER.map((a) => answerCard(ios, a, r)).join('')}${sectionLabel(ios, 'Sent')}${sentPinCard(ios)}${sentReqCard(ios)}${sectionLabel(ios, 'History')}${histRow(ios)}</div>`;
  return ios ? iPhone(`<div style="background: #FFFFFF">${iStatus}${iLargeBar('Requests')}</div>${list}${iTabBar('Requests')}`) : androidPhone(`<div style="background: #FFFFFF">${aStatus}${aMediumBar('Requests')}</div>${list}${aNav('Requests')}`); };
const screenSent = (ios, r) => { const list = `<div style="padding: 8px 16px 0; display: flex; flex-direction: column; gap: 10px">${sectionLabel(ios, 'Sent')}${sentPinCard(ios)}${sentReqCard(ios)}${sectionLabel(ios, 'History')}${histRow(ios)}</div>`;
  return ios ? iPhone(`<div style="background: #FFFFFF">${iStatus}${iLargeBar('Requests')}</div>${list}${iTabBar('Requests')}`) : androidPhone(`<div style="background: #FFFFFF">${aStatus}${aMediumBar('Requests')}</div>${list}${aNav('Requests')}`); };

const R_OPTS = [
  { key: 'R1', name: 'Decline and Review on each row (05)',
    says: `05 as written: each request or invite to answer carries two buttons, Decline and Review; Review opens it (M29) where you accept, so you always see the full effect first. Declining is one tap from the list (it asks first). But every row grows by a button bar, and three requests fill the screen.` },
  { key: 'R2', name: 'Chosen · the row opens the request', chosen: true,
    says: `Your choice (S0-107), with your fix: the late warning is a plain red line with the clock icon, "3 min after your 07:55" (S0-109: no yellow, no deadline on the card). Each row is one tap target with a chevron, like the trip cards: the name, what is asked, what it adds (or the pickup, for an invite), and the red line when it would make you late. Accept and Decline both live on the request itself (M29, settled in C). Shorter rows, one gesture everywhere; declining takes one more tap. Not chosen: R1, Decline and Review on each row.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const rRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · To answer', screen(false, o.key))}${col('iPhone', screen(true, o.key))}${says(o.says)}</div>`);
const sentRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: Sent and History' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · scrolled to Sent', screenSent(false))}${says(`S0-99's card for your ride request: "Your ride request · Mon 12 Oct", the trip, the pill "Waiting for invites", and Remove my request in red text along its foot (it asks first); it opens nothing. A request you sent to a driver reads the same way, with "Pending" and Withdraw. History (7 days) lists what was accepted, declined, expired or withdrawn, one line each.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ requests tab</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 8 of 13 · Requests and trips · B: Requests</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">What's waiting for you</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M13; S0-59, S0-62, S0-69, S0-87, S0-99): one list with To answer, Sent and History (7 days); requests on your trips and invites to you under To answer; your ride request and what you sent under Sent, with Remove or Withdraw; you accept only after seeing the full effect (M29). Chosen (S0-107): R2, the row opens the request; a late risk is the card's amber footer.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Thu 15 Oct 2026 · S0-107</span></span>
</header>
${h2('1 · Answering (R)', 'To answer')}
${R_OPTS.filter((o) => o.chosen).map(rRow).join('\n')}
${h2('2 · Sent and History', 'For checking')}
${sentRow}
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
export { ANSWER, answerCard, sentPinCard, sentReqCard, histRow };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
