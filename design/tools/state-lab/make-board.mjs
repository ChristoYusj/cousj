// Section 3, sub-section F: loading, errors and offline (Step 0, Sat 10 Oct 2026; A by S0-62, B by S0-66, C by S0-67, D by S0-68,
// E by S0-69; F is the last of the six).
//   node make-board.mjs -> design/canvas-src/S3-States.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided (07 §5.11, 05 §4.1): skeletons shaped like the screen after 300 ms, spinners only inside buttons, the map shows
// cached tiles; blocking errors are full screens; a transient failure keeps the screen and offers Try again. Open:
//   O how "you're offline" shows (07 §5.9's OfflineBanner is a dark top banner, but the map screens have no top bar since S0-62,
//     and 05 S-OFF and 07 give it two different texts);
//   E how a list that failed to load looks (05 S-ERR: an inline error card; 07's EmptyState is centred, S0-59).
// The Trips tab comes from tools/list-lab (S0-69) through its hooks; Trip detail (M26) from the phone kit (S0-66).
// CHOSEN (same day, S0-70): the student chose O2 "A strip, like TEST MODE" and E1 "Centred, like an empty list" (both
// recommended); the board is redrawn as chosen and the options generator is kept outside the repo in the S0-70 backup as
// state-lab-options-v1.mjs.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, RED, OUTLINE, SOFT, ROBOTO, SFT, TILE_SHADOW, T, dayLabel, sectionLabel, trips } from '../list-lab/make-board.mjs';
import { phone, peekTop } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S3-States.src.html');
const H = Number(process.env.BOARD_H || 3552);   // the measured height (measure.sh S3-States 1840)
const W = 1840;
const INV = '#303036', ON_INV = '#F3F0F7', LINK = NAVY, SK = '#E6E7EE';   // LINK: navy since tokens v1.10 (S0-76), was teal ink
const OFF_TEXT = "You're offline. Showing what was last loaded (updated 07:12).";   // 05 S-OFF
const BOOKED = { label: 'Message the driver', icon: 'message-text-outline' };

// the S0-67 strip, two more kinds: neutral (offline) and error
const strip = (ios, kind, text, act = '') => {
  const c = { off: ['#E3E1EC', OUTLINE, INK, 'cloud-off-outline'], err: ['#FFDAD6', RED, '#410002', 'alert-circle-outline'] }[kind];
  return `<span ${act ? 'role="button" ' : 'role="status" '}style="display: flex; align-items: ${act ? 'center' : 'flex-start'}; gap: 8px; ${act ? 'min-height: 48px; padding: 0 8px 0 12px' : 'padding: 8px 12px'}; box-sizing: border-box; border-radius: 8px; background: ${c[0]}; border-bottom: 2px solid ${c[1]}; color: ${c[2]}; font-family: ${ios ? SFT : ROBOTO}; ${kind === 'err' ? `font-size: ${ios ? 15 : 14}px; line-height: 20px` : 'font-size: 12px; line-height: 16px'}; font-weight: 600"><span style="display: flex"><i-con name="${c[3]}" size="${kind === 'err' ? 20 : 16}" color="${c[2]}"></i-con></span><span style="flex-grow: 1">${text}</span>${act ? `<span style="display: flex; align-items: center; gap: 2px; white-space: nowrap">${act}<i-con name="chevron-right" size="${kind === 'err' ? 20 : 16}" color="${c[2]}"></i-con></span>` : ''}</span>`;
};
// O1: 07's OfflineBanner, the dark bar
const darkBar = (ios) => `<div role="status" style="display: flex; align-items: center; gap: 12px; min-height: 56px; box-sizing: border-box; padding: 8px 16px; background: ${INV}; color: ${ON_INV}; ${T(ios).sec}"><i-con name="cloud-off-outline" size="20" color="${ON_INV}"></i-con><span>${OFF_TEXT}</span></div>`;
// O3: a dark pill at the top, the same on every screen
const pill = (ios) => `<span role="status" style="position: absolute; left: 50%; top: ${ios ? 62 : 36}px; transform: translateX(-50%); height: 40px; box-sizing: border-box; padding: 0 14px 0 12px; border-radius: 999px; background: ${INV}; color: ${ON_INV}; display: flex; align-items: center; gap: 8px; white-space: nowrap; ${T(ios).secStrong}; box-shadow: 0px 4px 14px 0px rgba(0,0,0,0.20)"><i-con name="cloud-off-outline" size="18" color="${ON_INV}"></i-con>Offline · updated 07:12</span>`;
// a second back button under O1's bar on the map screen (the bar covers the kit's own)
const backBelow = (ios, top) => ios
  ? `<span role="button" aria-label="Back" style="position: absolute; left: 16px; top: ${top}px; width: 48px; height: 48px; border-radius: 999px; background: rgba(255,255,255,0.78); box-shadow: 0px 0px 0px 0.5px rgba(0,0,0,0.08), 0px 4px 16px 0px rgba(17,26,85,0.10); display: flex; align-items: center; justify-content: center"><i-con name="chevron-left" size="28" color="${INK}"></i-con></span>`
  : `<span role="button" aria-label="Back" style="position: absolute; left: 16px; top: ${top}px; width: 48px; height: 48px; border-radius: 999px; background: #FFFFFF; box-shadow: 0px 4px 14px 0px rgba(17,26,85,0.12); display: flex; align-items: center; justify-content: center"><i-con name="arrow-left" size="24" color="${NAVY}"></i-con></span>`;

// Trip detail (M26), a booked passenger; the offline sign by option
const HEAD = 60;
const m26 = (ios, o) => {
  if (o === 'O1') { const st = ios ? 54 : 24; return phone(ios, { s: 'S1', p: 'P2', level: 'peek', top: peekTop(ios, 'P2', 'S1'), mapOverlay: `<div style="position: absolute; left: 0; right: 0; top: ${st}px">${darkBar(ios)}</div>${backBelow(ios, st + 56 + 8)}`, ...BOOKED }); }
  if (o === 'O2') return phone(ios, { s: 'S1', p: 'P2', level: 'peek', top: peekTop(ios, 'P2', 'S1') - HEAD, head: `<span style="height: ${HEAD}px; box-sizing: border-box; padding: 0 16px 12px; display: flex; flex-direction: column; justify-content: flex-end">${strip(ios, 'off', OFF_TEXT)}</span>`, ...BOOKED });
  return phone(ios, { s: 'S1', p: 'P2', level: 'peek', top: peekTop(ios, 'P2', 'S1'), mapOverlay: pill(ios), ...BOOKED });
};
const tripsOff = (ios, o) => {
  if (o === 'O1') return trips(ios, { underBar: darkBar(ios) });
  if (o === 'O2') return trips(ios, { underBar: `<div style="padding: 8px 16px 0">${strip(ios, 'off', OFF_TEXT)}</div>` });
  return trips(ios, { overlay: pill(ios) });
};

// ---------- E: a list that failed ----------
const btn = (ios, t, icon) => `<span role="button" style="height: 48px; box-sizing: border-box; padding: 0 24px 0 ${icon ? 16 : 24}px; border-radius: 999px; border: 1px solid ${OUTLINE}; background: #FFFFFF; display: flex; align-items: center; justify-content: center; gap: 8px; color: ${NAVY}; ${ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500`}">${icon ? `<i-con name="${icon}" size="18" color="${NAVY}"></i-con>` : ''}${t}</span>`;
const link = (ios, t) => `<span role="button" style="height: 48px; padding: 0 12px; display: flex; align-items: center; justify-content: center; color: ${LINK}; ${ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500`}">${t}</span>`;
const LINE_ERR = "Something went wrong. Your trips didn't load.";
const centred = (ios) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 88px 16px 0; text-align: center"><span aria-hidden="true" style="width: 48px; height: 48px; box-sizing: border-box; border-radius: 14px; background: #FFFFFF; ${TILE_SHADOW}; display: flex; align-items: center; justify-content: center"><i-con name="alert-circle-outline" size="24" color="${NAVY}"></i-con></span><p style="margin: 0; ${T(ios).body}; color: ${INK}">${LINE_ERR}</p>${btn(ios, 'Try again', 'refresh')}</div>`;
const helpAtBottom = (ios) => `<span style="position: absolute; left: 0; right: 0; bottom: ${ios ? 25 + 62 + 12 : 104 + 12}px; display: flex; justify-content: center">${link(ios, 'Get help')}</span>`;
const errCard = (ios) => `<div role="alert" style="flex-shrink: 0; border-radius: 16px; background: #FFFFFF; box-sizing: border-box; padding: 16px 16px 8px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08)"><span style="display: flex; gap: 12px; align-items: flex-start"><i-con name="alert-circle-outline" size="24" color="${RED}"></i-con><span style="${T(ios).body}; color: ${INK}">${LINE_ERR}</span></span><span style="display: flex; align-items: center; gap: 8px; padding-left: 36px">${btn(ios, 'Try again')}${link(ios, 'Help')}</span></div>`;
const E_OPTS = [
  { key: 'E1', name: 'Chosen · centred, like an empty list', chosen: true,
    draw: [['Android · nothing loaded yet', () => trips(false, { list: centred(false), overlay: helpAtBottom(false) })], ['iPhone · trips loaded earlier', () => trips(true, { before: strip(true, 'err', "Couldn't refresh.", 'Try again') })]],
    says: `With nothing to show, the failure takes the empty state's place and form (S0-59): the icon tile, one line, "Try again"; "Get help" sits at the bottom, in the same place on every error (05 S-ERR, WCAG 3.2.6). With trips loaded earlier, they stay, and an error strip in the S0-67 style sits above them: "Couldn't refresh." with "Try again" at its end (the whole strip is the button; your review: no details, and its text in the secondary size, 14/20 on Android and 15/20 on the iPhone, with a 20 icon, larger than the other strips' 12/16, since it is one short line in a 48 dp strip); after three failures 07 adds "Get help" and a short reference. Not chosen: E2, 05's inline error card.` },
];

// ---------- O: offline ----------
const O_OPTS = [
  { key: 'O2', name: 'Chosen · a strip, like TEST MODE', chosen: true, draw: [['Android · Trips', () => tripsOff(false, 'O2')], ['iPhone · Trip detail', () => m26(true, 'O2')]],
    says: `The S0-67 strip in a neutral grey (#E3E1EC, a 2 dp #767680 line, the cloud-off icon, the text 13.26:1): at the top of a screen's content, under the title, and on a map screen in the sheet, where a trip's state goes (S0-67), so the map stays clear. One family with TEST MODE, the late-cancel notice and the trip's state. The text is 05's: "You're offline. Showing what was last loaded (updated 07:12)." No Retry: the app reconnects by itself. Not chosen: O1, 07's dark bar; O3, a pill at the top.` },
];

// ---------- already decided: loading ----------
const bar = (w, h = 12) => `<span style="display: block; width: ${w}px; height: ${h}px; border-radius: 6px; background: ${SK}"></span>`;
const skRow = (last) => `<span style="display: flex; align-items: center; gap: 16px; min-height: 72px; box-sizing: border-box; padding: 12px 16px; ${last ? '' : `border-bottom: 1px solid ${SOFT};`}"><span style="width: 44px; height: 44px; flex-shrink: 0; border-radius: 14px; background: ${SK}"></span><span style="flex-grow: 1; display: flex; flex-direction: column; gap: 8px">${bar(150, 14)}${bar(200)}${bar(80)}</span></span>`;
const skGroup = (n) => `<div style="border-radius: 16px; background: #FFFFFF; overflow: hidden; flex-shrink: 0">${Array.from({ length: n }, (_, i) => skRow(i === n - 1)).join('')}</div>`;
const skList = (ios) => `<span aria-label="Loading Trips" style="display: flex; flex-direction: column; gap: 10px">${sectionLabel(ios, 'Upcoming')}<span style="padding: 4px 4px 0">${bar(90, 14)}</span>${skGroup(2)}<span style="padding: 4px 4px 0">${bar(90, 14)}</span>${skGroup(2)}</span>`;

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
<title>CoUSJ states</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 3 of 13 · Shell and components · F: loading, errors and offline</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">When the network lets you down</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (07 §5.11, 05 §4.1): skeletons shaped like the screen after 300 ms, spinners only inside buttons, the map keeps its cached tiles, blocking errors take the whole screen, a passing failure keeps the screen and offers "Try again". Chosen (S0-70), drawn on the Trips tab (M12) and Trip detail (M26): offline is a grey strip in the S0-67 family, in the sheet on a map screen (O2), and a list that failed is centred like an empty list, or a red strip above what was loaded earlier (E1). Section 3's six sub-sections are now settled.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Sat 10 Oct 2026 · S0-70</span></span>
</header>
${h2('1 · Offline: O2, the strip', 'Trips (M12) on Android, Trip detail (M26) on the iPhone, a booked passenger')}
${O_OPTS.map(optRow).join('\n')}
${h2('2 · A list that failed to load: E1, centred', 'Trips (M12): with nothing loaded yet, and with trips loaded earlier')}
${E_OPTS.map(optRow).join('\n')}
${h2('Already decided, for checking', '07 §5.11 and 05 S-LOAD, drawn for the first time')}
${cardBox(`<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · loading', trips(false, { list: skList(false) }))}${col('iPhone · loading', trips(true, { list: skList(true) }))}${says(`The skeleton: the rows' shapes in the skeleton tone (#E6E7EE, tokens v1.9; it pulses to #F3F4F8, and stands still under reduced motion), shown only after 300 ms so a fast answer never flashes; the chips and the tab bar are there at once, since they need no data. The screen reader hears "Loading Trips" once. A button that is working keeps its label and gains a small spinner inside (no full-screen spinner anywhere).`)}</div>`)}
<p style="margin: 0; max-width: 1600px; font-size: 13px; line-height: 19px; color: ${MUTED}">Offline, actions that need the server are greyed with a reason line, except the ones that retry by themselves (05 D8: chat messages, the arrival and absent taps), so "Message the driver" stays on. The offline text: 05 S-OFF says "You're offline. Showing what was last loaded (updated 07:12)." and 07 §5.9 "You're offline. Showing saved info." + Retry; the board uses 05's (it reconnects by itself, so no Retry). Contrast: #F3F0F7 on #303036 11.62:1; #1B1B21 on #E3E1EC 13.26:1; #410002 on #FFDAD6 13.26:1.</p>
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
