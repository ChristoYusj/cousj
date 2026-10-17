// Section 12, sub-section D: X6, the wallet (M51–M56) (Step 0, Fri 16 Oct 2026; A by S0-129, B by S0-130, C by S0-131).
//   node make-board.mjs -> design/canvas-src/S12-Wallet.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M51–M56; MockWallet in TEST MODE, "(test)" after every amount; top-up and withdrawal on the provider's hosted page in
// the system browser, never a card or account number in CoUSJ; a fresh sign-in before withdrawing; the legal limits; S0-124 Wallet in
// Profile's Your rides; the student dislikes pill chips and grey number boxes, S0-131). Open:
//   W the wallet page: 05's sections, or like a banking app (the balance, two round actions, the recent entries).
//   T topping up: three amount tiles and Other (05), or a keypad.
// CHOSEN (same day, S0-132): W2, redesigned ("w2 but we ll design it a bit better": wCard below, a navy balance card), and T1. The
// options generator is kept in the S0-132 backup (W1, T2 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, SOFT, T, aStatus, iStatus } from '../list-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { frame } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S12-Wallet.src.html');
const H = Number(process.env.BOARD_H || 3460);   // the measured height (measure.sh S12-Wallet 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#767680';
const test = (ios) => `<div style="display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 12px; background: ${TINT}"><i-con name="flask-outline" size="18" color="${ON_TINT}"></i-con><span style="${T(ios).cap}; color: ${ON_TINT}; font-weight: 600">TEST MODE · no real money</span></div>`;
const push = (ios, title, inner, b = '') => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, title)}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 110 : 92}px; bottom: 0; overflow: hidden; display: flex; flex-direction: column">${inner}</div>${b}`);
const btn = (ios, t, bg, fg = '#FFFFFF') => `<span role="button" style="height: 52px; flex-shrink: 0; border-radius: 999px; background: ${bg}; color: ${fg}; display: flex; align-items: center; justify-content: center; ${T(ios).button}">${t}</span>`;
const bar = (ios, inner) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 12px 16px ${ios ? 34 : 24}px; background: #FFFFFF; border-top: 1px solid ${SOFT}">${inner}</div>`;
const row = (ios, t, v, sub = '', chev = true) => `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 12px; min-height: 56px; border-bottom: 1px solid ${SOFT}"><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${T(ios).body}; color: ${INK}">${t}</span>${sub ? `<span style="${T(ios).sec}; color: ${MUTED}">${sub}</span>` : ''}</span><span style="${T(ios).body}; color: ${INK}; font-variant-numeric: tabular-nums">${v}</span>${chev ? `<i-con name="chevron-right" size="22" color="${MUTED}"></i-con>` : ''}</div>`;
const head = (ios, t) => `<span style="flex-shrink: 0; padding: 18px 0 4px; ${T(ios).secStrong}; color: ${MUTED}">${t}</span>`;
const ENTRIES = [['arrow-up', 'Ride with Karim Haddad', 'Mon 12 Oct', '−$1.65'], ['plus', 'Top-up', 'Sun 11 Oct', '+$20.00'], ['arrow-up', 'Ride with Karim Haddad', 'Fri 9 Oct', '−$1.65']];
const entry = (ios, [icon, t, d, a]) => `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 14px; min-height: 60px; border-bottom: 1px solid ${SOFT}"><span style="width: 40px; height: 40px; border-radius: 999px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="20" color="${INK}"></i-con></span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${T(ios).body}; color: ${INK}">${t}</span><span style="${T(ios).sec}; color: ${MUTED}">${d}</span></span><span style="${T(ios).body}; color: ${a.startsWith('+') ? TEAL : INK}; font-variant-numeric: tabular-nums">${a}</span></div>`;
const roundAct = (ios, icon, t) => `<span role="button" style="display: flex; flex-direction: column; align-items: center; gap: 8px"><span style="width: 56px; height: 56px; border-radius: 999px; background: ${NAVY}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="26" color="#FFFFFF"></i-con></span><span style="${T(ios).secStrong}; color: ${INK}">${t}</span></span>`;

const w05 = (ios) => push(ios, 'Wallet', `${test(ios)}<div style="display: flex; flex-direction: column; padding: 16px 0 8px"><span style="${T(ios).sec}; color: ${MUTED}">Balance</span><span style="font-family: ${T(ios).f}; font-size: 36px; line-height: 44px; font-weight: 600; color: ${INK}">$18.35</span></div>${row(ios, 'Available', '$16.70', '', false)}${row(ios, 'Held', '$1.65', '', false)}<div style="display: flex; gap: 10px; padding: 14px 0">${btn(ios, 'Top up', NAVY).replace('flex-shrink: 0;', 'flex: 1;')}${btn(ios, 'Withdraw', '#FFFFFF', NAVY).replace('flex-shrink: 0;', `flex: 1; border: 1px solid ${OUT};`)}</div>${row(ios, 'Held amounts', '1')}${row(ios, 'History', '')}${row(ios, 'Limits', '', 'Balance up to $3,000 · $10,000 a month')}`);
const wBank = (ios) => push(ios, 'Wallet', `${test(ios)}<div style="display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 22px 0 16px"><span style="font-family: ${T(ios).f}; font-size: 44px; line-height: 52px; font-weight: 600; color: ${INK}">$18.35</span><span style="${T(ios).sec}; color: ${MUTED}">$1.65 held for Monday’s ride</span></div><div style="display: flex; justify-content: center; gap: 40px; padding-bottom: 8px">${roundAct(ios, 'plus', 'Top up')}${roundAct(ios, 'arrow-down', 'Withdraw')}</div>${head(ios, 'Recent')}${ENTRIES.map((e) => entry(ios, e)).join('')}<span role="button" style="padding: 14px 0; ${T(ios).secStrong}; color: ${NAVY}">See all</span>`);

const amt = (ios, a, on) => `<span role="radio" style="flex: 1; height: 64px; border-radius: 16px; box-sizing: border-box; ${on ? `background: ${NAVY}; border: 1px solid ${NAVY}; color: #FFFFFF` : `border: 1px solid ${OUT}; color: ${INK}`}; display: flex; align-items: center; justify-content: center; font-family: ${T(ios).f}; font-size: 20px; font-weight: 600">${a}</span>`;
const tiles = (ios) => push(ios, 'Top up', `${test(ios)}<span style="padding: 20px 0 10px; ${T(ios).name}; color: ${INK}">How much?</span><div style="display: flex; gap: 10px">${amt(ios, '$5', false)}${amt(ios, '$10', false)}${amt(ios, '$20', true)}</div><span role="button" style="padding: 16px 0; ${T(ios).secStrong}; color: ${NAVY}">Other amount</span><span style="${T(ios).sec}; color: ${MUTED}">You can add up to $2,981.65.</span>`, bar(ios, btn(ios, 'Continue', NAVY)));
const key = (ios, k) => `<span role="button" style="height: 56px; display: flex; align-items: center; justify-content: center; font-family: ${T(ios).f}; font-size: 26px; color: ${INK}">${k}</span>`;
const keypad = (ios) => push(ios, 'Top up', `${test(ios)}<div style="display: flex; flex-direction: column; align-items: center; padding: 26px 0 8px"><span style="font-family: ${T(ios).f}; font-size: 52px; line-height: 60px; font-weight: 600; color: ${INK}">$20</span><span style="${T(ios).sec}; color: ${MUTED}">Up to $2,981.65</span></div><div style="display: grid; grid-template-columns: repeat(3, 1fr); padding: 8px 12px">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map((k) => key(ios, k)).join('')}</div>`, bar(ios, btn(ios, 'Continue', NAVY)));
const withdraw = (ios) => push(ios, 'Withdraw', `${test(ios)}<span style="padding: 20px 0 10px; ${T(ios).name}; color: ${INK}">$16.70 available</span>${['Whish', 'OMT', 'Bank account'].map((d, i) => `<div role="radio" style="display: flex; align-items: center; gap: 14px; min-height: 52px; border-bottom: 1px solid ${SOFT}"><span style="width: 20px; height: 20px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${i === 0 ? NAVY : OUT}; display: flex; align-items: center; justify-content: center">${i === 0 ? `<span style="width: 10px; height: 10px; border-radius: 999px; background: ${NAVY}"></span>` : ''}</span><span style="${T(ios).body}; color: ${INK}">${d}</span></div>`).join('')}<span style="padding-top: 14px; ${T(ios).sec}; color: ${MUTED}">You’ll confirm where it goes on the test page. Never enter a real account number.</span>`, bar(ios, btn(ios, 'Withdraw $16.70', NAVY)));

// S0-132: the balance in a navy card (TEST label inside it), the actions as two round buttons under it, the entries grouped by day
const cardAct = (ios, icon, t) => `<span role="button" style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 8px"><span style="width: 52px; height: 52px; border-radius: 999px; background: ${TINT}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${NAVY}"></i-con></span><span style="${T(ios).secStrong}; color: ${INK}">${t}</span></span>`;
const wCard = (ios) => push(ios, 'Wallet', `<div style="position: relative; padding: 18px 20px 20px; border-radius: 24px; background: linear-gradient(135deg, #2E3A86 0%, ${NAVY} 60%, #111A55 100%); color: #FFFFFF"><span style="position: absolute; right: 14px; top: 14px; padding: 3px 8px; border-radius: 6px; background: rgba(255,255,255,0.16); ${T(ios).cap}; font-weight: 600; color: #FFFFFF">TEST MODE</span><span style="${T(ios).sec}; color: rgba(255,255,255,0.75)">Balance</span><div style="font-family: ${T(ios).f}; font-size: 40px; line-height: 48px; font-weight: 600; margin-top: 2px">$18.35</div><div role="button" style="display: flex; align-items: center; gap: 6px; margin-top: 10px; ${T(ios).sec}; color: rgba(255,255,255,0.85)"><i-con name="lock-outline" size="16" color="rgba(255,255,255,0.85)"></i-con><span>$1.65 held for Monday\u2019s ride</span><i-con name="chevron-right" size="16" color="rgba(255,255,255,0.85)"></i-con></div></div><div style="display: flex; padding: 18px 24px 4px">${cardAct(ios, 'plus', 'Top up')}${cardAct(ios, 'arrow-down', 'Withdraw')}${cardAct(ios, 'history', 'History')}</div>${head(ios, 'This week')}${ENTRIES.slice(0, 2).map((e) => entry(ios, e)).join('')}${head(ios, 'Last week')}${entry(ios, ENTRIES[2])}`);
const W_OPTS = [
  { key: 'W1', name: '05’s sections', phones: [['Android', w05(false)], ['iPhone', w05(true)]],
    says: `05: the balance, Available and Held rows, Top up and Withdraw side by side, then rows for Held amounts, History and Limits. Everything named; a page of rows.` },
  { key: 'W2', name: 'Chosen · like a banking app, redesigned', chosen: true, phones: [['Android', wCard(false)], ['iPhone', wCard(true)]],
    says: `Your choice (S0-132), redesigned ("w2 but we ll design it a bit better"): the balance in a navy card with a small TEST MODE label and the held amount on a line that opens Held amounts; three round actions under it (Top up, Withdraw, History); the entries grouped by week, money in shown in teal. The limits move to History's footer.` },
];
const T_OPTS = [
  { key: 'T1', name: 'Chosen · three amounts and Other (05)', chosen: true, phones: [['Android', tiles(false)], ['iPhone', tiles(true)]],
    says: `Your choice (S0-132). "How much?", three large amount tiles ($5, $10, $20; navy when picked), Other amount, the headroom line, Continue to the test payment page. Two taps for most top-ups.` },
  { key: 'T2', name: 'A keypad', phones: [['Android', keypad(false)], ['iPhone', keypad(true)]],
    says: `The amount large with a number pad, like sending money in a banking app. Any amount; more taps for the usual $20.` },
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
const wdRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: Withdraw (M56)' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', withdraw(false))}${says(`05 M56: the available amount, where it goes (Whish, OMT or a bank account), the test-page line, Withdraw; then the USJ sign-in again and the provider's test page. CoUSJ never asks for an account number.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ wallet</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 12 of 13 · Extras · D: the wallet (X6)</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Paying for rides</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M51–M56): a test wallet, "TEST MODE" on every screen; a seat's price is held when booked and goes to the driver after arrival; top-ups and withdrawals finish on the provider's test page in the browser, CoUSJ never asks for a card or account number; signing in again before withdrawing. Chosen (S0-132): W2 redesigned, a navy balance card, round actions and the entries by week; T1, three amounts.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-132</span></span>
</header>
${h2('1 · The wallet (W)', 'Maya opens Wallet')}
${W_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · Top up (T)', 'Maya taps Top up')}
${T_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('3 · Withdraw', 'For checking')}
${wdRow}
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
export { wBank, tiles };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
