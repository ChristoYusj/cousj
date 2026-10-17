// S0-53 (Thu 8 Oct 2026): put the chosen logo (S0-51, U3 · Road) on every board that showed the retired Converge mark
// or the teal "Co" wordmark, and rebuild the cover (Main) in navy without the retired hill-road illustration.
//   node patch-logo-uses.mjs   (idempotent: marked blocks are replaced on re-runs)
// S0-54 (Thu 8 Oct 2026, audit fixes): the cover lockup is the dark form on navy; the student's pasted screenshot of the
// old Logo board is off the cover (its file stays in the canvas store, blob b1b469bc94a24b0416a8432555f9415f).
// S0-55 (Thu 8 Oct 2026, second audit): lockup gap 18/84 of the icon, as on the Brand board; on navy the dark tile is
// invisible, so lockups and the hero mark are placed by the glyph (the letters start 14 % in), not by the tile; the
// progress bar uses the token taupe; the cover's two small lines no longer end on one word.
// S0-59 (Fri 9 Oct 2026, the welcome visual): the welcome screen (M02) leads with USJ's full logo alone, no CoUSJ
// wordmark (the student: "remove cousj at the top"), so S1's M02 copy card shows the French colour logo; the cover
// counts 5 of section 2's 6 sub-sections done.
// S0-60 (Fri 9 Oct 2026, button text): the cover counts 6 of 6 (section 2 waits for the student's "lock it"); tokens v1.8.
// S0-61 (Fri 9 Oct 2026): the student locked section 2 ("Lock it"); the cover shows 2 of 13 locked, section 3 next.
// S0-62 (Fri 9 Oct 2026): section 3 in review, 1 of its 6 sub-sections done (A, tab bar and top bars); tokens v1.9.
// S0-66 (Sat 10 Oct 2026): 2 of 6 done (B, the map sheet and the bottom bar).
// S0-67 (Sat 10 Oct 2026): 3 of 6 done (C, dialogs, messages and banners).
// S0-68 (Sat 10 Oct 2026): 4 of 6 done (D, form fields and pickers).
// S0-69 (Sat 10 Oct 2026): 5 of 6 done (E, chips, badges and list rows).
// S0-70 (Sat 10 Oct 2026): 6 of 6 done (F, loading, errors and offline); the section waits for the student's lock.
// S0-72 (Sat 10 Oct 2026): the student locked section 3 ("Lock it"); the cover shows 3 of 13 locked, section 4 next.
// S0-73 (Sun 11 Oct 2026): section 4 in review, 1 of its 4 sub-sections done (A, launch and sign-in).
// S0-77 (Sun 11 Oct 2026): 2 of 4 done (B, the first-run steps).
// S0-79 (Sun 11 Oct 2026): 3 of 4 done (C, the driver attestation).
// S0-82 (Sun 11 Oct 2026): 4 of 4 done (D, the blocked screens); the section waits for the student's lock.
// S0-83 (Sun 11 Oct 2026): the student locked section 4 ("Lock it"); the cover shows 4 of 13 locked, section 5 next.
// S0-84 (Mon 12 Oct 2026): section 5 in review, 1 of its 4 sub-sections done (A, the "Where to?" card at rest).
// S0-86 (Mon 12 Oct 2026): 2 of 4 done (B, the next ride).
// S0-87 (Mon 12 Oct 2026): 3 of 4 done (C, what needs attention; no More).
// S0-88 (Mon 12 Oct 2026): 4 of 4 done (D, the states); the section waits for the student's lock.
// S0-89 (Mon 12 Oct 2026): the student locked section 5 ("Lock it"); the cover shows 5 of 13 locked, section 6 next.
// S0-90 (Mon 12 Oct 2026): section 6 in review, 1 of its 5 sub-sections done (A, "Where to?").
// S0-92 (Mon 12 Oct 2026): 2 of 5 done (B, the pickup point).
// S0-94 (Mon 12 Oct 2026): 3 of 5 done (C, the results).
// S0-95 (Tue 13 Oct 2026): 4 of 5 done (D, trip detail and the request).
// S0-96 (Tue 13 Oct 2026): 5 of 5 done (E, posting a ride request); the section waits for the student's lock.
// S0-98 (Tue 13 Oct 2026): the student locked section 6 ("Lock it"); the cover shows 6 of 13 locked, section 7 next.
// S0-105 (Thu 15 Oct 2026): the student locked section 7 ("Lock it"); the cover shows 7 of 13 locked, section 8 next.
// S0-112 (Thu 15 Oct 2026): the student locked section 8 ("Lock it"); the cover shows 8 of 13 locked, section 9 next.
// S0-117 (Fri 16 Oct 2026): the student locked section 9 ("Lock it"); the cover shows 9 of 13 locked, section 10 next.
// S0-123 (Fri 16 Oct 2026): the student locked section 10 ("Lock it"); the cover shows 10 of 13 locked, section 11 next.
// S0-128 (Fri 16 Oct 2026): the student locked section 11 ("Lock it"); the cover shows 11 of 13 locked, section 12 next.
// S0-134 (Fri 16 Oct 2026): the student locked section 12 ("Lock it"); the cover shows 12 of 13 locked, section 13 next.
// S0-140 (Fri 16 Oct 2026): the student locked section 13 ("Lock it"); the cover shows 13 of 13 locked: Step 0 UI design complete.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { u3Tile, setIdPrefix, NAVY, TAUPE, WHITE } from './u3.mjs';
import { plainLogoSvg } from './full.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const DESIGN = join(here, '..', '..');
const SRC = (n) => join(DESIGN, 'canvas-src', `${n}.src.html`);
const IMG = { href150: 'asset:usj-logo-150-colour', hrefWhite: 'asset:usj-logo-white-en' };
const u = (size, o = {}) => u3Tile(size, { ...IMG, ...o });
const wm = readFileSync(join(DESIGN, 'brand', 'cousj-wordmark.svg'), 'utf8');
const [coD, usjD] = [...wm.matchAll(/<path[^>]* d="([^"]*)"/g)].map((m) => m[1]);
const wordmark = (h, fill, hidden = false) => `<svg height="${h}" width="${((h * 315) / 79).toFixed(1)}" viewBox="2 -76 315 79" ${hidden ? 'aria-hidden="true"' : 'role="img" aria-label="CoUSJ"'} style="display: block; flex-shrink: 0"><path d="${coD}" fill="${fill}" fill-rule="evenodd"/><path d="${usjD}" fill="${fill}" fill-rule="evenodd"/></svg>`;
// one accessible name for the whole lockup (the icon and the wordmark inside are hidden from screen readers)
// bleed: on a ground of the tile's own colour, pull the lockup left by the glyph's side bearing so the letters line up
const lockup = (iconSvg, h, fill, bleed = false) => `<span role="img" aria-label="CoUSJ" style="display: flex; align-items: center; gap: ${Math.round((h * 18) / 84)}px${bleed ? `; margin-left: -${Math.round(h * 0.14)}px` : ''}">${iconSvg}${wordmark(Math.round(h * 0.6), fill, true)}</span>`;

// Each swapped-in logo sits between <!--logo:NAME--> and <!--/logo--> markers, so a re-run replaces it; the first run
// replaces the original <img> (exactly one match required).
function swap(board, key, oldImg, markup) {
  let s = readFileSync(SRC(board), 'utf8');
  const open = `<!--logo:${key}-->`, close = '<!--/logo-->', block = open + markup + close;
  const i = s.indexOf(open);
  if (i >= 0) s = s.slice(0, i) + block + s.slice(s.indexOf(close, i) + close.length);
  else {
    const n = s.split(oldImg).length - 1;
    if (n !== 1) throw new Error(`${board}: expected 1 <img>, found ${n}`);
    s = s.replace(oldImg, block);
  }
  writeFileSync(SRC(board), s);
  console.log('swapped', board, key);
}

setIdPrefix('m11');
swap('Screen-M11-Home', 'm11-mark', '<img src="asset:cousj-mark" alt="" style="width: 32px; height: 32px; display: block">', u(32, { decorative: true }));
setIdPrefix('s1p');
// on a white card the white tile needs its soft edge to read as a tile (audit S0-53)
swap('S1-People', 's1-lockup', '<img src="asset:cousj-lockup" alt="CoUSJ" style="height: 44px; display: block">', plainLogoSvg('asset:usj-logo-fr-colour', 132));
setIdPrefix('typ');
swap('Foundations-Type', 'type-lockup', '<img src="asset:cousj-lockup-on-dark" alt="CoUSJ" style="height: 64px; display: block">', lockup(u(64, { mode: 'dark', clip: 'square', decorative: true }), 64, WHITE, true));
for (const d of ['Draft-HomeC1-RideSoon', 'Draft-HomeC2-NoRide']) {
  swap(d, 'draft-wordmark', '<img src="asset:cousj-wordmark" alt="CoUSJ" style="height: 18px; display: block">', '<img src="asset:cousj-wordmark-mono" alt="CoUSJ" style="height: 18px; display: block">');
}

// ---- the cover (Main): navy hero with the logo; the progress panel shows the student's 13 review sections ----
setIdPrefix('cov');
const OLD = readFileSync(SRC('Main'), 'utf8');
const helmet = OLD.slice(OLD.indexOf('<helmet>') + 8, OLD.indexOf('</helmet>')).trim();
const chip = (icon, text) => `<span style="display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600"><i-con name="${icon}" size="20" color="${NAVY}"></i-con>${text}</span>`;
const SECTIONS = [
  ['Who people are', 'locked', 'Locked'],
  ['Foundations and map', 'locked', 'Locked'],
  ['Shell and components', 'locked', 'Locked'], ['Sign-in and onboarding', 'locked', 'Locked'], ['Home', 'locked', 'Locked'], ['Find a ride', 'locked', 'Locked'],
  ['Offer a ride', 'locked', 'Locked'], ['Requests and trips', 'locked', 'Locked'], ['Trip day', 'locked', 'Locked'], ['Chat and notifications', 'locked', 'Locked'],
  ['Profile, settings, privacy, safety', 'locked', 'Locked'], ['Extras X1–X7', 'locked', 'Locked'], ['Admin console', 'locked', 'Locked'],
];
const status = (k, t) => k === 'locked'
  ? `<span style="display: flex; align-items: center; gap: 4px; height: 26px; padding: 0 10px 0 8px; border-radius: 999px; background: #DFE0FF; color: #111A55; font-size: 12px; font-weight: 600; white-space: nowrap"><i-con name="lock-outline" size="14" color="#111A55"></i-con>${t}</span>`
  : k === 'review'
    ? `<span style="display: flex; align-items: center; gap: 4px; height: 26px; padding: 0 10px 0 8px; border-radius: 999px; background: #F1EDE8; color: #5C5246; font-size: 12px; font-weight: 600; white-space: nowrap"><i-con name="eye-outline" size="14" color="#5C5246"></i-con>${t}</span>`
    : '<span style="font-size: 12px; color: #46464F; white-space: nowrap">Not started</span>';
const rows = SECTIONS.map(([name, k, t], i) => `<li style="display: flex; align-items: center; gap: 12px; min-height: 38px"><span style="width: 34px; height: 26px; flex-shrink: 0; border-radius: 8px; background: ${k === 'todo' ? '#F2F2F6' : NAVY}; color: ${k === 'todo' ? '#46464F' : '#FFFFFF'}; font-size: 12px; font-weight: 800; display: flex; align-items: center; justify-content: center">${i + 1}</span><span style="flex-grow: 1; font-size: 14px; line-height: 20px; font-weight: 600">${name}</span>${status(k, t)}</li>`).join('\n');

const cover = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ UI design</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
${helmet}
</helmet>
<div style="width: 1440px; height: 900px; box-sizing: border-box; padding: 48px; display: grid; grid-template-columns: 860px minmax(0, 1fr); gap: 40px; background: #F6F7FB; font-family: Inter, system-ui, sans-serif; color: #1B1B21">

<section style="position: relative; overflow: hidden; border-radius: 32px; background: ${NAVY}; box-sizing: border-box; padding: 44px 48px">
<div style="position: absolute; right: 6px; bottom: -3px">${u(300, { mode: 'dark', clip: 'square', label: 'CoUSJ logo' })}</div>
<div style="position: relative; display: flex; flex-direction: column; gap: 22px">
<div style="display: flex; align-items: center; justify-content: space-between">
${lockup(u(56, { mode: 'dark', clip: 'square', decorative: true }), 56, WHITE, true)}
<span style="height: 36px; padding: 0 16px; border-radius: 999px; background: rgba(255,255,255,0.14); color: #FFFFFF; font-size: 14px; line-height: 36px; font-weight: 600">UI design · Step 0</span>
</div>
<h1 style="margin: 8px 0 0; font-size: 68px; line-height: 72px; font-weight: 800; letter-spacing: -2px; color: #FFFFFF">Ride together<br>to campus.</h1>
<p style="margin: 0; max-width: 520px; font-size: 19px; line-height: 28px; font-weight: 400; color: #E3E4F2">The carpool for the USJ community. Everyone signs in with a USJ account, and every trip goes between home and a USJ campus.</p>
<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 10px; margin-top: 6px">
${chip('card-account-details-outline', 'USJ accounts only')}
${chip('school', 'Home ↔ any USJ campus')}
${chip('car-multiple', 'Drivers already going your way')}
</div>
</div>
</section>

<section style="border-radius: 32px; background: #FFFFFF; box-sizing: border-box; padding: 32px 32px 28px; display: flex; flex-direction: column; gap: 18px; box-shadow: 0px 8px 24px 0px rgba(17,26,85,0.08)">
<header style="display: flex; flex-direction: column; gap: 6px">
<h2 style="margin: 0; font-size: 26px; line-height: 32px; font-weight: 800; letter-spacing: -0.5px; color: ${NAVY}">13 sections, one at a time</h2>
<p style="margin: 0; font-size: 14px; line-height: 20px; color: #46464F">Each section is drawn, reviewed and locked in turn</p>
</header>
<div style="display: flex; flex-direction: column; gap: 8px">
<div style="display: flex; justify-content: space-between; font-size: 13px; line-height: 18px; font-weight: 600"><span style="color: ${NAVY}">13 locked</span><span style="color: #46464F">Sections 1–13</span></div>
<div role="img" aria-label="13 of 13 sections locked" style="height: 10px; border-radius: 999px; background: #F2F2F6; display: flex; overflow: hidden"><span style="width: 100%; background: ${NAVY}"></span></div>
</div>
<ol style="margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 2px">
${rows}
</ol>
<p style="margin: auto 0 0; padding-top: 14px; border-top: 1px solid #DCDCE6; display: flex; align-items: center; gap: 8px; font-size: 12px; line-height: 16px; color: #46464F"><i-con name="check-circle-outline" size="16" color="${NAVY}"></i-con><span>Tokens v1.10: all 97 contrast pairs pass the script</span></p>
</section>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1440,"height":900}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
`;
writeFileSync(SRC('Main'), cover);
console.log('wrote the cover');
