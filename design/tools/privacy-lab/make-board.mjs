// Section 11, sub-section C: the Privacy centre (M58), consents (M59), download my data (M60), delete my account (M61) (Step 0, Fri 16 Oct
// 2026; A by S0-124/S0-124b, B by S0-125).
//   node make-board.mjs -> design/canvas-src/S11-Privacy.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M58–M61; APP-CONCEPT §2 settle first, then delete; one export per 24 h; step-up sign-in before deleting). Open:
//   K what CoUSJ keeps: the full list at the top of the Privacy centre (05), or one row that opens it.
//   D deleting: 05's three steps (blockers, what happens, confirm), or one page.
// CHOSEN (same day, S0-126): K2 without the grey line; D2 with the e-mail typed to confirm (the checkbox goes); chats read-only 7 days
// after the trip (was 24 h). The options generator is kept in the S0-126 backup (K1, D1 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, RED, SOFT, T, aStatus, iStatus } from '../list-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { frame } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S11-Privacy.src.html');
const H = Number(process.env.BOARD_H || 3460);   // the measured height (measure.sh S11-Privacy 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#767680';
const push = (ios, title, inner, bar = '') => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, title)}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 110 : 92}px; bottom: 0; overflow: hidden; display: flex; flex-direction: column">${inner}</div>${bar}`);
const row = (ios, icon, t, val = '', color = INK, chev = true) => `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 16px; min-height: 56px; border-bottom: 1px solid ${SOFT}">${icon ? `<i-con name="${icon}" size="24" color="${color}"></i-con>` : ''}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column"><span style="${T(ios).body}; color: ${color}">${t}</span>${val ? `<span style="${T(ios).sec}; color: ${MUTED}">${val}</span>` : ''}</span>${chev ? `<i-con name="chevron-right" size="22" color="${MUTED}"></i-con>` : ''}</div>`;
const head = (ios, t) => `<span style="flex-shrink: 0; padding: 18px 0 4px; ${T(ios).secStrong}; color: ${MUTED}">${t}</span>`;
const KEEPS = [['account-outline', 'Your profile', 'While your account exists'], ['car-outline', 'Trips and bookings', 'Deleted after 12 months'], ['message-text-outline', 'Chats', 'Read-only 7 days after the trip, deleted after 30 days'], ['crosshairs-gps', 'Live position', 'Never stored']];
const keepRow = (ios, [icon, t, v]) => `<div style="flex-shrink: 0; display: flex; align-items: center; gap: 16px; min-height: 56px; border-bottom: 1px solid ${SOFT}"><i-con name="${icon}" size="24" color="${INK}"></i-con><span style="display: flex; flex-direction: column"><span style="${T(ios).body}; color: ${INK}">${t}</span><span style="${T(ios).sec}; color: ${MUTED}">${v}</span></span></div>`;
const rowsTail = (ios) => `${head(ios, 'Your choices')}${row(ios, 'check-decagram-outline', 'Consents')}${row(ios, 'download-outline', 'Download my data')}${row(ios, 'file-document-outline', 'Privacy notice')}${row(ios, 'email-outline', 'Contact the data-protection contact')}<div style="height: 8px"></div>${row(ios, 'delete-outline', 'Delete my account', '', RED)}`;
const centre = (ios, k) => k === 'K1'
  ? push(ios, 'Privacy centre', `${head(ios, 'What CoUSJ keeps about you')}${KEEPS.map((r) => keepRow(ios, r)).join('')}${rowsTail(ios)}`)
  : push(ios, 'Privacy centre', `<div style="height: 8px"></div>${row(ios, 'database-eye-outline', 'What CoUSJ keeps about you')}${rowsTail(ios)}`);

const btn = (ios, t, bg, fg = '#FFFFFF', dis = false) => `<span role="button" style="height: 52px; flex-shrink: 0; border-radius: 999px; background: ${dis ? FILL : bg}; color: ${dis ? MUTED : fg}; display: flex; align-items: center; justify-content: center; ${T(ios).button}">${t}</span>`;
const bar = (ios, inner) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 12px 16px ${ios ? 34 : 24}px; background: #FFFFFF; border-top: 1px solid ${SOFT}">${inner}</div>`;
const blocker = (ios, t, a) => `<div style="flex-shrink: 0; display: flex; align-items: center; gap: 12px; min-height: 56px; border-bottom: 1px solid ${SOFT}"><i-con name="alert-circle-outline" size="22" color="${RED}"></i-con><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${t}</span><span role="button" style="${T(ios).secStrong}; color: ${NAVY}">${a}</span></div>`;
const what = (ios) => `<p style="margin: 0; ${T(ios).body}; color: ${INK}">Deleted: your profile, photo, cars, home, consents and messages.</p><p style="margin: 8px 0 0; ${T(ios).sec}; color: ${MUTED}">Reports under review are kept without your name, as the law requires.</p>`;
const typed = (ios) => `<div style="display: flex; flex-direction: column; gap: 6px; padding: 16px 0 0"><span style="${T(ios).body}; color: ${INK}">Type your USJ e-mail to confirm</span><span style="display: flex; align-items: center; min-height: 56px; box-sizing: border-box; padding: 0 16px; border: 1px solid ${OUT}; border-radius: ${ios ? 12 : 4}px; ${T(ios).body}; color: ${MUTED}">maya.khoury@net.demo.usj.test</span></div>`;
const box = (ios) => `<div style="display: flex; align-items: center; gap: 12px; padding: 16px 0"><span style="width: 20px; height: 20px; border-radius: 4px; border: 2px solid ${OUT}; flex-shrink: 0"></span><span style="${T(ios).body}; color: ${INK}">I understand this can’t be undone</span></div>`;
const delOne = (ios) => push(ios, 'Delete my account', `${head(ios, 'Settle these first')}${blocker(ios, 'Your seat on Monday 07:30', 'Cancel')}${head(ios, 'What happens')}${what(ios)}${typed(ios)}`, bar(ios, btn(ios, 'Delete my account', RED, '#FFFFFF', true)));
const delStep1 = (ios) => push(ios, 'Delete my account', `<span style="padding: 8px 0; ${T(ios).sec}; color: ${MUTED}">Step 1 of 3</span>${head(ios, 'Settle these first')}${blocker(ios, 'Your seat on Monday 07:30', 'Cancel')}`, bar(ios, btn(ios, 'Continue', NAVY, '#FFFFFF', true)));
const delStep2 = (ios) => push(ios, 'Delete my account', `<span style="padding: 8px 0; ${T(ios).sec}; color: ${MUTED}">Step 2 of 3</span>${head(ios, 'What happens')}${what(ios)}`, bar(ios, btn(ios, 'Continue', NAVY)));
const delStep3 = (ios) => push(ios, 'Delete my account', `<span style="padding: 8px 0; ${T(ios).sec}; color: ${MUTED}">Step 3 of 3</span>${box(ios)}`, bar(ios, btn(ios, 'Delete my account', RED)));

const consents = (ios) => push(ios, 'Consents', `<div style="height: 8px"></div>${row(ios, 'handshake-outline', 'Community charter', 'Accepted v1.0 · 12 Oct 2026')}${row(ios, 'file-document-outline', 'Privacy notice', 'Read v1.2 · 12 Oct 2026')}${row(ios, 'map-marker-outline', 'Location for pins', 'Allowed while using · Open settings')}${row(ios, 'broadcast', 'Live location sharing', 'Needed to offer rides · given 12 Oct')}${row(ios, 'bell-outline', 'Notifications', 'On · Open settings')}`);

const K_OPTS = [
  { key: 'K1', name: 'The list at the top (05)',
    says: `05: "What CoUSJ keeps about you" opens the page, each kind of data with how long it is kept, then the rows. Open and honest at a glance; the rows start lower.` },
  { key: 'K2', name: 'Chosen · one row that opens it', chosen: true,
    says: `Your choice (S0-126), "plain and clean": no grey line under the row. The page is rows only: "What CoUSJ keeps about you" first (it opens the list), then Consents, Download my data, the Privacy notice, the contact, and Delete my account in red, apart. Shorter, like the rest of Profile.` },
];
const D_OPTS = [
  { key: 'D1', name: '05’s three steps',
    says: `Three pages: what to settle first (Continue stays grey until it is done), what happens, then the checkbox and the red button. Very deliberate; three taps more.`, phones: (ios) => [delStep1, delStep2, delStep3].map((f) => f(ios)) },
  { key: 'D2', name: 'Chosen · one page, the e-mail typed to confirm', chosen: true,
    says: `Your choice (S0-126), with your change: "make them enter their email before pressing continue for extra security". One page: what to settle first (each with its action), what happens, then the USJ e-mail typed in full instead of a checkbox; the red button stays grey until everything is settled and the e-mail matches. Then the USJ sign-in again (step-up) and it is gone. Same safety, one page.`, phones: (ios) => [delOne(ios)] },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 560) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const kRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', centre(false, o.key))}${col('iPhone', centre(true, o.key))}${says(o.says)}</div>`);
const dRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${o.phones(false).map((p, i) => col(o.phones(false).length > 1 ? 'Android · step ' + (i + 1) : 'Android', p)).join('')}${o.phones(false).length === 1 ? col('iPhone', o.phones(true)[0]) : ''}${says(o.says, 420)}</div>`);
const consentRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: Consents (M59)' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', consents(false))}${says(`05 M59: each consent with its version and date; Location and Notifications show the phone's state and open its settings; Live location is needed to offer rides (S0-58). Download my data (M60) is one request, then a push when the file is ready.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ privacy centre</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 11 of 13 · Profile, settings, privacy, safety · C: the Privacy centre</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Your data</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M58–M61; APP-CONCEPT §2): the Privacy centre opens from Profile; consents with their versions; one data export a day, announced by a push; an account is deleted only once its rides are settled, after signing in again. Chosen (S0-126): K2, one plain row; D2, one page with the e-mail typed to confirm; chats read-only 7 days after the trip.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-126</span></span>
</header>
${h2('1 · The Privacy centre (K)', 'Maya taps Privacy centre')}
${K_OPTS.filter((o) => o.chosen).map(kRow).join('\n')}
${h2('2 · Delete my account (D)', 'Maya still has a seat on Monday')}
${D_OPTS.filter((o) => o.chosen).map(dRow).join('\n')}
${h2('3 · Consents', 'For checking')}
${consentRow}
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
export { centre as privacyCentre };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
