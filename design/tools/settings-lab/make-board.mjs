// Section 11, sub-section B: Settings (M64), the legal documents (M66) and Help & contact (M67) (Step 0, Fri 16 Oct 2026; A by S0-124).
//   node make-board.mjs -> design/canvas-src/S11-Settings.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M64, M66, M67; S0-21 the map credits in About; S0-27 the USJ logo in About; S0-114 Navigate remembers the app,
// "You can change it in Settings"; S0-124 the Profile tab already holds Help & contact, the charter and Sign out). Open:
//   S what Settings lists: 05's rows (with Help, Legal and Sign out again), or only the settings, without what Profile already has.
//   H the Help page: the questions first and Contact support at the bottom, or the two contact actions first.
// CHOSEN (same day, S0-125): S2 and H1 (both recommended). The options generator is kept in the S0-125 backup (S1, H2 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, RED, SOFT, T, aStatus, iStatus } from '../list-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { frame } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S11-Settings.src.html');
const H = Number(process.env.BOARD_H || 3460);   // the measured height (measure.sh S11-Settings 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#767680';
const push = (ios, title, inner, bar = '') => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, title)}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 110 : 92}px; bottom: 0; overflow: hidden; display: flex; flex-direction: column">${inner}</div>${bar}`);
const row = (ios, icon, t, val = '', color = INK, chev = true) => `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 16px; min-height: 56px; border-bottom: 1px solid ${SOFT}">${icon ? `<i-con name="${icon}" size="24" color="${color}"></i-con>` : ''}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column"><span style="${T(ios).body}; color: ${color}">${t}</span>${val ? `<span style="${T(ios).sec}; color: ${MUTED}">${val}</span>` : ''}</span>${chev ? `<i-con name="chevron-right" size="22" color="${MUTED}"></i-con>` : ''}</div>`;
const head = (ios, t) => `<span style="flex-shrink: 0; padding: 18px 0 4px; ${T(ios).secStrong}; color: ${MUTED}">${t}</span>`;

const settings = (ios, s) => s === 'S1'
  ? push(ios, 'Settings', `${row(ios, 'bell-outline', 'Notifications', 'On')}${row(ios, 'map-marker-outline', 'Location', 'While using the app')}${row(ios, 'translate', 'Language', 'English · More languages later', INK, false)}${row(ios, 'navigation-variant-outline', 'Navigation app', 'Google Maps')}${row(ios, 'phone-alert-outline', 'Emergency numbers')}${row(ios, 'information-outline', 'About')}${row(ios, 'help-circle-outline', 'Help & contact')}${row(ios, 'file-document-outline', 'Legal')}${row(ios, 'logout', 'Sign out', '', RED, false)}`)
  : push(ios, 'Settings', `${head(ios, 'On this phone')}${row(ios, 'bell-outline', 'Notifications', 'On')}${row(ios, 'map-marker-outline', 'Location', 'While using the app')}${row(ios, 'navigation-variant-outline', 'Navigation app', 'Google Maps')}${row(ios, 'translate', 'Language', 'English · More languages later', INK, false)}${head(ios, 'About CoUSJ')}${row(ios, 'phone-alert-outline', 'Emergency numbers')}${row(ios, 'file-document-outline', 'Privacy notice')}${row(ios, 'information-outline', 'About', 'Version 1.0.0 · licences · map credits')}`);

const FAQ = ['How does a ride work?', 'Who can see where I live?', 'Can I cancel a ride?', 'What if my driver doesn’t come?', 'Why was my request declined?', 'How do I stop offering rides?'];
const faq = (ios) => FAQ.map((q) => `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 12px; min-height: 56px; border-bottom: 1px solid ${SOFT}"><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${q}</span><i-con name="chevron-down" size="22" color="${MUTED}"></i-con></div>`).join('');
const btn = (ios, t, filled) => `<span role="button" style="height: 52px; flex-shrink: 0; box-sizing: border-box; border-radius: 999px; ${filled ? `background: ${NAVY}; color: #FFFFFF` : `border: 1px solid ${OUT}; color: ${NAVY}`}; display: flex; align-items: center; justify-content: center; ${T(ios).button}">${t}</span>`;
const help = (ios, h) => h === 'H1'
  ? push(ios, 'Help & contact', `${head(ios, 'Questions')}${faq(ios)}`, `<div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 12px 16px ${ios ? 34 : 24}px; background: #FFFFFF; border-top: 1px solid ${SOFT}; display: flex; flex-direction: column; gap: 8px">${btn(ios, 'Contact support', true)}<span role="button" style="align-self: center; padding: 6px; ${T(ios).secStrong}; color: ${NAVY}">Report a problem with the app</span></div>`)
  : push(ios, 'Help & contact', `<div style="display: flex; flex-direction: column; gap: 10px; padding-top: 8px">${btn(ios, 'Contact support', true)}${btn(ios, 'Report a problem with the app', false)}</div>${head(ios, 'Questions')}${faq(ios)}`);
const legal = (ios) => push(ios, 'Privacy notice', `<span style="${T(ios).sec}; color: ${MUTED}">Version 1.2 · published 1 Oct 2026</span><h3 style="margin: 16px 0 8px; ${T(ios).name}; color: ${INK}">What CoUSJ keeps</h3><p style="margin: 0; ${T(ios).body}; color: ${INK}">Your name and faculty from your USJ account, the trips you offer or book, and the points you choose for pickups.</p><h3 style="margin: 16px 0 8px; ${T(ios).name}; color: ${INK}">Who sees what</h3><p style="margin: 0; ${T(ios).body}; color: ${INK}">People searching see an approximate area. Only the people you ride with see your exact point and your full name.</p><h3 style="margin: 16px 0 8px; ${T(ios).name}; color: ${INK}">How long we keep it</h3><p style="margin: 0; ${T(ios).body}; color: ${INK}">Trip details are deleted after a set time. You can download or delete your data in the Privacy centre.</p>`);

const S_OPTS = [
  { key: 'S1', name: '05’s rows',
    says: `05's list: Notifications, Location, Language, the Navigation app (S0-114), Emergency numbers, About, then Help & contact, Legal and Sign out, which the Profile tab already has. Everything in one place, twice.` },
  { key: 'S2', name: 'Chosen · only the settings', chosen: true,
    says: `Your choice (S0-125). No repeats of the Profile tab: "On this phone" (Notifications and Location with the phone's state, opening the phone's settings; the Navigation app; Language), then "About CoUSJ" (Emergency numbers, the Privacy notice, About with the version, licences and map credits). Help, the charter and Sign out stay on Profile. Shorter, nothing in two places.` },
];
const H_OPTS = [
  { key: 'H1', name: 'Chosen · questions first', chosen: true,
    says: `Your choice (S0-125). The common questions first, each opening in place; "Contact support" fixed at the bottom with "Report a problem with the app" under it. Most people find the answer without writing; support stays one tap away.` },
  { key: 'H2', name: 'Contact first',
    says: `The two actions first, then the questions. Faster to write to support; more messages that a question already answers.` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const optRow = (o, fn) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', fn(false, o.key))}${col('iPhone', fn(true, o.key))}${says(o.says)}</div>`);
const legalRow = cardBox(`${keyHead({ key: '✓', name: 'Already decided: a legal document (M66)' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', legal(false))}${says(`05 M66: the charter, the privacy notice and the licences as plain text in the app (no web page), with the version and the date; links open in the browser. The text here is a placeholder; the real notice comes from 08.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ settings and help</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 11 of 13 · Profile, settings, privacy, safety · B: Settings, legal and Help</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Settings and help</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M64, M66, M67; S0-21, S0-27, S0-114, S0-124): Settings opens from Profile; Notifications and Location show the phone's state and open its settings; Language is English for now; Navigate's app can be changed here; About holds the version, the licences and the map credits; legal texts show in the app. Chosen (S0-125): S2, only the settings; H1, questions first.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-125</span></span>
</header>
${h2('1 · Settings (S)', 'Maya taps Settings on Profile')}
${S_OPTS.filter((o) => o.chosen).map((o) => optRow(o, settings)).join('\n')}
${h2('2 · Help & contact (H)', 'Maya taps Help & contact')}
${H_OPTS.filter((o) => o.chosen).map((o) => optRow(o, help)).join('\n')}
${h2('3 · A legal document', 'For checking')}
${legalRow}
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
export { settings as settingsPage, help as helpPage };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
