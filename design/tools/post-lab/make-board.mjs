// Section 6, sub-section E: posting a ride request (M24) and the request itself (M25) (Step 0, Tue 13 Oct 2026; A … D by S0-90 … S0-95).
//   node make-board.mjs -> design/canvas-src/S6-Post.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (05 M24, M25, §6.3; S0-87 the active requests listed in Requests → Sent; S0-94 "Post my request" in M23's bar):
// the request pin is shown to drivers whose trips match (same campus and direction, within the window) until the time needed;
// invites arrive in Requests → To answer; Remove my request. 08 V-3 today: a driver searching passengers gets each pin's exact
// point and the passenger's name. Open:
//   V what drivers see of the request before you accept an invite (S0-95's approximate area, or 08 V-3's exact pin);
//   P what "Post my request" opens (a sheet, like "Request a seat" in S0-95, or a page).
// CHOSEN (same day, S0-96): V1 (an approximate area, as stops) and P1 with the student's trim: "drop extra yapping like the cautions
// sentences etc, keep it clean and concise": the sheet keeps the title, the trip, the optional note and the button. The options generator
// is kept outside the repo in the S0-96 backup as post-lab-options-v1.mjs.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, frame, aStatus, iStatus, back, BAR, SHADOW_UP, button } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { credit, handle, seats, firstLine } from '../results-lab/make-board.mjs';
import { scrim, sheetGrab, titleStyle, outlinedBtn } from '../detail-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S6-Post.src.html');
const H = Number(process.env.BOARD_H || 1569);   // the measured height (measure.sh S6-Post 1840)
const W = 1840;
const OUT = '#767680', RED = '#BA1A1A';
const k = (ios) => (ios ? 393 / 360 : 1);
const mapPic = (ios) => `<img src="asset:s6-results-empty" alt="" style="position: absolute; left: 0; top: 0; width: ${ios ? 393 : 360}px; height: ${Math.round(800 * k(ios))}px; display: block">`;

// ---------- the pieces ----------
const big = (ios) => `${st(ios).sec}; font-size: ${ios ? 17 : 16}px; line-height: ${ios ? 22 : 24}px`;
const routeMini = (ios) => { const s = st(ios); const end = (mark, cap, val) => `<span style="display: flex; align-items: center; gap: 12px"><span style="width: 20px; display: flex; justify-content: center">${mark}</span><span style="display: flex; flex-direction: column"><span style="${s.cap}; color: ${MUTED}">${cap}</span><span style="${big(ios)}; color: ${INK}">${val}</span></span></span>`;
  const pin = `<span style="width: 12px; height: 12px; border-radius: 999px; background: ${TEAL}; box-shadow: 0px 0px 0px 4px rgba(0,122,116,0.16)"></span>`;
  const camp = `<span style="width: 20px; height: 20px; border-radius: 5px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="school" size="14" color="#FFFFFF"></i-con></span>`;
  return `<span style="display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 16px; border: 1px solid ${LINE}">${end(pin, 'From · pickup point', 'Jal el Dib, by the bus stop')}${end(camp, 'To · campus', 'CST Mar Roukoz')}<span style="display: flex; align-items: center; gap: 8px; padding-left: 32px; ${s.sec}; color: ${INK}"><i-con name="calendar-clock-outline" size="18" color="${MUTED}"></i-con>Mon 12 Oct · arrive by 07:55</span></span>`; };
const PRIVACY = {
  V1: 'Drivers going your way see your name and an approximate area. They see the exact point once you accept their invite.',
  V2: 'Drivers going your way see this point and your name.',
};
const line = (ios, icon, t) => `<span style="display: flex; align-items: flex-start; gap: 8px; ${st(ios).sec}; color: ${MUTED}"><span style="display: flex; padding-top: 1px"><i-con name="${icon}" size="18" color="${MUTED}"></i-con></span><span>${t}</span></span>`;
const note = (ios) => `<span style="display: flex; flex-direction: column; gap: 4px"><span style="display: flex; align-items: center; min-height: 52px; box-sizing: border-box; padding: 0 16px; border-radius: 16px; border: 1px solid ${OUT}"><span style="${big(ios)}; color: ${MUTED}">Note to drivers (optional)</span></span><span style="align-self: flex-end; ${st(ios).cap}; color: ${MUTED}">0 / 200</span></span>`;
const postBody = (ios, v) => `${routeMini(ios)}${line(ios, 'shield-account-outline', PRIVACY[v])}${note(ios)}${line(ios, 'clock-outline', 'Shown to drivers going your way until 07:55.')}`;
const postSheet = (ios, v, trim = false) => `${scrim}<div role="dialog" aria-label="Post my request" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 14px">${sheetGrab(ios)}${trim ? `<span style="${titleStyle(ios)}; color: ${INK}">Post my request</span>${routeMini(ios)}${note(ios)}` : `<span style="display: flex; flex-direction: column; gap: 2px"><span style="${titleStyle(ios)}; color: ${INK}">Post my request</span><span style="${st(ios).sec}; color: ${MUTED}">Drivers going your way can invite you.</span></span>${postBody(ios, v)}`}${button(ios, 'Post my request', 'map-marker-plus-outline')}</div>`;
// the screen behind: M23 with no driver (S0-94), the map with the pickup and the campus
const behind = (ios, overlay) => frame(ios, `${mapPic(ios)}${ios ? iStatus : aStatus}${back(ios)}${overlay}`);
const postPage = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Post my request')}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 122 : 104}px; display: flex; flex-direction: column; gap: 16px"><span style="${st(ios).sec}; color: ${MUTED}">Drivers going your way can invite you.</span>${postBody(ios, 'V1')}</div><div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${button(ios, 'Post my request', 'map-marker-plus-outline')}</div>`);

// ---------- M25: the request, with one invite ----------
const invite = (ios) => { const s = st(ios); return `<span role="button" style="display: flex; align-items: center; gap: 12px; min-height: 64px; box-sizing: border-box; padding: 8px 4px 8px 12px; border-radius: 16px; border: 1px solid ${LINE}"><span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${s.f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">RS</span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s.name}; color: ${INK}">Rita Saad invites you</span><span style="${s.sec}; color: ${MUTED}">Pickup 07:44&thinsp;–&thinsp;07:48 · arrives by 08:05</span></span><i-con name="chevron-right" size="24" color="${MUTED}"></i-con></span>`; };
const myPin = (ios) => { const x = Math.round(186 * k(ios)), y = Math.round(150 * k(ios)); return ''; };
const m25 = (ios) => { const fh = ios ? 852 : 800, r = ios ? 34 : 28, top = ios ? 390 : 360; const s = st(ios);
  const sheet = `<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show more')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column; gap: 10px"><span style="${s.name}; color: ${INK}">My ride request · Mon 12 Oct</span><span style="${s.sec}; color: ${INK}">From Jal el Dib to CST Mar Roukoz, arrive by 07:55</span>${line(ios, 'clock-outline', 'Shown to drivers going your way until 07:55.')}<span style="${s.cap}; color: ${MUTED}; padding-top: 4px">Invites</span>${invite(ios)}</div></div>`;
  const barEl = `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}">${outlinedBtn(ios, 'Remove my request', RED)}</div>`;
  return frame(ios, `${mapPic(ios)}${ios ? iStatus : aStatus}${back(ios)}${credit(ios, top)}${sheet}${barEl}`); };

// ROUND 2 of M25 (same day): the student: "the my ride request page is ugly". Two cleaner looks: M1 the map with a tidier sheet,
// M2 a plain page; both with a status pill, the trip with a dotted connector, each invite as a trip card, and a quiet red Remove.
// CHOSEN (same day, S0-97): M1 "Map + tidier sheet" (recommended); M2 stays below, unused.
// DROPPED (same day, S0-99, after section 6 was locked): the student: "since all the same info is the card why is there a separate my ride
// request page with the same stuff": no M25; the request is a card in Requests → Sent (drawn with section 8), with Remove on it.
const pill = (ios, t) => `<span style="align-self: flex-start; display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 12px 0 10px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${ios ? SFT : ROBOTO}; font-size: 13px; line-height: 18px; font-weight: 600"><i-con name="clock-outline" size="16" color="${ON_TINT}"></i-con>${t}</span>`;
const trip = (ios) => { const s = st(ios); const pin = `<span style="width: 12px; height: 12px; border-radius: 999px; background: ${TEAL}; box-shadow: 0px 0px 0px 4px rgba(0,122,116,0.16)"></span>`; const camp = `<span style="width: 20px; height: 20px; border-radius: 5px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="school" size="14" color="#FFFFFF"></i-con></span>`; const end = (mark, val, sub) => `<span style="display: flex; align-items: center; gap: 14px; min-height: 40px"><span style="width: 20px; display: flex; justify-content: center">${mark}</span><span style="display: flex; flex-direction: column"><span style="${big(ios)}; color: ${INK}">${val}</span>${sub ? `<span style="${s.sec}; color: ${MUTED}">${sub}</span>` : ''}</span></span>`; return `<span style="position: relative; display: flex; flex-direction: column; gap: 6px">${end(pin, 'Jal el Dib, by the bus stop', '')}${end(camp, 'CST Mar Roukoz', 'Mon 12 Oct · arrive by 07:55')}<span aria-hidden="true" style="position: absolute; left: 9px; top: 26px; height: 24px; border-left: 2px dotted ${OUT}"></span></span>`; };
const inviteCard = (ios) => { const s = st(ios); return `<div role="button" style="box-sizing: border-box; padding: 12px 12px 6px 14px; border-radius: 16px; border: 1px solid ${LINE}; display: flex; flex-direction: column; gap: 8px">${firstLine(ios, { range: '07:44', to: '07:48', by: '08:05' })}<span style="display: flex; align-items: center; gap: 12px; min-height: 48px; border-top: 1px solid #ECECF2; padding-top: 4px"><span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${s.f}; font-size: 14px; font-weight: 500; display: flex; align-items: center; justify-content: center">RS</span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s.name}; color: ${INK}">Rita Saad</span><span style="${s.cap}; color: ${MUTED}">invites you</span></span><span style="display: flex; align-items: center; gap: 2px; ${s.button}; font-size: ${ios ? 15 : 14}px; color: ${NAVY}">Review<i-con name="chevron-right" size="20" color="${NAVY}"></i-con></span></span></div>`; };
const sectionHead = (ios, t) => `<span style="${ios ? `font-family: ${SFT}; font-size: 13px; line-height: 18px; font-weight: 600` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500`}; color: ${MUTED}; padding-top: 6px">${t}</span>`;
const removeBar = (ios) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${BAR(ios)}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${LINE}"><span role="button" style="height: 56px; display: flex; align-items: center; justify-content: center; ${st(ios).button}; color: ${RED}">Remove my request</span></div>`;
const m25Body = (ios) => `<span style="display: flex; align-items: center; justify-content: space-between; gap: 8px"><span style="${titleStyle(ios)}; font-size: ${ios ? 20 : 22}px; line-height: 28px; color: ${INK}">Your ride request</span></span>${pill(ios, 'Waiting for invites · until 07:55')}${trip(ios)}${sectionHead(ios, 'Invites · 1')}${inviteCard(ios)}`;
const m25Map = (ios) => { const r = ios ? 34 : 28, top = ios ? 300 : 270; return frame(ios, `${mapPic(ios)}${ios ? iStatus : aStatus}${back(ios)}${credit(ios, top)}<div style="position: absolute; left: 0; right: 0; top: ${top}px; bottom: ${BAR(ios)}px; border-radius: ${r}px ${r}px 0 0; background: #FFFFFF; ${SHADOW_UP}; overflow: hidden">${handle(ios, 'Show more')}<div style="padding: ${ios ? 26 : 44}px 16px 0; display: flex; flex-direction: column; gap: 12px">${m25Body(ios)}</div></div>${removeBar(ios)}`); };
const m25Page = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'My ride request')}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 122 : 104}px; display: flex; flex-direction: column; gap: 14px">${pill(ios, 'Waiting for invites · until 07:55')}${trip(ios)}${sectionHead(ios, 'Invites · 1')}${inviteCard(ios)}</div>${removeBar(ios)}`);
const M_OPTS = [
  { key: 'M1', name: 'Chosen · the map, a tidier sheet', chosen: true, draw: m25Map, says: `Your choice (S0-97). The map stays (your pin and the campus), the sheet is cleaner: "Your ride request", a status pill "Waiting for invites · until 07:55", the trip as two ends joined by a dotted line (as the route card, S0-68), then "Invites · 1" with each invite as a trip card ("Pickup" and "Arrives by", then Rita Saad with Review). Remove my request is quiet red text in the bar (it asks first, S0-67), not a big outlined button. Not chosen: M2, a plain page.` },
  { key: 'M2', name: 'A plain page', draw: m25Page, says: `The same content on a white page with the small top bar, no map: the pill, the trip, the invites as trip cards, and Remove my request in red text at the bottom. Calmer and more room for several invites; but it is the one request screen without the map.` },
];
const V_OPTS = [
  { key: 'V1 · P1', name: 'Chosen · an approximate area for drivers; a short sheet', chosen: true, v: 'V1', trim: true,
    says: `Your choice (S0-96). Your rule for stops (S0-95), used for requests too: a driver going your way sees your name and an approximate area (250 m, its centre shifted, ≥ 100 m when requests are close, merged when they overlap), not your exact point; the detour they would take is still computed on the server from the real point. Once you accept their invite, they see the exact point, as for any booked passenger. The sheet itself is short, as you asked: the title, the trip (from, to, the day and the time), the optional note and Post my request; no subtitle, no caution line, no "shown until" line (the pickup tip of S0-92/S0-95 already says who sees the point, and My ride request shows until when). Not chosen: V2, the exact pin; P2, a page.` },
  { key: 'V2', name: 'The exact pin, as 08 V-3 has it', v: 'V2',
    says: `08 V-3 today: a driver searching for passengers gets each request's exact pin with the passenger's name. Simpler for the driver (they see exactly where you wait); but it is your exact point and your name together, shown before you have accepted anyone, which S0-95 avoids for stops.` },
];
const P_OPTS = [
  { key: 'P2', name: 'A page', draw: postPage,
    says: `P1, a sheet over the results (like "Request a seat", S0-95), is what section 1 shows. P2 is the same content on its own page (05's route for M24), the button in the bar: more room, but it leaves the map with your pickup and the campus.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const vRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · from the results: Post my request', behind(false, postSheet(false, o.v, o.trim)))}${col('iPhone', behind(true, postSheet(true, o.v, o.trim)))}${says(o.says)}</div>`);
const pRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', o.draw(false))}${col('iPhone', o.draw(true))}${says(o.says)}</div>`);
const mRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', o.draw(false))}${col('iPhone', o.draw(true))}${says(o.says)}</div>`);
const checks = cardBox(`<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · My ride request, with an invite', m25(false))}${col('iPhone', m25(true))}${says(`After posting (05 M25, S0-87): the request is listed in Requests → Sent and opens here, a map screen like the others (S0-66, S0-93): the day, the trip in one line, until when drivers see it, then the invites received, each opening Review invite (M29); Remove my request in the bar (outlined red, with S0-67's confirmation). The request disappears by itself when a booking for that day is accepted, or at the time needed (05 §6.3).`, 460)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ post a ride request</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 6 of 13 · Find a ride · E: posting a ride request</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">When no driver fits yet</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M24, M25, §6.3; S0-87, S0-94): from the results, Post my request puts your request where drivers going your way can see it, until the time you need; they invite you, you accept in Requests; the request appears under Requests → Sent and you can remove it. Chosen (S0-96): V1, drivers see your name and an approximate area until you accept their invite; P1, a short sheet.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Tue 13 Oct 2026 · S0-96, S0-99</span></span>
</header>
${h2('1 · Posting, and what drivers see (V, P)', 'A short sheet over the results')}
${V_OPTS.filter((o) => o.chosen).map(vRow).join('\n')}
${h2('2 · After posting', 'No My ride request screen (S0-99)')}
${cardBox(says(`Your change (S0-99): there is no separate "My ride request" screen; it only repeated the request's card. After Post my request, a short message, "Request posted" (S0-67's snackbar), and you stay on the results. The request lives as a card in Requests → Sent: the trip, "Waiting for invites · until 07:55" and Remove my request in red text on the card (it asks first, S0-67); invites arrive in Requests → To answer, where you accept one (M29). Both are drawn with Requests, section 8. S0-97's tidier sheet is kept in the S0-99 backup.`, 1500))}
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
writeFileSync(SRC, body);
console.log('wrote', SRC);
