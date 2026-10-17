// Section 9, sub-section B: Navigate (M37), handing the stops to a map app (Step 0, Fri 16 Oct 2026; A by S0-113, S0-113b).
//   node make-board.mjs -> design/canvas-src/S9-Navigate.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M37; 04 §4.4: Google Maps takes every remaining stop, Waze one destination, Android's geo: intent the next stop; we
// build no turn-by-turn; passengers keep seeing the driver while navigating, S0-58). Open:
//   N choosing the app: a chooser every time with "Remember my choice" (05), or chosen once and Navigate opens it directly after that.
// CHOSEN (same day, S0-114): N2 (recommended). The options generator is kept outside the repo in the S0-114 backup (N1 stays below).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, T } from '../phone-kit/kit.mjs';
import { st } from '../nextride-lab/make-board.mjs';
import { scrim, sheetGrab, titleStyle } from '../detail-lab/make-board.mjs';
import { driverDay } from '../tripday-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S9-Navigate.src.html');
const H = Number(process.env.BOARD_H || 1352);   // the measured height (measure.sh S9-Navigate 1840)
const W = 1840;
const SOFT = '#ECECF2', FILL = '#EBECF2', OUT = '#767680';
const s = (ios) => T(ios);

const appRow = (ios, icon, name, sub, last = false) => `<span role="button" style="display: flex; align-items: center; gap: 14px; min-height: 60px; ${last ? '' : `border-bottom: 1px solid ${SOFT}`}"><span aria-hidden="true" style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 12px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${INK}"></i-con></span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${s(ios).body}; color: ${INK}">${name}</span><span style="${s(ios).sec}; color: ${MUTED}">${sub}</span></span><i-con name="open-in-new" size="20" color="${MUTED}"></i-con></span>`;
const checkbox = (ios, t) => `<span role="checkbox" aria-checked="false" style="display: flex; align-items: center; gap: 12px; min-height: 48px"><span aria-hidden="true" style="width: 20px; height: 20px; box-sizing: border-box; border-radius: 4px; border: 2px solid ${OUT}"></span><span style="${s(ios).body}; color: ${INK}">${t}</span></span>`;
const muted = (ios, t) => `<span style="${s(ios).sec}; color: ${MUTED}">${t}</span>`;
const chooser = (ios, n) => `${scrim}<div role="dialog" aria-label="Navigate with" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 22 : 48}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 8px">${sheetGrab(ios)}<span style="${titleStyle(ios)}; color: ${INK}">Navigate with</span><span style="display: flex; flex-direction: column">${appRow(ios, 'google-maps', 'Google Maps', 'Both stops, then CST')}${appRow(ios, 'waze', 'Waze', 'Next stop only', ios)}${ios ? '' : appRow(ios, 'map-outline', 'Other app', 'Next stop only', true)}</span>${n === 'N1' ? checkbox(ios, 'Remember my choice') : muted(ios, 'We\'ll remember it. You can change it in Settings.')}${muted(ios, 'The stop locations go to the app you choose.')}</div>`;

const N_OPTS = [
  { key: 'N1', name: 'Choose every time (05)',
    says: `05 as written: Navigate opens this sheet every time: Google Maps with every remaining stop, Waze with the next stop only, and on Android any other map app with the next stop; a "Remember my choice" box to skip the sheet next time; one line, "The stop locations go to the app you choose." (05's longer notes, "Waze links take one destination…" and "Your passengers keep seeing your position…", are left out, as you trim explainers.)` },
  { key: 'N2', name: 'Chosen · choose once, then straight to the app', chosen: true,
    says: `Your choice (S0-114). The first time, the same sheet without the box: "We'll remember it. You can change it in Settings." After that, Navigate opens your app directly, like ride apps do, with the stops that app can take. One tap while driving instead of two; the choice lives in Settings (section 11).` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const nRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col(o.key === 'N2' ? 'Android · the first time' : 'Android · every time', driverDay(false, { e: 'E1', overlay: chooser(false, o.key) }))}${col('iPhone', driverDay(true, { e: 'E1', overlay: chooser(true, o.key) }))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ navigate</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 9 of 13 · Trip day · B: Navigate</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Turn-by-turn, in your own app</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M37; 04 §4.4; S0-58): CoUSJ has no voice navigation of its own; Navigate hands the stops to Google Maps (every remaining stop, then the campus), Waze (the next stop only) or, on Android, any other map app (the next stop); stops already done or absent are left out; the passengers keep seeing the car. Chosen (S0-114): N2, the app is chosen once, then Navigate opens it directly.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-114</span></span>
</header>
${h2('1 · Choosing the app (N)', 'After tapping Navigate')}
${N_OPTS.filter((o) => o.chosen).map(nRow).join('\n')}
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
export { chooser };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
