// Section 12, sub-section B: X3, "How is this calculated?" (M57) and Impact USJ (Step 0, Fri 16 Oct 2026; A by S0-129).
//   node make-board.mjs -> design/canvas-src/S12-Price.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M57; 04 §7–§8 the fair-price formula; every number from the server; the driver can lower the price or make it free,
// never raise it; S0-87 no More on Home, so Impact USJ needs a place). Open:
//   P the explanation: 05's formula in one sentence, or a receipt, one line per factor.
//   I Impact USJ: a row on Profile that opens your figures, or one line on the trip's wrap-up only.
// CHOSEN (same day, S0-130): P2 with the student's change "what does rush hour mean and ofc make it more aligned, not off and overlaping
// stuff" (receipt below: a two-column grid, the source and the reason as a second line, "Peak-hour traffic"), and I1. The options
// generator is kept in the S0-130 backup (P1, I2 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, SOFT, T, aStatus, iStatus } from '../list-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { frame } from '../phone-kit/kit.mjs';
import { profilePage } from '../profile-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S12-Price.src.html');
const H = Number(process.env.BOARD_H || 2432);   // the measured height (measure.sh S12-Price 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#767680';
const push = (ios, title, inner, b = '') => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, title)}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 110 : 92}px; bottom: 0; overflow: hidden; display: flex; flex-direction: column">${inner}</div>${b}`);
const sheet = (ios, inner) => `<div style="position: absolute; inset: 0; background: rgba(17,26,85,0.32)"></div><div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 8px 16px ${ios ? 34 : 24}px; border-radius: 28px 28px 0 0; background: #FFFFFF; display: flex; flex-direction: column"><span style="align-self: center; width: 32px; height: 4px; border-radius: 2px; background: ${OUT}; opacity: 0.4; margin-bottom: 12px"></span>${inner}</div>`;
const sTitle = (ios, t) => `<span style="padding: 4px 0 8px; ${T(ios).name}; color: ${INK}">${t}</span>`;
const line = (ios, t) => `<span style="padding: 8px 0 0; ${T(ios).sec}; color: ${MUTED}">${t}</span>`;
// the trip page behind the sheet: a plain stand-in (the trip page itself is S8-TripPage)
const behind = (ios) => `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Mon 12 Oct · To CST')}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 120 : 100}px; display: flex; flex-direction: column; gap: 12px"><span style="${T(ios).time}; color: ${INK}">07:30 → 07:55</span><span style="${T(ios).body}; color: ${INK}">Karim Haddad · Kia Picanto</span><span style="${T(ios).body}; color: ${INK}">$1.65 per seat</span></div>`;
const rRow = (ios, a, b, sub = '') => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 16px; align-items: center; min-height: 52px; padding: 6px 0; box-sizing: border-box; border-bottom: 1px solid ${SOFT}"><span style="display: flex; flex-direction: column; min-width: 0"><span style="${T(ios).body}; color: ${INK}; white-space: nowrap">${a}</span>${sub ? `<span style="${T(ios).cap}; color: ${MUTED}">${sub}</span>` : ''}</span><span style="${T(ios).body}; color: ${INK}; white-space: nowrap; text-align: right; font-variant-numeric: tabular-nums">${b}</span></div>`;
const totalRow = (ios) => `<div style="display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; min-height: 56px; border-top: 2px solid ${INK}; margin-top: -1px"><span style="${T(ios).name}; color: ${INK}">Per seat</span><span style="${T(ios).time}; color: ${INK}">$1.65</span></div>`;
const sentence = (ios) => frame(ios, `${behind(ios)}${sheet(ios, `${sTitle(ios, 'How is this calculated?')}<p style="margin: 0; ${T(ios).body}; color: ${INK}">20.3 km × 6.9 L/100 km × 142,250 LBP/L (IPT, 25 Sep 2026) × 1.14 rush hour ÷ (1 passenger + 0.5 driver share) = <b>$1.65 per seat</b>. Minimum $1.00, rounded down to $0.05.</p>${line(ios, 'The driver can lower it or make it free, never raise it. It drops as more passengers join.')}`)}`);
const receipt = (ios) => frame(ios, `${behind(ios)}${sheet(ios, `${sTitle(ios, 'How is this calculated?')}${rRow(ios, 'Distance', '20.3 km')}${rRow(ios, 'Fuel use', '6.9 L / 100 km', 'Kia Picanto 2019')}${rRow(ios, 'Fuel price', '142,250 LBP/L', 'Official price, 25 Sep 2026')}${rRow(ios, 'Peak-hour traffic', '+14%', 'Cars use more fuel in traffic')}${rRow(ios, 'Shared by', '1.5 shares', '1 passenger, the driver counts ½')}${totalRow(ios)}${line(ios, 'The driver can lower it or make it free, never raise it. It drops as more passengers join.')}`)}`);

const stat = (ios, n, t) => `<div style="flex: 1; display: flex; flex-direction: column; gap: 2px; padding: 14px; border-radius: 16px; background: ${FILL}"><span style="${T(ios).time}; color: ${INK}">${n}</span><span style="${T(ios).sec}; color: ${MUTED}">${t}</span></div>`;
const impactPage = (ios) => push(ios, 'Your impact', `<div style="display: flex; flex-direction: column; gap: 10px; padding-top: 8px"><div style="display: flex; gap: 10px">${stat(ios, '14', 'rides shared')}${stat(ios, '286 km', 'shared')}</div><div style="display: flex; gap: 10px">${stat(ios, '38 kg', 'CO₂ saved')}${stat(ios, '$23', 'fuel shared')}</div></div><span style="padding: 24px 0 4px; ${T(ios).secStrong}; color: ${MUTED}">All of USJ this semester</span><div style="display: flex; gap: 10px">${stat(ios, '1,240', 'rides shared')}${stat(ios, '3.1 t', 'CO₂ saved')}</div>${line(ios, 'Estimated from each ride’s distance and car.')}`);
const impactRow = (ios) => `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 16px; min-height: 56px; border-bottom: 1px solid ${SOFT}"><i-con name="leaf" size="24" color="${INK}"></i-con><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">Your impact</span><span style="${T(ios).sec}; color: ${MUTED}">38 kg CO₂</span><i-con name="chevron-right" size="22" color="${MUTED}"></i-con></div>`;
// the wrap-up sheet with one impact line (the wrap-up itself is S9-Arrival)
const wrapLine = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${sheet(ios, `${sTitle(ios, 'You’ve arrived at CST')}<span style="${T(ios).body}; color: ${INK}">Thanks for riding with Karim.</span><div style="display: flex; align-items: center; gap: 10px; padding: 14px 0"><i-con name="leaf" size="22" color="${TEAL}"></i-con><span style="${T(ios).body}; color: ${INK}">This ride saved about 2.4 kg of CO₂.</span></div><span role="button" style="height: 52px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; ${T(ios).button}">Done</span>`)}`);

const P_OPTS = [
  { key: 'P1', name: 'One sentence (05)', phones: [['Android', sentence(false)], ['iPhone', sentence(true)]],
    says: `05's formula in words with every number, in a sheet from "How is this calculated?" under the price. Complete, but a long line of numbers to read.` },
  { key: 'P2', name: 'Chosen · a receipt', chosen: true, phones: [['Android', receipt(false)], ['iPhone', receipt(true)]],
    says: `Your choice (S0-130), aligned ("make it more aligned, not off and overlaping"): two columns, the label on the left with its source or reason under it, the value on the right; "Rush hour" became "Peak-hour traffic, +14%: cars use more fuel in traffic" (04's peak factor, never for electric cars). The same numbers, one line per factor like a receipt: distance, the car's consumption, the fuel price with its source and date, rush hour, how many share it, then the price per seat in bold. Easy to check line by line.` },
];
const I_OPTS = [
  { key: 'I1', name: 'Chosen · a row on Profile, opening your figures', chosen: true, phones: [['Android', impactPage(false)], ['iPhone', impactPage(true)]],
    says: `Your choice (S0-130). "Your impact" in Profile's Your rides group (with your CO₂ figure) opens a page: rides shared, km shared, CO₂ saved, fuel shared, then all of USJ this semester. Shows what CoUSJ does, without crowding Home.` },
  { key: 'I2', name: 'One line on the wrap-up only', phones: [['Android', wrapLine(false)], ['iPhone', wrapLine(true)]],
    says: `After each ride, the wrap-up says "This ride saved about 2.4 kg of CO₂." No page, no totals. Lighter; nobody sees the overall picture.` },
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

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ price and impact</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 12 of 13 · Extras · B: price and Impact USJ (X3)</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">A fair price, shown</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M57; 04 §7–§8): the price per seat comes from the distance, the car's consumption and the official fuel price, shared between the passengers and the driver; every number comes from the server; the driver can lower it or make it free, never raise it. Home has no More (S0-87), so Impact USJ needs a place. Chosen (S0-130): P2, the receipt, aligned; I1, Your impact on Profile.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-130</span></span>
</header>
${h2('1 · How is this calculated? (P)', 'Maya taps it under the price')}
${P_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · Impact USJ (I)', 'Maya\'s figures')}
${I_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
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
export { receipt, impactPage, impactRow };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
