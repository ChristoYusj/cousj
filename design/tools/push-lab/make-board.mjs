// Section 10, sub-section D: push notifications on the lock screen (Step 0, Fri 16 Oct 2026; A by S0-119, B by S0-120, C by S0-121).
//   node make-board.mjs -> design/canvas-src/S10-Push.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 §11; 03 §3.20; APP-CONCEPT §2: every push also has an inbox row; tapping opens what it is about; messages collapse per
// conversation, at most one push per 5 min until read; iOS groups by trip). Open:
//   L what the lock screen says: 03's generic texts as written, the kind and the time without names or places, or the inbox text in full.
// CHOSEN (same day, S0-122): L2 (recommended); S0-122b: messages like WhatsApp (the sender's first name, the message text). The options generator is kept in the S0-122 backup (L1, L3 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, ROBOTO, SFT, frame } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S10-Push.src.html');
const H = Number(process.env.BOARD_H || 1352);   // the measured height (measure.sh S10-Push 1840)
const W = 1840;
const WALL = 'linear-gradient(180deg, #2E3A86 0%, #232C69 45%, #111A55 100%)';

// Maya's phone (passenger) on Monday morning: Karim accepted her request, the T−15 reminder, a message from Karim
const L_OPTS = [
  { key: 'L1', name: 'Generic texts (03 as written)',
    items: [{ t: '', b: 'Your trip has an update', at: '06:02' }, { t: '', b: 'Trip reminder: departure in about 15 minutes', at: '07:24' }, { t: '', b: 'You have a new message', at: 'now' }],
    says: `03 §3.20 as written: one fixed sentence per kind, no title. Nobody glancing at the phone learns anything, but neither does Maya: "Your trip has an update" could be an acceptance, an edit or a cancellation, so she has to open the app every time.` },
  { key: 'L2', name: 'Chosen · the kind and the time, no names or places', chosen: true,
    items: [{ t: 'Request accepted', b: 'Your Mon 07:30 trip is booked', at: '06:02' }, { t: 'Pickup in 15 minutes', b: 'Be at your pickup by 07:39', at: '07:24' }, { t: 'Karim', b: 'I\u2019m at the gate, 2 min', at: 'now' }],
    says: `Your choice (S0-122). A short title for what happened and the trip's time, no name or place. Messages are the exception, like WhatsApp (S0-122b): the sender's first name and the message itself. Maya knows at a glance that she is booked, when to be out and what Karim wrote; the other details stay in the app. Like a taxi app's "Your driver is arriving".` },
  { key: 'L3', name: 'The inbox text in full',
    items: [{ t: 'Karim accepted your request', b: 'Mon 12 Oct 07:30 · to CST', at: '06:02' }, { t: 'Pickup in 15 minutes', b: 'Karim, white Kia Picanto, 07:39 – 07:43', at: '07:24' }, { t: 'Karim', b: 'I’m at the gate, 2 min', at: 'now' }],
    says: `The same text as the inbox row, and the message itself, like WhatsApp. The most useful, but names, the campus and the car show to anyone near the phone; this drops 03's privacy rule (the phone's own setting can still hide previews until it is unlocked).` },
];

const icon = (px, r) => `<span aria-hidden="true" style="width: ${px}px; height: ${px}px; flex-shrink: 0; border-radius: ${r}px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="car" size="${Math.round(px * 0.6)}" color="#FFFFFF"></i-con></span>`;
const iCard = (it) => `<div style="display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: 22px; background: rgba(245,245,250,0.78); backdrop-filter: blur(24px); font-family: ${SFT}; color: #000000">${icon(38, 9)}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column"><span style="display: flex; justify-content: space-between; gap: 8px; font-size: 15px; line-height: 20px; font-weight: 600; letter-spacing: -0.2px"><span>${it.t || 'CoUSJ'}</span><span style="font-size: 13px; font-weight: 400; color: rgba(60,60,67,0.6)">${it.at}</span></span><span style="font-size: 15px; line-height: 20px; letter-spacing: -0.2px">${it.b}</span></span></div>`;
const aCard = (it) => `<div style="display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border-radius: 24px; background: rgba(255,255,255,0.94); font-family: ${ROBOTO}; color: ${INK}">${icon(32, 999)}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 12px; line-height: 16px; letter-spacing: 0.4px; color: ${MUTED}">CoUSJ · ${it.at}</span>${it.t ? `<span style="font-size: 15px; line-height: 20px; font-weight: 500">${it.t}</span>` : ''}<span style="font-size: 14px; line-height: 20px; letter-spacing: 0.25px; color: ${it.t ? MUTED : INK}">${it.b}</span></span></div>`;
const lock = (ios, items) => {
  const cards = items.slice().reverse().map(ios ? iCard : aCard).join('');
  const inner = ios
    ? `<div style="position: absolute; inset: 0; background: ${WALL}"></div><div style="position: absolute; left: 0; right: 0; top: 0; height: 54px; box-sizing: border-box; padding: 0 30px 0 44px; display: flex; align-items: center; justify-content: space-between; font-family: ${SFT}; font-size: 17px; font-weight: 600; color: #FFFFFF"><span></span><span aria-hidden="true" style="position: absolute; left: 133px; top: 11px; width: 126px; height: 37px; border-radius: 999px; background: #000000"></span><span style="display: flex; align-items: center; gap: 5px"><i-con name="signal-cellular-3" size="17" color="#FFFFFF"></i-con><i-con name="wifi" size="17" color="#FFFFFF"></i-con><i-con name="battery" size="20" color="#FFFFFF"></i-con></span></div><div style="position: absolute; left: 0; right: 0; top: 76px; display: flex; flex-direction: column; align-items: center; color: #FFFFFF; font-family: ${SFT}"><i-con name="lock" size="22" color="#FFFFFF"></i-con><span style="margin-top: 8px; font-size: 20px; line-height: 24px; font-weight: 600">Monday 12 October</span><span style="font-size: 96px; line-height: 100px; font-weight: 600; letter-spacing: -2px">7:25</span></div><div style="position: absolute; left: 10px; right: 10px; top: 360px; display: flex; flex-direction: column; gap: 8px">${cards}</div>`
    : `<div style="position: absolute; inset: 0; background: ${WALL}"></div><div style="position: absolute; left: 0; right: 0; top: 0; height: 24px; box-sizing: border-box; padding: 0 16px; display: flex; align-items: center; justify-content: flex-end; gap: 4px"><i-con name="wifi" size="16" color="#FFFFFF"></i-con><i-con name="network-strength-4" size="16" color="#FFFFFF"></i-con><i-con name="battery" size="16" color="#FFFFFF"></i-con></div><div style="position: absolute; left: 0; right: 0; top: 70px; display: flex; flex-direction: column; align-items: center; color: #FFFFFF; font-family: ${ROBOTO}"><span style="font-size: 88px; line-height: 96px; font-weight: 400">07:25</span><span style="font-size: 16px; line-height: 24px">Mon, 12 Oct</span></div><div style="position: absolute; left: 12px; right: 12px; top: 300px; display: flex; flex-direction: column; gap: 4px">${cards}</div><span aria-hidden="true" style="position: absolute; left: 164px; bottom: 56px"><i-con name="lock" size="24" color="#FFFFFF"></i-con></span>`;
  return frame(ios, inner);
};

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const lRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', lock(false, o.items))}${col('iPhone', lock(true, o.items))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ push notifications</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 10 of 13 · Chat and notifications · D: push notifications</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">What the lock screen says</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 §11; 03 §3.20): every push also lands in the inbox; tapping it opens what it is about; messages collapse to one push per conversation every 5 minutes until read; the iPhone groups a trip's pushes. Maya's phone on Monday at 07:25: Karim accepted her request, the 15-minute reminder, a message from Karim. Chosen (S0-122): L2, the kind and the time, no names or places; messages show like WhatsApp (S0-122b).</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-122</span></span>
</header>
${h2('1 · How much it says (L)', 'Maya, Monday 07:25, phone locked')}
${L_OPTS.filter((o) => o.chosen).map(lRow).join('\n')}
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
export { lock as lockScreen, L_OPTS };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
