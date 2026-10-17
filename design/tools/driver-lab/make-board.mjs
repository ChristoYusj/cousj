// Section 4, sub-section C: the driver attestation (Step 0, Sun 11 Oct 2026; A by S0-73 … S0-76, B by S0-77/S0-78).
//   node make-board.mjs -> design/canvas-src/S4-Driver.src.html (static; <i-con> is resolved by canvas-build)
// 05 M08: before anyone drives, two checkboxes ("I hold a valid driving licence", "The car I drive is insured"), "We don't collect
// documents. False statements can lead to suspension.", "When you drive, your booked passengers see your position from Start trip
// until the trip ends.", Confirm; attested: "You can offer rides", the date, Withdraw (blocked while the member has upcoming trips
// as a driver: "Cancel your upcoming trips first"). Opened from Profile and as a step of "Offer a ride", then back to the draft.
// Open: D, the attestation as a page (like the first-run page of S0-78) or as a sheet over "Offer a ride".
// CHOSEN (same day, S0-79): D1, the page; the options generator is kept outside the repo in the S0-79 backup.
// CHANGED (same day, S0-80): no Driving page once attested. The student: "remove the whole page and remove the sentence too, its
// trivial". Profile's Driving row says "You can offer rides"; tapping it opens S0-67's ConfirmSheet, "Stop offering rides?", Withdraw
// and Keep offering rides, nothing else. The S0-79 drawing of the attested page is kept in the S0-80 backup.
// CHANGED AGAIN (same day, S0-81): no Driving row and no Withdraw at all. The student: "remove this whole thing all together, whoever
// wants will offer and whoever doesnt will not why do we have this setting". The page opens only at the first "Offer a ride" (and again
// if the attestation's text version changes). S0-80's row and sheet are kept in the S0-81 backup.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, GLASS, aStatus, iStatus, frame } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S4-Driver.src.html');
const H = Number(process.env.BOARD_H || 1546);   // the measured height (measure.sh S4-Driver 1840)
const W = 1840;
const OUTLINE = '#767680', RED = '#BA1A1A', SOFT = '#ECECF2';

const S = (ios) => ({
  head: 'font-family: Inter, system-ui, sans-serif; font-size: 28px; line-height: 36px; font-weight: 800; letter-spacing: -0.4px',
  body: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; letter-spacing: 0.5px`,
  sec: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; letter-spacing: -0.2px` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; letter-spacing: 0.25px`,
  small: `font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px`,
  button: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px`,
  title: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 22px; line-height: 28px`,
});
const gap = (h) => `<div style="height: ${h}px; flex-shrink: 0"></div>`;
const primary = (ios, label, { off = false, h = 48 } = {}) => `<span role="button" ${off ? 'aria-disabled="true" ' : ''}style="height: ${h}px; flex-shrink: 0; border-radius: 999px; background: ${off ? 'rgba(27,27,33,0.12)' : NAVY}; color: ${off ? 'rgba(27,27,33,0.38)' : '#FFFFFF'}; ${S(ios).button}; display: flex; align-items: center; justify-content: center">${label}</span>`;
const outlined = (ios, label, color = NAVY) => `<span role="button" style="height: 48px; flex-shrink: 0; box-sizing: border-box; border-radius: 999px; border: 1px solid ${OUTLINE}; color: ${color}; ${S(ios).button}; display: flex; align-items: center; justify-content: center">${label}</span>`;
// S0-78's tick box rows: 36 tall, a 48 dp touch area through the hit slop
const check = (ios, label, on = false) => `<span role="checkbox" aria-checked="${on}" style="display: flex; align-items: center; gap: 12px; min-height: 36px"><span style="width: 24px; height: 24px; flex-shrink: 0; display: flex; align-items: center; justify-content: center"><span style="width: 18px; height: 18px; box-sizing: border-box; border-radius: 2px; ${on ? `background: ${NAVY}; display: flex; align-items: center; justify-content: center` : `border: 2px solid ${MUTED}`}">${on ? '<i-con name="check" size="14" color="#FFFFFF"></i-con>' : ''}</span></span><span style="${S(ios).body}; color: ${INK}">${label}</span></span>`;
const note = (ios, icon, t) => `<span style="display: flex; align-items: flex-start; gap: 10px"><span style="display: flex; padding-top: 1px"><i-con name="${icon}" size="18" color="${MUTED}"></i-con></span><span style="${S(ios).sec}; color: ${MUTED}">${t}</span></span>`;
const NOTES = (ios) => `${note(ios, 'file-document-remove-outline', "We don't collect documents. False statements can lead to suspension.")}${note(ios, 'map-marker-radius-outline', 'When you drive, your booked passengers see your position from Start trip until the trip ends.')}`;
const LICENCE = 'I hold a valid driving licence', INSURED = 'The car I drive is insured';

// a pushed page's small top bar (S0-62), back only
const backBar = (ios, title = '') => ios
  ? `<div style="position: absolute; left: 0; right: 0; top: 54px; height: 52px; display: flex; align-items: center; justify-content: center"><span role="button" aria-label="Back" style="position: absolute; left: 16px; top: 4px; width: 44px; height: 44px; border-radius: 999px; ${GLASS}; display: flex; align-items: center; justify-content: center"><i-con name="chevron-left" size="26" color="${INK}"></i-con></span><span style="${S(ios).title}; color: ${INK}">${title}</span></div>`
  : `<div style="position: absolute; left: 0; right: 0; top: 24px; height: 64px; box-sizing: border-box; padding: 0 4px; display: flex; align-items: center; gap: 4px"><span role="button" aria-label="Back" style="width: 48px; height: 48px; display: flex; align-items: center; justify-content: center"><i-con name="arrow-left" size="24" color="${NAVY}"></i-con></span><span style="${S(ios).title}; color: ${NAVY}">${title}</span></div>`;
const white = (ios, inner) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${inner}`);

// D1: a page, like the first-run page (S0-78)
const page = (ios, on) => white(ios, `${backBar(ios)}<div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 118 : 96}px; display: flex; flex-direction: column"><h1 style="margin: 0; ${S(ios).head}; color: ${NAVY}">Before you drive</h1>${gap(6)}<p style="margin: 0; ${S(ios).small}; color: ${MUTED}">Confirm both to offer rides. You only do this once.</p>${gap(20)}${check(ios, LICENCE, on)}${check(ios, INSURED, on)}${gap(20)}<div style="display: flex; flex-direction: column; gap: 12px">${NOTES(ios)}</div></div><div style="position: absolute; left: 24px; right: 24px; bottom: ${ios ? 34 + 16 : 24 + 16}px">${primary(ios, 'Confirm', { off: !on })}</div>`);
// D2: a sheet over "Offer a ride" (the S0-67 sheet: white, a handle, a scrim)
const behind = (ios) => `<div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 118 : 100}px; display: flex; flex-direction: column; gap: 16px; opacity: 1"><span style="${S(ios).head}; color: ${NAVY}">Offer a ride</span><span style="height: 132px; border-radius: 16px; border: 1px solid ${OUTLINE}"></span><span style="height: 56px; border-radius: 16px; border: 1px solid ${OUTLINE}"></span></div>`;
const sheet = (ios, on) => { const r = ios ? 34 : 28; return white(ios, `${backBar(ios)}${behind(ios)}<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(27,27,33,0.32)"></div><div role="dialog" aria-label="Before you drive" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 0 24px ${ios ? 34 + 12 : 24 + 12}px; background: #FFFFFF; border-radius: ${r}px ${r}px 0 0; display: flex; flex-direction: column"><span aria-hidden="true" style="align-self: center; margin: ${ios ? 5 : 22}px 0 ${ios ? 19 : 14}px; width: ${ios ? 36 : 32}px; height: ${ios ? 5 : 4}px; border-radius: 999px; background: ${ios ? 'rgba(60,60,67,0.30)' : MUTED}"></span><h2 style="margin: 0; font-family: Inter, system-ui, sans-serif; font-size: 22px; line-height: 28px; font-weight: 800; color: ${NAVY}">Before you drive</h2>${gap(4)}<p style="margin: 0; ${S(ios).small}; color: ${MUTED}">Confirm both to offer rides. You only do this once.</p>${gap(14)}${check(ios, LICENCE, on)}${check(ios, INSURED, on)}${gap(14)}<div style="display: flex; flex-direction: column; gap: 10px">${NOTES(ios)}</div>${gap(20)}${primary(ios, 'Confirm', { off: !on, h: 56 })}</div>`); };

const D_OPTS = [
  { key: 'D1', name: 'Chosen · a page, like the first-run page', chosen: true, draw: [['Android · not ticked', () => page(false, false)], ['iPhone · both ticked', () => page(true, true)]],
    says: `The first-run page's pattern (S0-78) for the second time a member promises something: "Before you drive", the small line "Confirm both to offer rides. You only do this once.", the two tick boxes close together, then the two facts in grey with their icons ("We don't collect documents. False statements can lead to suspension.", and S0-58's line on the position), and Confirm at the bottom, grey until both are ticked. It opens the first time the member taps "Offer a ride", then goes back to the trip being written, nothing lost (05). Not chosen: D2, the same content in a sheet over "Offer a ride".` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${label(l)}${inner}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${o.draw.map(([l, f]) => col(l, f())).join('')}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ driver attestation</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 4 of 13 · Sign-in and onboarding · C: the driver attestation</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Before you drive</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M08, APP-CONCEPT §1, S0-58): before anyone offers a ride they confirm a valid licence and an insured car, with no documents stored; the position line of S0-58. Chosen (S0-79): a page in the first-run page's pattern (D1), shown the first time the member taps "Offer a ride". Then (S0-81): nothing after confirming, no Driving row in Profile and no Withdraw.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Sun 11 Oct 2026 · S0-79, S0-81</span></span>
</header>
${h2('1 · The attestation (D)', 'Once, the first time the member taps "Offer a ride"')}
${D_OPTS.map(optRow).join('\n')}
${h2('2 · After confirming: nothing', 'Your change (S0-81): no Driving row in Profile, no Withdraw')}
${cardBox(says(`Your change (S0-81; it replaces S0-80's Driving row and withdraw sheet): offering rides is optional, so there is nothing to switch off. A member who doesn't want to drive simply never offers a ride. Profile has no Driving row and there is no Withdraw. "Before you drive" appears once, the first time the member taps "Offer a ride", and again only if the text of the two statements changes (a new version).`, 1500))}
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
