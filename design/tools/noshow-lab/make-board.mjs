// Section 9, sub-section C: no-shows (M39): the driver marks a passenger absent; a passenger reports the driver didn't come (Step 0, Fri 16
// Oct 2026; A by S0-113, B by S0-114).
//   node make-board.mjs -> design/canvas-src/S9-NoShow.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M39; 03 DL-1: Absent from pickup + 5 min, "Driver didn't come" from pickup + 15 min; each recorded once, the other
// side can contest within 24 h (M40, M41); S0-67 the confirmation sheet; S0-111b a sheet opened from the trip does not repeat the trip;
// S0-113: Absent is the next stop's second button). Open:
//   W how much each sheet says: 05's sentences, or the title and one short line.
// CHOSEN (same day, S0-115): W2 (recommended). The options generator is kept outside the repo in the S0-115 backup (W1 stays below).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, T } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { scrim, sheetGrab, titleStyle, outlinedBtn } from '../detail-lab/make-board.mjs';
import { driverDay, passengerDay } from '../tripday-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S9-NoShow.src.html');
const H = Number(process.env.BOARD_H || 1352);   // the measured height (measure.sh S9-NoShow 1840)
const W = 1840;
const RED = '#BA1A1A';
const redBtn = (ios, t) => `<span role="button" style="height: 56px; border-radius: 999px; background: ${RED}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; ${st(ios).button}">${t}</span>`;
const sheet = (ios, title, lines, red) => `${scrim}<div role="dialog" aria-label="${title}" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 10px">${sheetGrab(ios)}<span style="${titleStyle(ios)}; color: ${INK}">${title}</span>${lines.map((l) => `<span style="${st(ios).sec}; color: ${INK}">${l}</span>`).join('')}<span style="display: flex; flex-direction: column; gap: 12px; margin-top: 6px">${redBtn(ios, red)}${outlinedBtn(ios, 'Cancel')}</span></div>`;
const TEXT = {
  W1: {
    absent: ['Mark Maya Khoury as absent?', ['The passenger will be notified and can contest within 24 h.', 'With the wallet (X6): 100 % of the seat share goes to you.']],
    driver: ['Report that Karim Haddad didn\'t come?', ['This is recorded on the driver\'s reliability. The driver can contest within 24 h.', 'With the wallet (X6): you get a full refund.']],
  },
  W2: {
    absent: ['Mark Maya Khoury as absent?', ['Maya can contest within 24 h.']],
    driver: ['Report that Karim didn\'t come?', ['You\'re refunded in full. Karim can contest within 24 h.']],
  },
};
const W_OPTS = [
  { key: 'W1', name: 'The full sentences (05)',
    says: `05's text: who is told, the 24-hour contest, the reliability record, and with the wallet (X6) where the money goes. Complete; three lines under the title.` },
  { key: 'W2', name: 'Chosen · the title and one short line', chosen: true,
    says: `Your choice (S0-115). Following your trims: the title asks the question, one line says what the other side can do (and, for a passenger, that the money comes back). The reliability record and the payout stay in How CoUSJ works and the help pages, not in this sheet. Absent and Report are red (they are serious and recorded); Cancel closes the sheet.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const wRow = (o) => { const t = TEXT[o.key]; return cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · the driver taps Absent (from 07:46)', driverDay(false, { e: 'E1', overlay: sheet(false, t.absent[0], t.absent[1], 'Mark absent') }))}${col('iPhone · Maya taps "Driver didn\'t come" (from 07:56)', passengerDay(true, { e: 'E1', overlay: sheet(true, t.driver[0], t.driver[1], 'Report') }))}${says(o.says)}</div>`); };

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ no-shows</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 9 of 13 · Trip day · C: no-shows</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">When someone doesn't show</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M39; 03 DL-1; S0-67, S0-111b, S0-113): the driver can mark a passenger absent from 5 min after the pickup time; a passenger can report that the driver didn't come from 15 min after it; each is a confirmation sheet, recorded once, and the other side can contest within 24 h. Chosen (S0-115): W2, the title and one short line.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-115</span></span>
</header>
${h2('1 · The two sheets (W)', 'Absent; Driver didn\'t come')}
${W_OPTS.filter((o) => o.chosen).map(wRow).join('\n')}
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
export { sheet as noShowSheet };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
