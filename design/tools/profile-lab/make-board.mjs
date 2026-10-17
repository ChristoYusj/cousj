// Section 11, sub-section A: the Profile tab (M15) and Edit profile (M44) (Step 0, Fri 16 Oct 2026; section 10 locked by S0-123; the student
// chose the order A Profile, B Settings, legal and Help, C the Privacy centre, D Safety).
//   node make-board.mjs -> design/canvas-src/S11-Profile.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M15, M44; S0-19 no role; S0-20 the faculty optional; S0-35/S0-38 the check only once earned; S0-62 the large title;
// S0-81 no Driving row): the avatar, the full name, the check, the faculty if added, the rows, Sign out. Open:
//   P the header: centred with an Edit profile button, or a row at the top that opens Edit profile.
//   G the rows: one list (05), or grouped under three short headings.
// CHOSEN (same day, S0-124): P1 and G2, with the student's Edit profile change: "its not custom text, the user can select from a dropdown his
// faculty or campus and btw he cant edit name it will be attached ot his university id and make that visible also maybe somewhere, ofc he
// can add pfp" (editPage below); S0-124b: faculty and campus required, plus Home and Car presets. The options generator is kept in the S0-124 backup (P2, G1 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, RED, SOFT, T, aStatus, iStatus, aMediumBar, iLargeBar, aNav, iTabBar, androidPhone, iPhone } from '../list-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { frame } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S11-Profile.src.html');
const H = Number(process.env.BOARD_H || 2432);   // the measured height (measure.sh S11-Profile 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#767680';
const check = (n = 18) => `<span style="display: inline-flex; vertical-align: -3px; margin-left: 4px"><i-con name="check-decagram" size="${n}" color="${TEAL}"></i-con></span>`;
const avatar = (ios, px) => `<span aria-hidden="true" style="width: ${px}px; height: ${px}px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${T(ios).f}; font-size: ${Math.round(px * 0.36)}px; font-weight: 500; display: flex; align-items: center; justify-content: center">MK</span>`;
const GROUPS = [
  ['Your rides', [['car-outline', 'My cars'], ['star-outline', 'Ratings & reliability'], ['wallet-outline', 'Wallet']]],
  ['Privacy and safety', [['shield-lock-outline', 'Privacy centre'], ['account-cancel-outline', 'Blocked members'], ['flag-outline', 'My reports']]],
  ['App', [['cog-outline', 'Settings'], ['help-circle-outline', 'Help & contact'], ['handshake-outline', 'Community charter']]],
];
const rowEl = (ios, [icon, t]) => `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 16px; min-height: 52px; border-bottom: 1px solid ${SOFT}"><i-con name="${icon}" size="24" color="${INK}"></i-con><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${t}</span><i-con name="chevron-right" size="22" color="${MUTED}"></i-con></div>`;
const signOut = (ios) => `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 16px; min-height: 52px"><i-con name="logout" size="24" color="${RED}"></i-con><span style="${T(ios).body}; color: ${RED}">Sign out</span></div>`;
const head = (ios, t) => `<span style="flex-shrink: 0; padding: 18px 0 4px; ${T(ios).secStrong}; color: ${MUTED}">${t}</span>`;
const rows = (ios, g) => g === 'G1'
  ? `<div style="height: 8px"></div>${GROUPS.flatMap((x) => x[1]).map((r) => rowEl(ios, r)).join('')}${signOut(ios)}`
  : `${GROUPS.map(([h, rs]) => `${head(ios, h)}${rs.map((r) => rowEl(ios, r)).join('')}`).join('')}<div style="height: 12px"></div>${signOut(ios)}`;
const header = (ios, p) => p === 'P1'
  ? `<div style="flex-shrink: 0; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 8px 0 16px; border-bottom: 1px solid ${SOFT}">${avatar(ios, 80)}<span style="margin-top: 4px; ${T(ios).name}; color: ${INK}">Maya Khoury${check()}</span><span style="${T(ios).sec}; color: ${MUTED}">ESIB · Faculty of Engineering</span><span role="button" style="margin-top: 8px; height: 40px; box-sizing: border-box; padding: 0 20px; border-radius: 999px; border: 1px solid ${OUT}; display: flex; align-items: center; ${T(ios).secStrong}; color: ${NAVY}">Edit profile</span></div>`
  : `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 14px; padding: 12px 16px; border-radius: 20px; background: ${FILL}">${avatar(ios, 56)}<span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="${T(ios).name}; color: ${INK}">Maya Khoury${check()}</span><span style="${T(ios).sec}; color: ${MUTED}">ESIB · Edit profile</span></span><i-con name="chevron-right" size="22" color="${MUTED}"></i-con></div>`;
const page = (ios, p, g) => { const inner = `<div style="padding: 8px 16px 0; display: flex; flex-direction: column">${header(ios, p)}${rows(ios, g)}</div>`;
  return ios ? iPhone(`<div style="background: #FFFFFF">${iStatus}${iLargeBar('Profile')}</div><div style="background: #FFFFFF; position: absolute; left: 0; right: 0; top: 158px; bottom: 0; overflow: hidden">${inner}</div>${iTabBar('Profile')}`)
    : androidPhone(`<div style="background: #FFFFFF">${aStatus}${aMediumBar('Profile')}</div><div style="background: #FFFFFF; position: absolute; left: 0; right: 0; top: 136px; bottom: 104px; overflow: hidden">${inner}</div>${aNav('Profile')}`); };
// M44 after S0-124: the photo (Change photo), the name and the USJ e-mail locked to the USJ account, the faculty and the campus from dropdowns
const dd = (ios, lab, val) => `<span role="button" style="position: relative; display: flex; align-items: center; gap: 12px; min-height: 56px; box-sizing: border-box; padding: 0 12px 0 16px; border: 1px solid ${OUT}; border-radius: ${ios ? 12 : 4}px"><span style="position: absolute; left: 12px; top: -9px; padding: 0 4px; background: #FFFFFF; ${T(ios).cap}; color: ${MUTED}">${lab}</span><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${val}</span><i-con name="menu-down" size="24" color="${INK}"></i-con></span>`;
const locked = (ios, lab, val) => `<div style="display: flex; align-items: center; gap: 14px; min-height: 56px; border-bottom: 1px solid ${SOFT}"><span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="${T(ios).cap}; color: ${MUTED}">${lab}</span><span style="${T(ios).body}; color: ${INK}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${val}</span></span><i-con name="lock-outline" size="20" color="${MUTED}"></i-con></div>`;
const photo = (ios) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 8px"><span style="position: relative">${avatar(ios, 80)}<span aria-hidden="true" style="position: absolute; right: -2px; bottom: -2px; width: 32px; height: 32px; border-radius: 999px; background: ${NAVY}; border: 2px solid #FFFFFF; display: flex; align-items: center; justify-content: center"><i-con name="camera-outline" size="18" color="#FFFFFF"></i-con></span></span><span role="button" style="${T(ios).secStrong}; color: ${NAVY}">Change photo</span></div>`;
const saveBar = (ios) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; height: ${ios ? 100 : 88}px; box-sizing: border-box; padding: 12px 16px 0; background: #FFFFFF; border-top: 1px solid ${SOFT}"><span role="button" style="height: 52px; border-radius: 999px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; ${T(ios).button}">Save</span></div>`;
const preset = (ios, icon, lab, val) => `<div role="button" style="display: flex; align-items: center; gap: 14px; min-height: 56px; border-bottom: 1px solid ${SOFT}"><i-con name="${icon}" size="24" color="${INK}"></i-con><span style="flex-grow: 1; min-width: 0; display: flex; flex-direction: column"><span style="${T(ios).cap}; color: ${MUTED}">${lab}</span><span style="${T(ios).body}; color: ${INK}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${val}</span></span><i-con name="chevron-right" size="22" color="${MUTED}"></i-con></div>`;
const editPage = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Edit profile')}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 110 : 92}px; display: flex; flex-direction: column; gap: 12px">${photo(ios)}<div style="display: flex; flex-direction: column"><span style="padding: 4px 0; ${T(ios).secStrong}; color: ${MUTED}">From your USJ account</span>${locked(ios, 'Full name', 'Maya Khoury')}${locked(ios, 'USJ e-mail', 'maya.khoury@net.demo.usj.test')}</div>${dd(ios, 'Faculty', 'ESIB · Faculty of Engineering')}${dd(ios, 'Campus', 'CST Mar Roukoz')}<div style="display: flex; flex-direction: column"><span style="padding: 4px 0; ${T(ios).secStrong}; color: ${MUTED}">Your rides · only you see these</span>${preset(ios, 'home-outline', 'Home', 'Jal el Dib, near Sagesse school')}${preset(ios, 'car-outline', 'Car', 'White Kia Picanto · 4 seats')}</div></div>${saveBar(ios)}`);

const P_OPTS = [
  { key: 'P1', name: 'Chosen · centred, with an Edit profile button', chosen: true,
    says: `Your choice (S0-124), with the rows grouped (G2). The photo large in the middle, the name with the check, the faculty, and an outlined "Edit profile" button under them, as on Instagram. The person comes first; the rows start lower, so fewer fit on the screen.` },
  { key: 'P2', name: 'A row at the top that opens Edit profile',
    says: `A grey card at the top: the photo, the name with the check, and "ESIB · Edit profile" under it; tapping it opens Edit profile, as in Uber's or the iPhone's Settings. Compact, one less button, and the rows start higher.` },
];
const G_OPTS = [
  { key: 'G1', name: 'One list (05)',
    says: `05's rows in one list with an icon and a chevron each, then Sign out in red. Nine rows in a row: easy to build, harder to scan.` },
  { key: 'G2', name: 'Chosen · grouped under three headings', chosen: true,
    says: `The same rows in three groups: Your rides (My cars, Ratings & reliability, Wallet), Privacy and safety (Privacy centre, Blocked members, My reports), App (Settings, Help & contact, Community charter); Sign out alone at the end, in red. Easier to find things; My cars, Ratings and Wallet appear only with their extras (section 12).` },
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const lab = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${lab(l)}${inner}</div>`;
const optRow = (o, p, g) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', page(false, p, g))}${col('iPhone', page(true, p, g))}${says(o.says)}</div>`);
const editRow = cardBox(`${keyHead({ key: '✓', name: 'Chosen · Edit profile (S0-124)', chosen: true })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', editPage(false))}${col('iPhone', editPage(true))}${says(`Your change (S0-124): "its not custom text, the user can select from a dropdown his faculty or campus and btw he cant edit name it will be attached ot his university id and make that visible also maybe somewhere, ofc he can add pfp". The photo with Change photo; the full name and the USJ e-mail locked, under "From your USJ account" (only you see the e-mail); the faculty and the campus picked from lists. Your change the same day (S0-124b): "these are not optional, we can add a seciton where they can edit like their home or car details too?": both required (filled from the USJ account when it provides them, else asked in first run), and a "Your rides" section with your Home point and your Car, presets only you see. Save.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ profile tab</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 11 of 13 · Profile, settings, privacy, safety · A: the Profile tab</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Your profile</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M15, M44; S0-19, S0-20, S0-35, S0-38, S0-62, S0-81): the large title; the photo or initials, the full name, the check only once earned, the faculty only if added; no role, no Driving row; rows for everything else, then Sign out. Only you see this page. Chosen (S0-124): P1, the centred header; G2, the rows grouped; Edit profile with dropdowns and the name locked to the USJ account.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-124</span></span>
</header>
${h2('1 · The Profile tab (P, G)', 'Maya\'s Profile tab')}
${P_OPTS.filter((o) => o.chosen).map((o) => optRow(o, o.key, 'G2')).join('\n')}
${h2('2 · Edit profile', 'Maya taps Edit profile')}
${editRow}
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
export { page as profilePage };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
