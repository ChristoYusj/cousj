// Section 3, sub-section C: dialogs, messages and banners (Step 0, Sat 10 Oct 2026; A settled by S0-62, B by S0-66).
// ROUND 2 (same day): the student chose D2 (the confirmation sheet) but asked for more professional wording that mentions the
// cancellation fee, and M1 (in the sheet) but found it "a bit ugly": D2 is redrawn with the new copy (with and without the X6
// wallet) and M1 in two lighter forms, M1a (a status line) and M1b (a tappable tinted row). Round 1 is kept in the S0-66 backup
// folder as msg-lab-options-v1.mjs.
// ROUND 3 (same day): the student wrote the notice ("Departure is less than 2 hours away, late cancellation fees may apply.
// Karim Haddad will be notified") and asked for the TEST MODE banner's strip style for the trip change and the late
// cancellation as well: a strip (radius 8, a 2 dp bottom border in the darker tone, a 16 icon, 12/16 600 text); a strip that
// acts is 48 tall (the touch target), the others compact.
// LOCKED (same day, S0-67): the student chose round 4 as drawn ("Lock it"); the round-4 generator is kept outside the repo
// in the S0-67 backup as msg-lab-options-v4.mjs. The snackbar lost its Undo: no 03 RPC undoes a cancellation.
// ROUND 4 (same day): the student found "Changed by the driver" unclear and asked for the fee amount in the late
// cancellation strip. The info strip now says what changed and what Review leads to (M32: Keep my seat / Cancel for
// free), on two lines in the same 48; the warning strip states the fee: 03 §2 floor_to_5(50 % of $1.65) = $0.80 (test)
// (05 and 07 still say $0.83, which ignores the round-down; fixed when C is locked).
//   node make-board.mjs -> design/canvas-src/S3-Messages.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (07 §5.9, §5.10, §5.1): AppSnackbar on Paper's Snackbar for reversible actions (4 s, 10 s with an action), the
// destructive button red (error / onError) and always behind a confirmation, titles that state the consequence, never OK/Cancel,
// "Keep" on the start, the banner colours per state. Two open choices, drawn on the passenger's Trip detail (M26), booked:
//   D the form of the confirmation before a consequence (07 left the dialog's surface and start button to "the dialog board",
//     OQ-UI-18; 05's route table already presents M31 Cancel and M39 Absent as sheets);
//   M where a trip's state banner and its date and campus go on a full-map screen, which has no top bar since S0-62.
// Apple's own alert is not an option: the HIG (alerts.md) asks for an action sheet, not an alert, to confirm an action people
// chose, and an alert's dismiss button must read "Cancel", next to our "Cancel my seat".
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TINT, ON_TINT, ROBOTO, SFT, T, phone, peekTop } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S3-Messages.src.html');
const H = Number(process.env.BOARD_H || 4564);   // the measured height (measure.sh S3-Messages 1840)
const W = 1840;
const RED = '#BA1A1A', WARN = '#FFDEA6', ON_WARN = '#281800', OUTLINE = '#767680', INV = '#303036', ON_INV = '#F3F0F7', INV_PRIMARY = '#BCC2FF';
const BOOKED = { label: 'Message the driver', icon: 'message-text-outline' };

// ---------- pieces ----------
const f = (ios) => ios ? SFT : ROBOTO;
const titleStyle = (ios) => ios ? `font-family: ${SFT}; font-size: 22px; line-height: 28px; font-weight: 600; letter-spacing: -0.3px` : `font-family: ${ROBOTO}; font-size: 24px; line-height: 32px; font-weight: 400`;
const btnText = (ios, lg) => ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: ${lg ? 18 : 16}px; line-height: 24px; font-weight: 500`;
const destructive = (ios, lg, label = 'Cancel my seat') => `<span role="button" style="min-height: ${lg ? 56 : 48}px; box-sizing: border-box; padding: 0 24px; border-radius: 999px; background: ${RED}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; text-align: center; ${btnText(ios, lg)}">${label}</span>`;
const outlined = (ios, lg, label = 'Keep my seat') => `<span role="button" style="min-height: ${lg ? 56 : 48}px; box-sizing: border-box; padding: 0 24px; border-radius: 999px; border: 1px solid ${OUTLINE}; background: #FFFFFF; color: ${NAVY}; display: flex; align-items: center; justify-content: center; text-align: center; ${btnText(ios, lg)}">${label}</span>`;
const strip = (ios, kind, text, act = '') => { const c = { test: ['#FFD75E', '#6E5400', '#231B00', 'flask-outline'], warn: [WARN, '#7A5300', ON_WARN, 'clock-alert-outline'], info: [TINT, NAVY, ON_TINT, 'pencil-outline'] }[kind]; return `<span ${act ? 'role="button" ' : ''}style="display: flex; align-items: ${act ? 'center' : 'flex-start'}; gap: 8px; ${act ? 'min-height: 48px; padding: 0 8px 0 12px' : 'padding: 8px 12px'}; box-sizing: border-box; border-radius: 8px; background: ${c[0]}; border-bottom: 2px solid ${c[1]}; color: ${c[2]}; font-family: ${f(ios)}; font-size: 12px; line-height: 16px; font-weight: 600"><span style="display: flex; ${act ? '' : 'margin-top: 0'}"><i-con name="${c[3]}" size="16" color="${c[2]}"></i-con></span><span style="flex-grow: 1">${text}</span>${act ? `<span style="display: flex; align-items: center; gap: 2px">${act}<i-con name="chevron-right" size="16" color="${c[2]}"></i-con></span>` : ''}</span>`; };
const notice = (ios, fee) => strip(ios, 'warn', fee ? 'Departure is less than 2 hours away, so a late cancellation fee of $0.80 (test) applies. Karim Haddad will be notified.' : 'Departure is less than 2 hours away, so this counts as a late cancellation. Karim Haddad will be notified.');
const testBanner = (ios) => strip(ios, 'test', 'TEST MODE: fictitious money. No real payments.');
const details = (ios) => { const s = T(ios); return `<span style="${s.sec}; color: ${MUTED}; padding: 0 8px; margin-top: -8px">Mon 12 Oct, 07:25 · To CST Mar Roukoz</span>`; };
const TITLE = 'Cancel your seat?';
const scrim = `<div style="position: absolute; inset: 0; background: rgba(0,0,0,0.32)"></div>`;

// D1: a centred dialog (Material's basic dialog on Paper, white surface, buttons stacked at the end when they do not fit)
const dialog = (ios) => `${scrim}<div role="dialog" style="position: absolute; left: 24px; right: 24px; top: 50%; transform: translateY(-50%); box-sizing: border-box; padding: 24px; border-radius: 28px; background: #FFFFFF; display: flex; flex-direction: column; gap: 16px; box-shadow: 0px 8px 24px 0px rgba(0,0,0,0.18)">
<span style="${titleStyle(ios)}; color: ${INK}">${TITLE}</span>
${notice(ios, true)}
<span style="display: flex; flex-direction: column; align-items: flex-end; gap: 8px; margin-top: 8px">${destructive(ios, false)}${outlined(ios, false)}</span>
</div>`;
// D2: a confirmation sheet from the bottom (a modal sheet over the scrim, the same white sheet as the map's; buttons full width)
const confirmSheet = (ios, fee = true) => `${scrim}<div role="dialog" style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: ${ios ? 18 : 48}px 16px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 16px">
${ios ? `<span aria-hidden="true" style="position: absolute; left: 50%; margin-left: -18px; top: 5px; width: 36px; height: 5px; border-radius: 999px; background: rgba(60,60,67,0.30)"></span>` : `<span aria-hidden="true" style="position: absolute; left: 50%; margin-left: -16px; top: 22px; width: 32px; height: 4px; border-radius: 999px; background: ${MUTED}"></span>`}
${fee ? testBanner(ios) : ''}
<span style="${titleStyle(ios)}; color: ${INK}; padding: 0 8px">${TITLE}</span>
${details(ios)}
${notice(ios, fee)}
<span style="display: flex; flex-direction: column; gap: 12px; margin-top: 8px">${destructive(ios, true)}${outlined(ios, true)}</span>
</div>`;

// M1 in the strip style (round 3): the trip's date and campus as the sheet's title, then the info strip, which opens the review
const titleLine = (ios) => `<span style="font-family: ${f(ios)}; font-size: ${ios ? 17 : 16}px; line-height: ${ios ? 22 : 24}px; font-weight: ${ios ? 600 : 500}; letter-spacing: ${ios ? -0.4 : 0.15}px; color: ${INK}">Mon 12 Oct · To CST Mar Roukoz</span>`;
const HEADS = { M1: { h: 92 } };
const sheetHead = (ios) => `<span style="height: 92px; box-sizing: border-box; padding: 0 16px 12px; display: flex; flex-direction: column; gap: 8px">${titleLine(ios)}${strip(ios, 'info', `<span style="display: block">Departure moved: 07:15 → 07:25</span><span style="display: block; font-weight: 400">Keep your seat or cancel for free</span>`, 'Review')}</span>`;
// M2: a white card floating at the top of the map, beside the back button
const floatCard = (ios) => { const s = T(ios); const top = ios ? 62 : 32; return `<div style="position: absolute; left: 72px; right: 16px; top: ${top}px; box-sizing: border-box; padding: 10px 8px 10px 16px; border-radius: 16px; background: #FFFFFF; box-shadow: 0px 4px 14px 0px rgba(17,26,85,0.12); display: flex; flex-direction: column; gap: 8px">${titleLine(ios)}<span style="display: flex; align-items: center; gap: 8px"><span style="flex-grow: 1; display: flex; align-items: center; gap: 8px; ${s.sec}; color: ${ON_TINT}"><i-con name="pencil-outline" size="18" color="${ON_TINT}"></i-con>Changed by the driver</span>${outlined(ios, false, 'Review').replace('padding: 0 24px', 'padding: 0 16px')}</span></div>`; };
// decided, for checking: the snackbar above the bar
const snackbar = (ios) => `<div role="status" style="position: absolute; left: 8px; right: 8px; bottom: ${ios ? 102 + 8 : 104 + 8}px; min-height: 48px; box-sizing: border-box; padding: 0 8px 0 16px; border-radius: 4px; background: ${INV}; color: ${ON_INV}; display: flex; align-items: center; justify-content: space-between; font-family: ${f(ios)}; font-size: 14px; line-height: 20px; box-shadow: 0px 4px 14px 0px rgba(0,0,0,0.2)"><span>Seat cancelled. Karim Haddad was notified.</span></div>`;

const base = (ios, extra) => phone(ios, { s: 'S1', p: 'P2', level: 'peek', top: peekTop(ios, 'P2', 'S1'), ...BOOKED, ...extra });
const withHead = (ios) => phone(ios, { s: 'S1', p: 'P2', level: 'peek', top: peekTop(ios, 'P2', 'S1') - 92, head: sheetHead(ios), ...BOOKED });

const D_OPTS = [
  { key: 'D2', name: 'Chosen · with the wallet (X6)', chosen: true, draw: (ios) => base(ios, { overlay: confirmSheet(ios, true), controlsOn: false }), says: `"Cancel your seat?", the trip under it, then your notice in the warning strip, with the amount: "Departure is less than 2 hours away, so a late cancellation fee of $0.80 (test) applies. Karim Haddad will be notified." The fee is 50 % of the $1.65 share rounded down to 5 cents (03 §2), so $0.80, not $0.83 as round 2 showed. While the wallet runs in test mode, 05 asks for the TEST MODE strip on the cancel sheet. Both strips take the TEST MODE banner style: a tinted strip, a 2 dp bottom line in the darker tone, a small icon and 12/16 semibold text.` },
  { key: 'D2', name: 'Chosen · without the wallet (Core)', chosen: true, draw: (ios) => base(ios, { overlay: confirmSheet(ios, false), controlsOn: false }), says: `Without the wallet extra no fee is ever charged, so the strip leaves the fee out: "Departure is less than 2 hours away, so this counts as a late cancellation. Karim Haddad will be notified." A free cancellation (more than 2 hours before, or after the driver changed the trip) shows no strip. The buttons repeat the action: "Cancel my seat" in red, "Keep my seat".` },
];
const M_OPTS = [
  { key: 'M1', name: 'In the sheet, as a strip', chosen: true, draw: (ios) => withHead(ios), says: `The sheet's title is the trip's date and campus; under it, the state in the same strip style, navy tint with a navy bottom line, on two lines: what changed ("Departure moved: 07:15 → 07:25") and what you can do ("Keep your seat or cancel for free"), with "Review" and a chevron at its end. Review opens the change (M32): old and new times, the new pickup, Keep my seat or Cancel for free. The whole strip is the button, 48 tall. Every M26 state takes this strip in its own colour ("Request pending · expires 07:10" info, "Cancelled by the driver: car problem" error, "Completed" success). The peek grows by 92 while a state shows.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const card = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${label(l)}${inner}</div>`;
const optRow = (o) => card(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', o.draw(false))}${col('iPhone', o.draw(true))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ messages</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 3 of 13 · Shell and components · C: dialogs, messages and banners</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Telling people what happens</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (07 §5.9, §5.10): a snackbar for reversible actions, the destructive button red and always behind a confirmation, titles that state the consequence (never "OK" / "Cancel"), the banner colours per state. Chosen (S0-67): the confirmation sheet from the bottom (D2), with the fee in its warning strip, and the trip's state in the sheet (M1), saying what changed and what Review does. Both take the TEST MODE banner's strip style. Drawn on Trip detail (M26) for a passenger with a booked seat.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Sat 10 Oct 2026 · S0-67</span></span>
</header>
${h2('1 · Confirming a consequence: D2, the new wording', 'Cancelling a seat less than 2 h before departure (M31), over Trip detail')}
${D_OPTS.map(optRow).join('\n')}
${h2('2 · A trip\'s state in the sheet: the strip', 'The driver changed the trip; the date and campus have no top bar to sit in (S0-62)')}
${M_OPTS.map(optRow).join('\n')}
${h2('Already decided, for checking', '')}
${card(`<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', base(false, { overlay: snackbar(false) }))}${col('iPhone', base(true, { overlay: snackbar(true) }))}${says(`The snackbar after the cancel ("Seat cancelled. Karim Haddad was notified."), with no Undo: no 03 RPC undoes a cancellation, so a snackbar offers Undo only where the server can undo: Paper's Snackbar in the inverse colours (#303036, Undo in #BCC2FF), 8 above the bottom bar, over the sheet (S0-66's order: the bar, then the snackbar), 4 s or 10 s with an action, read politely. The iPhone has no system snackbar, so it shows the same.`)}</div>`)}
<p style="margin: 0; max-width: 1600px; font-size: 13px; line-height: 19px; color: ${MUTED}">Not offered: each phone's own alert. Apple's guidelines ask for an action sheet, not an alert, to confirm an action people chose (alerts.md), and an alert's dismiss button must read "Cancel", next to "Cancel my seat". The copy is 05's (M31's title, 07's late-cancel notice); the money line appears only with X6.</p>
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
