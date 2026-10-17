// Section 13, sub-section E: the audit log (C11) and the extras' pages: pricing (C12), vehicle review (C13), stats (C14), wallet (C15–C17)
// (Step 0, Fri 16 Oct 2026; A by S0-135, B by S0-136, C by S0-137, D by S0-138).
//   node make-board.mjs -> design/canvas-src/S13-Ops.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (06 §9.11–§9.17: the audit log newest first with filters, never editable; fuel prices from IPT wait for one admin's
// approval, with the change against the last approved value; vehicles flagged for review approved, downgraded or rejected with a reason;
// stats are aggregates only; the wallet kill switch with a typed confirmation; S0-136 the Decide panel; S0-136b no grey helper lines). Open:
//   Q the approval queues (fuel prices, vehicles): a table with Approve and Reject on each row, or the list on the left and the selected
//     item with the Decide panel on the right.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, RED, SOFT } from '../list-lab/make-board.mjs';
import { shell, tag } from '../moderation-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S13-Ops.src.html');
const H = Number(process.env.BOARD_H || 4060);   // the measured height (measure.sh S13-Ops 1840)
const W = 1840;
const OUT = '#C7C5D0';
const EXTRA = [['cash-multiple', 'Pricing'], ['car-search-outline', 'Vehicle review'], ['chart-box-outline', 'Stats'], ['wallet-outline', 'Wallet']];
const extraNav = (a) => EXTRA.map(([i, t]) => `<div style="display: flex; align-items: center; gap: 10px; height: 38px; padding: 0 10px; border-radius: 10px; ${i === a ? `background: ${TINT}; color: ${ON_TINT}; font-weight: 600` : `color: ${INK}`}; font-size: 14px"><i-con name="${i}" size="20" color="${i === a ? ON_TINT : INK}"></i-con><span style="flex-grow: 1">${t}</span></div>`).join('');
const sA = (a, i) => shell(a, i).replace('Nadine Sfeir', 'Elie Khoury').replace('Moderator · Sign out', 'Admin · Sign out').replace('<span style="flex-grow: 1">Audit log</span></div>', () => '<span style="flex-grow: 1">Audit log</span></div>' + extraNav(a));
const th = (cols, heads) => `<div style="display: grid; grid-template-columns: ${cols}; gap: 10px; padding: 10px 16px; background: #F7F7FA; font-size: 12px; font-weight: 600; color: ${MUTED}">${heads.map((h) => `<span>${h}</span>`).join('')}</div>`;
const tr = (cols, cells, on = false) => `<div style="display: grid; grid-template-columns: ${cols}; gap: 10px; align-items: center; padding: 11px 16px; border-top: 1px solid ${SOFT}; ${on ? `background: ${TINT};` : ''} font-size: 14px; color: ${INK}">${cells.map((c) => `<span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${c}</span>`).join('')}</div>`;
const table = (cols, heads, rows, sel = -1) => `<div style="border: 1px solid ${SOFT}; border-radius: 14px; overflow: hidden">${th(cols, heads)}${rows.map((r, i) => tr(cols, r, i === sel)).join('')}</div>`;
const title = (t, right = '') => `<div style="display: flex; align-items: center; justify-content: space-between; padding-bottom: 14px"><h1 style="margin: 0; font-size: 24px; font-weight: 700; color: ${INK}">${t}</h1>${right}</div>`;
const sbtn = (t, bg = NAVY, fg = '#FFFFFF', border = '') => `<span style="height: 30px; padding: 0 12px; border-radius: 999px; background: ${bg}; color: ${fg}; ${border}; display: flex; align-items: center; font-size: 12px; font-weight: 600; white-space: nowrap">${t}</span>`;
const tabs = (items, k) => `<div style="display: flex; gap: 18px; padding-bottom: 14px; font-size: 14px">${items.map((t, i) => `<span style="${i === k ? `color: ${NAVY}; font-weight: 600; border-bottom: 2px solid ${NAVY}; padding-bottom: 4px` : `color: ${INK}`}">${t}</span>`).join('')}</div>`;
const FUEL = [['95 octane', '1,795,000', '89,750', '$1.00', '+2.3%', '9 Oct'], ['98 octane', '1,836,000', '91,800', '$1.03', '+2.1%', '9 Oct'], ['Diesel', '1,612,000', '80,600', '$0.90', '−0.8%', '9 Oct']];
const qCols = '1fr 1fr 1fr 70px 80px 80px 150px';
const q1 = sA('cash-multiple', `${title('Pricing')}${tabs(['Fuel price queue', 'Fuel history', 'Electricity', 'Exchange rate', 'Cost-share rules'], 0)}${table(qCols, ['Grade', 'LBP per 20 L', 'LBP per litre', 'USD/L', 'Change', 'Effective', ''], FUEL.map((r) => [...r, `<span style="display: flex; gap: 6px">${sbtn('Approve')}${sbtn('Reject', '#FFFFFF', RED, `border: 1px solid ${RED}`)}</span>`]))}`);
const qCols2 = '1fr 1fr 80px 80px';
const radio = (t, on) => `<div style="display: flex; align-items: center; gap: 10px; padding: 6px 0"><span style="width: 18px; height: 18px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${on ? NAVY : OUT}; display: flex; align-items: center; justify-content: center">${on ? `<span style="width: 8px; height: 8px; border-radius: 999px; background: ${NAVY}"></span>` : ''}</span><span style="font-size: 14px; color: ${INK}">${t}</span></div>`;
const kv = (k, v) => `<div style="display: flex; justify-content: space-between; padding: 7px 0; border-top: 1px solid ${SOFT}; font-size: 13px"><span style="color: ${MUTED}">${k}</span><span style="color: ${INK}">${v}</span></div>`;
const decide = `<aside style="width: 310px; flex-shrink: 0; padding: 16px 18px; border-radius: 16px; border: 1px solid ${SOFT}; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 15px; font-weight: 700; color: ${INK}; padding-bottom: 6px">95 octane · 9 Oct</span>${kv('Per 20 L', '1,795,000 LBP')}${kv('Per litre', '89,750 LBP')}${kv('Last approved', '87,750 LBP')}${kv('Change', '+2.3%')}${kv('Source', 'IPT, decision 214')}<div style="height: 8px"></div>${radio('Approve', true)}${radio('Reject', false)}<span style="display: flex; flex-direction: column; gap: 4px; padding-top: 8px"><span style="font-size: 12px; color: ${MUTED}">Reason</span><span style="height: 52px; border-radius: 10px; border: 1px solid ${OUT}; padding: 8px 10px; font-size: 13px; color: ${MUTED}">Matches the IPT table</span></span><span style="margin-top: 10px; height: 40px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 600">Approve 95 octane</span></aside>`;
const q2 = sA('cash-multiple', `${title('Pricing')}${tabs(['Fuel price queue', 'Fuel history', 'Electricity', 'Exchange rate', 'Cost-share rules'], 0)}<div style="display: flex; gap: 20px; align-items: flex-start"><div style="flex-grow: 1; min-width: 0">${table(qCols2, ['Grade', 'LBP per litre', 'Change', 'Effective'], FUEL.map((r) => [r[0], r[2], r[4], r[5]]), 0)}</div>${decide}</div>`);
const audit = sA('history', `${title('Audit log', `<span style="display: flex; gap: 8px">${['Last 7 days', 'Anyone', 'Any action'].map((f) => `<span style="height: 34px; padding: 0 12px; border: 1px solid ${OUT}; border-radius: 10px; display: flex; align-items: center; gap: 4px; font-size: 13px; color: ${INK}">${f} <i-con name="menu-down" size="18" color="${INK}"></i-con></span>`).join('')}</span>`)}${table('110px 1fr 1.2fr 1fr 1.6fr', ['Time', 'Who', 'Action', 'About', 'Reason'], [['16 Oct 09:12', 'Nadine Sfeir', 'Warning', 'Karim Haddad', 'Threatening messages in the chat'], ['16 Oct 08:40', 'Elie Khoury', 'Campus edited', 'CSM', 'Corrected the reference point'], ['15 Oct 17:05', 'Elie Khoury', 'Fuel price approved', '95 octane', 'Matches the IPT table'], ['15 Oct 11:20', 'System', 'Trip cancelled', 'Mon 12 Oct 07:30', 'Driver suspended']])}`);
const kill = `<div style="display: flex; align-items: center; gap: 16px; padding: 18px 20px; border-radius: 16px; border: 1px solid ${SOFT}"><span style="width: 44px; height: 44px; border-radius: 999px; background: ${TINT}; display: flex; align-items: center; justify-content: center"><i-con name="cash-check" size="24" color="${ON_TINT}"></i-con></span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="font-size: 16px; font-weight: 700; color: ${INK}">Paid rides are on</span><span style="font-size: 13px; color: ${MUTED}">Since 1 Oct · Elie Khoury</span></span>${sbtn('Turn off paid rides', '#FFFFFF', RED, `border: 1px solid ${RED}`)}</div>`;
const wallet = sA('wallet-outline', `${title('Wallet', tag('TEST MODE'))}${kill}<div style="height: 18px"></div>${table('1.6fr 1fr', ['', ''], [['Money held for rides', '$412.50 · 250 holds'], ['Disputes with money', '1'], ['Releases blocked', '0'], ['Checks', `<span style="color: ${TEAL}; font-weight: 600">All passing · 09:00</span>`]]).replace(th('1.6fr 1fr', ['', '']), '')}`);

// round two (same day): the student, "why approve fuel proces, they are live everywhere , trust the most popular and official source":
// fuel prices apply automatically (fuelAuto); the queue choice now concerns the flagged cars only
const fuelAuto = sA('cash-multiple', `${title('Pricing')}${tabs(['Fuel', 'Electricity', 'Exchange rate', 'Cost-share rules'], 0)}<div style="display: flex; align-items: center; gap: 16px; padding: 16px 20px; border-radius: 16px; border: 1px solid ${SOFT}; margin-bottom: 18px"><span style="width: 44px; height: 44px; border-radius: 999px; background: ${TINT}; display: flex; align-items: center; justify-content: center"><i-con name="gas-station-outline" size="24" color="${ON_TINT}"></i-con></span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="font-size: 16px; font-weight: 700; color: ${INK}">95 octane · 89,750 LBP per litre</span><span style="font-size: 13px; color: ${MUTED}">Official weekly price · updated automatically · 9 Oct</span></span><span style="font-size: 13px; font-weight: 600; color: ${TEAL}">Up to date</span></div>${table('1fr 1fr 1fr 1fr', ['Week of', '95 octane, LBP/L', '98 octane, LBP/L', 'Diesel, LBP/L'], [['9 Oct', '89,750', '91,800', '80,600'], ['2 Oct', '87,750', '89,900', '81,250'], ['25 Sep', '88,400', '90,450', '81,900']])}`);
// S0-139: only a model not found in the database flags a car
const VEH = [['Karim Haddad', 'Chery Tiggo 2 2022', 'Small SUV'], ['Fadi Nassar', 'BYD F3 2015', 'Small car'], ['Joe Rizk', 'Geely Emgrand 2020', 'Medium car']];
const vq1 = sA('car-search-outline', `${title('Vehicle review')}${table('1.2fr 1.4fr 1.2fr 150px', ['Driver', 'Car', 'Why', ''], VEH.map((r) => [...r, `<span style="display: flex; gap: 6px">${sbtn('Approve')}${sbtn('Lower', '#FFFFFF', NAVY, `border: 1px solid ${OUT}`)}</span>`]))}`);
const vdecide = `<aside style="width: 310px; flex-shrink: 0; padding: 16px 18px; border-radius: 16px; border: 1px solid ${SOFT}; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 15px; font-weight: 700; color: ${INK}; padding-bottom: 6px">Chery Tiggo 2 2022</span>${kv('Driver', 'Karim Haddad')}${kv('Category chosen', 'Small SUV')}${kv('Fuel use used', '7.4 L / 100 km')}<div style="height: 8px"></div>${radio('Approve', true)}${radio('Lower to a small car', false)}${radio('Reject', false)}<span style="display: flex; flex-direction: column; gap: 4px; padding-top: 8px"><span style="font-size: 12px; color: ${MUTED}">Reason</span><span style="height: 52px; border-radius: 10px; border: 1px solid ${OUT}; padding: 8px 10px; font-size: 13px; color: ${MUTED}">Small SUV matches the model</span></span><span style="margin-top: 10px; height: 40px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 600">Approve Small SUV</span></aside>`;
const vq2 = sA('car-search-outline', `${title('Vehicle review')}<div style="display: flex; gap: 20px; align-items: flex-start"><div style="flex-grow: 1; min-width: 0">${table('1.2fr 1.4fr 1.2fr', ['Driver', 'Car as typed', 'Category chosen'], VEH, 0)}</div>${vdecide}</div>`);
const Q_OPTS_2 = [
  { key: 'Q3', name: 'Approve or Lower on each row', view: vq1,
    says: `Each flagged car is a row (driver, car, why it was flagged) with Approve and Lower; either opens the reason pop-up. Quick for a short list.` },
  { key: 'Q4', name: 'Chosen · list left, Decide right', chosen: true, view: vq2,
    says: `Your choice (S0-139), with "only not found model get flagged": the cars whose model was not in the database, each with the category the driver picked, on the left; the selected car on the right, then Approve, Lower to a smaller category or Reject, the reason and one button. The same Decide panel as reports and members.` },
];
const Q_OPTS = [
  { key: 'Q1', name: 'Approve and Reject on each row', view: q1,
    says: `Each pending fuel price (and each flagged car) is a row with its numbers and two buttons; either opens the reason dialog. Fast for a short queue; the reason is a pop-up.` },
  { key: 'Q2', name: 'List left, Decide right', rec: true, view: q2,
    says: `The queue on the left; the selected row's details on the right (the price per litre, the last approved one, the change, the source), then Approve or Reject, the reason and one button named after the choice. The same Decide panel as reports and members (S0-136, S0-137).` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 420) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${o.view}${says(o.says)}</div>`);
const fixed = (n, v, t) => cardBox(`${keyHead({ key: '✓', name: n })}<div style="display: flex; gap: 32px; align-items: flex-start">${v}${says(t)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ console operations</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&amp;display=swap" rel="stylesheet">
<style>body{margin:0} p, span, li { text-wrap-style: pretty }</style>
</helmet>
<div style="width: ${W}px; height: ${H}px; box-sizing: border-box; padding: 56px; display: flex; flex-direction: column; gap: 32px; background: ${BG}; font-family: Inter, system-ui, sans-serif; color: ${INK}">
<header style="display: flex; align-items: flex-end; justify-content: space-between; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 13 of 13 · Admin console · E: audit log and the extras' pages</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Keeping it honest</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (06 §9.11–§9.17): every staff action is in the audit log and can never be edited; fuel prices apply automatically from the official weekly list; a car whose model is not found waits for a staff decision with a reason; stats are totals only; paid rides can be switched off by typing a confirmation. Chosen (S0-139): fuel prices automatic; only a model not found flags a car; vehicle review with the Decide panel.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-139</span></span>
</header>
${h2('1 · Fuel prices', 'Applied automatically')}
${fixed('Your change: fuel prices are automatic', fuelAuto, `The official weekly price list applies on its own, no approval ("trust the most popular and official source"). The page shows the price in use and the past weeks. If a fetch fails or a value jumps implausibly, the last price stays and the admins get a notice.`)}
${h2('2 · Vehicle review', 'Elie checks the cars whose model was not found')}
${Q_OPTS_2.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('3 · Audit log and wallet', 'For checking')}
${fixed('Already decided: the audit log (C11)', audit, `Newest first, filtered by period, person and action; each row opens the full reason and what changed. Admins only; nothing can be edited or deleted.`)}
${fixed('Already decided: the wallet (C15)', wallet, `The paid-rides switch (turning it off asks to type PAID RIDES OFF and returns every held amount), the money held, disputes, blocked releases and the nightly checks.`)}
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
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
