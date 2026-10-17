// Section 4, sub-section A: launch and sign-in (Step 0, Sat 10 Oct 2026; section 3 locked by S0-72; the student chose the
// order A launch and sign-in, B first-run steps, C driver attestation, D blocked screens).
//   node make-board.mjs -> design/canvas-src/S4-SignIn.src.html (static; <i-con> and asset: are resolved by canvas-build)
// Already decided: M01's splash is USJ's full logo alone on white (S0-57; plain white until USJ's files arrive, B-3) and a slow
// boot repeats it with "Starting…"; M02 is the W2 welcome (S0-59: the map picture under a white sheet, S2-Welcome board), its
// cancel is neutral inline text, offline disables sign-in with a reason (S-OFF, now S0-70's strip). Open:
//   G what the member sees while sign-in completes (05: M02 "button busy", M03 "Signing you in…" on its own route);
//   R what M04 "Sign-in refused" looks like.
// CHOSEN (Sun 11 Oct 2026, S0-73): the student chose G2 "A Signing you in screen" and R2 "A plain page" (neither was the
// recommended one); the board is redrawn as chosen and the options generator is kept outside the repo in the S0-73 backup
// as signin-lab-options-v1.mjs. G2 makes the one exception to S0-70's "spinners only inside buttons".
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { plainLogoSvg } from '../logo-lab/full.mjs';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, ROBOTO, SFT, aStatus, iStatus, frame } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S4-SignIn.src.html');
const H = Number(process.env.BOARD_H || 4647);   // the measured height (measure.sh S4-SignIn 1840)
const W = 1840;
const OUTLINE = '#767680';
const TILE_SHADOW = 'box-shadow: 0px 1px 2px 0px rgba(17,26,85,0.14), 0px 2px 6px 0px rgba(17,26,85,0.08)';

const S = (ios) => ({
  headline: 'font-family: Inter, system-ui, sans-serif; font-size: 36px; line-height: 44px; font-weight: 800; letter-spacing: -0.6px',   // font.brand.display (M02)
  headline28: 'font-family: Inter, system-ui, sans-serif; font-size: 28px; line-height: 36px; font-weight: 800; letter-spacing: -0.4px',  // font.brand.headline
  body: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; letter-spacing: -0.2px` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; letter-spacing: 0.25px`,
  caption: ios ? `font-family: ${SFT}; font-size: 12px; line-height: 16px` : `font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; letter-spacing: 0.4px`,
  button: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px`,
  link: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; font-weight: 600` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0.1px`,
  big: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; letter-spacing: 0.5px`,
});
const gap = (h) => `<div style="height: ${h}px; flex-shrink: 0"></div>`;
const spinner = (c = '#FFFFFF') => `<span aria-hidden="true" style="width: 18px; height: 18px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${c === '#FFFFFF' ? 'rgba(255,255,255,0.35)' : 'rgba(35,44,105,0.25)'}; border-top-color: ${c}"></span>`;
const primary = (ios, label, { icon = 'login-variant', busy = false, off = false } = {}) => `<span role="button" ${busy ? 'aria-busy="true" ' : ''}${off ? 'aria-disabled="true" ' : ''}style="height: 48px; flex-shrink: 0; border-radius: 999px; background: ${off ? 'rgba(27,27,33,0.12)' : NAVY}; color: ${off ? 'rgba(27,27,33,0.38)' : '#FFFFFF'}; ${S(ios).button}; display: flex; align-items: center; justify-content: center; gap: 8px">${busy ? spinner() : `<i-con name="${icon}" size="18" color="${off ? 'rgba(27,27,33,0.38)' : '#FFFFFF'}"></i-con>`}<span>${label}</span></span>`;
// S0-75, round 3 (same day): the student: "the help charter and privacy sections or terms and conditions sections make it better, i dont
// like the teal at all". Three looks for the bottom links, none teal; each link keeps a 48 dp touch area.
const LINKS = ['Privacy notice', 'Community charter', 'Help'];
const linksK = (ios, k = 'K2') => { const f = ios ? SFT : ROBOTO;
  if (k === 'K3') return `<span style="display: flex; justify-content: center; gap: 8px; flex-wrap: wrap">${LINKS.map((l) => `<span role="link" style="height: 32px; margin: 8px 0; box-sizing: border-box; padding: 0 12px; border-radius: 999px; border: 1px solid ${OUTLINE}; display: flex; align-items: center; font-family: ${f}; font-size: 13px; line-height: 18px; font-weight: ${ios ? 600 : 500}; color: ${NAVY}; white-space: nowrap">${l}</span>`).join('')}</span>`;
  const c = k === 'K1' ? MUTED : NAVY, w = k === 'K1' ? (ios ? 400 : 400) : (ios ? 600 : 500);
  return `<span style="display: flex; justify-content: center; align-items: center; gap: 6px; font-family: ${f}; font-size: 13px; line-height: 18px; font-weight: ${w}; color: ${c}; white-space: nowrap">${LINKS.map((l) => `<span role="link" style="min-height: 48px; display: flex; align-items: center; ${k === 'K1' ? 'text-decoration: underline; text-underline-offset: 3px' : ''}">${l}</span>`).join(`<span aria-hidden="true" style="color: ${MUTED}">·</span>`)}</span>`; };
const links = (ios, list = ['Privacy', 'Charter', 'Help']) => `<span style="display: flex; justify-content: center; gap: 24px; ${S(ios).link}; color: ${TEAL}">${list.map((l) => `<span>${l}</span>`).join('')}</span>`;
const helper = (ios, t) => `<p style="margin: 0; ${S(ios).caption}; text-align: center; color: ${MUTED}">${t}</p>`;
// S0-70's neutral strip
const offStrip = (ios, t) => `<span role="status" style="display: flex; align-items: flex-start; gap: 8px; padding: 8px 12px; border-radius: 8px; background: #E3E1EC; border-bottom: 2px solid ${OUTLINE}; color: ${INK}; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 600"><i-con name="cloud-off-outline" size="16" color="${INK}"></i-con><span>${t}</span></span>`;

// the welcome sheet's content (S0-59 W2, as tools/welcome-lab draws it)
const welcome = (ios, { button, under, top = '' }) => `${gap(24)}${top}${top ? gap(16) : ''}${plainLogoSvg('asset:usj-logo-fr-colour', 132)}${gap(20)}<h1 style="margin: 0; ${S(ios).headline}; color: ${NAVY}">Carpool with the USJ community</h1>${gap(8)}<p style="margin: 0; ${S(ios).body}; color: ${MUTED}">Only USJ members can see and offer rides.</p>${gap(24)}${button}${gap(12)}${under}${gap(12)}${links(ios)}`;
// a phone with the welcome map picture under a white sheet (not draggable, no handle)
const mapPhone = (ios, sheetInner) => { const w = ios ? 393 : 360, h = Math.round(800 * w / 360), r = ios ? 34 : 28; return frame(ios, `<img src="asset:welcome-full" alt="" style="position: absolute; left: 0; top: 0; width: ${w}px; height: ${h}px; display: block">${ios ? iStatus : aStatus}<div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 0 24px ${ios ? 34 + 16 : 24 + 16}px; background: #FFFFFF; border-radius: ${r}px ${r}px 0 0; box-shadow: 0px -6px 24px 0px rgba(17,26,85,0.14); display: flex; flex-direction: column">${sheetInner}</div>`); };
// a plain white page
const whitePhone = (ios, inner) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${inner}`);

// S0-75 (Sun 11 Oct 2026): the student: 'make the home page without the map', meaning the sign-in page: M02 drops S0-59's map
// picture and becomes a plain white page: USJ's logo, the headline and the line at the top; a box (refused, offline), the button,
// the line under it and the links at the bottom, in the thumb's reach.
const plainWelcome = (ios, { box = '', button, under }) => whitePhone(ios, `<div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 54 + 56 : 24 + 56}px; display: flex; flex-direction: column">${plainLogoSvg('asset:usj-logo-fr-colour', 132)}${gap(24)}<h1 style="margin: 0; ${S(ios).headline}; color: ${NAVY}">Carpool with the USJ community</h1>${gap(8)}<p style="margin: 0; ${S(ios).body}; color: ${MUTED}">Only USJ members can see and offer rides.</p></div><div style="position: absolute; left: 24px; right: 24px; bottom: ${ios ? 34 + 16 : 24 + 16}px; display: flex; flex-direction: column">${box}${box ? gap(16) : ''}${button}${gap(12)}${under}${gap(12)}${links(ios)}</div>`);
const SIGN_IN = 'Sign in with your USJ account';
const m02 = (ios) => plainWelcome(ios, { button: primary(ios, SIGN_IN), under: helper(ios, "You'll continue on the USJ Microsoft sign-in page") });

// S0-75, round 2 (same day): the student did not like the plain page above ("i dont like them") and sketched another: "the usj
// full logo near the middle top with like a sentence under it that has to do with carpooling then the sign in button under that
// and at the bottom miscs". Three versions of that layout, differing only in the sentence.
// CHOSEN (same day): L1, with the student's two changes: "remove 'you'll continue on the usj sign in page microsoft'" and "stick
// the 'only usj members can see and offer rides' straight under the sign in button". The other two versions are kept in the S0-73
// backup as signin-lab-L-options.mjs. A message (refused, offline) sits between the headline and the button; a state line
// (cancelled, the offline reason) takes the members line's place under the button while it shows.
const MEMBERS = 'Only USJ members can see and offer rides.';
const welcomeL1 = (ios, { box = '', button = primary(ios, SIGN_IN), under = helper(ios, MEMBERS), k = 'K2' } = {}) => whitePhone(ios, `<div style="position: absolute; left: 32px; right: 32px; top: ${ios ? 210 : 180}px; display: flex; flex-direction: column; align-items: center; text-align: center">${plainLogoSvg('asset:usj-logo-fr-colour', 200)}${gap(28)}<h1 style="margin: 0; ${S(ios).headline28}; color: ${NAVY}; text-wrap: balance">Carpool with the USJ community</h1>${gap(32)}${box ? `<div style="align-self: stretch; text-align: left">${box}</div>${gap(16)}` : ''}<div style="align-self: stretch">${button}</div>${gap(12)}${under}</div><div style="position: absolute; left: 24px; right: 24px; bottom: ${ios ? 34 + 16 : 24 + 16}px; display: flex; justify-content: center">${linksK(ios, k)}</div>`);
const L_OPTS = [
  { key: 'L1', name: 'Chosen · your layout', chosen: true, draw: (ios) => welcomeL1(ios),
    says: `Your layout (S0-75, round 2; you did not like the first plain page): USJ's full logo, larger (200 wide), centred in the upper middle; under it "Carpool with the USJ community" in the brand headline (Inter ExtraBold 28/36, navy), centred; then the sign-in button; straight under it, small, "Only USJ members can see and offer rides." (S0-35 keeps it on this screen); "Privacy notice · Community charter · Help" alone at the bottom, in navy (K2, S0-76: chosen over K1 grey and underlined and K3 small pills; no teal on the page). The line "You'll continue on the USJ Microsoft sign-in page" is gone, as you asked (the button still tells a screen reader "Opens your browser"). Not chosen: L2 a quiet sentence, L3 the line under the headline.` },
];

const K_OPTS = [
  { key: 'K1', name: 'Grey, underlined', draw: (ios) => welcomeL1(ios, { k: 'K1' }), says: `The three links by their full names, "Privacy notice · Community charter · Help", small (13/18) in grey (#46464F, 9.34:1), underlined so they read as links without colour. The quietest: the page's only colour is the navy button.` },
  { key: 'K2', name: 'Navy', rec: true, draw: (ios) => welcomeL1(ios, { k: 'K2' }), says: `The same three links in the brand navy (#232C69, 12.84:1), semibold, no underline, grey dots between them: they match the button and the headline, and still read as links. The page uses one colour, navy.` },
  { key: 'K3', name: 'Small outlined pills', draw: (ios) => welcomeL1(ios, { k: 'K3' }), says: `Each link as a small outlined pill (32 tall inside a 48 dp touch area) with navy text: the clearest "you can tap this", and the largest; on the narrow Android screen the three may take two rows at larger text sizes.` },
];

// ---------- G: while sign-in completes ----------
const G_OPTS = [
  { key: 'G2', name: 'Chosen · a "Signing you in" screen', chosen: true, draw: (ios) => whitePhone(ios, `<div style="position: absolute; left: 0; right: 0; top: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px">${plainLogoSvg('asset:usj-logo-fr-colour', 160)}<span style="display: flex; align-items: center; gap: 10px; ${S(ios).big}; color: ${MUTED}">${spinner(NAVY)}Signing you in…</span></div>`),
    says: `M03 as its own white screen, like the splash: USJ's logo and "Signing you in…" with a spinner. It looks like the splash, so the way back from the browser reads splash → USJ Microsoft page → this screen → Home. M03 (the route that receives the sign-in, even when Android restarted the app) shows it until the first screen of the boot state is ready. Its spinner is the one exception to S0-70's "spinners only inside buttons": there is no button on this screen to hold it. Not chosen: G1, the welcome's button working in place.` },
];

// ---------- R: sign-in refused ----------
const refusedSheet = (ios) => `${gap(24)}${plainLogoSvg('asset:usj-logo-fr-colour', 132)}${gap(20)}<h1 style="margin: 0; ${S(ios).headline28}; color: ${NAVY}">This account can't use CoUSJ</h1>${gap(8)}<p style="margin: 0; ${S(ios).body}; color: ${MUTED}">CoUSJ is only for current USJ members.</p>${gap(24)}${primary(ios, 'Try another account', { icon: 'account-switch-outline' })}${gap(12)}${links(ios, ['Help'])}`;
// S0-74 (Sun 11 Oct 2026, same day): the student: 'this account cant use cousj dont need a page for itself, just kick him back to
// the login page with the error in a box'. M04 is gone: a refused account lands back on the welcome with S0-70's error strip (in
// S0-71's larger size) at the top of the sheet; the sign-in button then opens the Microsoft account picker.
const errStrip = (ios, t) => `<span role="alert" style="display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 8px; background: #FFDAD6; color: #410002; font-family: ${ios ? SFT : ROBOTO}; font-size: ${ios ? 15 : 14}px; line-height: 20px; font-weight: 600"><span style="display: flex"><i-con name="alert-circle-outline" size="20" color="#410002"></i-con></span><span>${t}</span></span>`;
const R_OPTS = [
  { key: 'R3', name: 'Chosen · back to the welcome, the error in a box', chosen: true, draw: (ios) => welcomeL1(ios, { box: errStrip(ios, "This account can't use CoUSJ.") }),
    says: `Your call (S0-74, amending S0-73): no page of its own. A refused account lands back on the welcome, and the error sits in a box between the headline and the button (the offline strip goes in the same place): S0-70's red strip without its bottom line (your review: 'without the undershadow here'), in S0-71's larger text (14/20; 15/20 on the iPhone): "This account can't use CoUSJ." Since S0-76 the box says only "This account can't use CoUSJ." (you dropped the second sentence); it still never says which check failed (05 §4.4, 08 §5.4 step 6). The button keeps its label and now opens the Microsoft page with its account picker. No session is kept. M04's route goes; its number stays reserved, like M05b.` },
];

// ---------- already decided, for checking ----------
const splash = (ios, starting) => whitePhone(ios, `<div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px">${plainLogoSvg('asset:usj-logo-fr-colour', 160)}${starting ? `<span style="${S(ios).big}; color: ${MUTED}">Starting…</span>` : ''}</div>`);
const CHECK = [
  ['Android · M01 splash', () => splash(false, false)],
  ['iPhone · M01 slow start', () => splash(true, true)],
  ['Android · M02 sign-in cancelled', () => welcomeL1(false, { under: helper(false, 'Sign-in was cancelled. You can try again.') })],
  ['iPhone · M02 offline', () => welcomeL1(true, { box: offStrip(true, "You're offline."), button: primary(true, SIGN_IN, { off: true }), under: helper(true, 'Sign-in needs an internet connection.') })],
];

// ---------- layout ----------
const chip = (t) => `<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-size: 13px; font-weight: 600; display: flex; align-items: center">${t}</span>`;
const keyHead = (o) => `<div style="display: flex; align-items: center; gap: 12px"><span style="height: 40px; padding: 0 10px; border-radius: 12px; background: ${NAVY}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800">${o.key}</span><h3 style="margin: 0; font-size: 22px; line-height: 28px; font-weight: 800; letter-spacing: -0.3px; color: ${NAVY}">${o.name}</h3>${o.rec ? chip('Recommended') : ''}${o.chosen ? chip('Chosen') : ''}</div>`;
const cardBox = (inner) => `<section style="display: flex; flex-direction: column; gap: 16px; padding: 24px; border-radius: 32px; background: #FFFFFF; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.06)">${inner}</section>`;
const says = (t, w = 640) => `<p style="margin: 0; max-width: ${w}px; font-size: 15px; line-height: 23px; color: ${INK}">${t}</p>`;
const h2 = (t, sub) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 24px"><h2 style="margin: 0; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: -0.6px; color: ${NAVY}">${t}</h2>${sub ? `<p style="margin: 0; font-size: 14px; line-height: 20px; color: ${MUTED}">${sub}</p>` : ''}</div>`;
const label = (t) => `<p style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; color: ${MUTED}">${t}</p>`;
const col = (l, inner) => `<div style="display: flex; flex-direction: column; gap: 8px">${label(l)}${inner}</div>`;
const optRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', o.draw(false))}${col('iPhone', o.draw(true))}${says(o.says)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ sign-in</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 4 of 13 · Sign-in and onboarding · A: launch and sign-in</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Getting in</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided: the splash is USJ's full logo alone on white (S0-57), and a slow start repeats it with "Starting…" (05 M01); the welcome is now a white page in your layout (S0-75, which retired S0-59's map picture), drawn here on both phones; a cancelled sign-in is neutral text, and offline the button is greyed with a reason (S0-70's strip). Chosen (S0-73): while the sign-in completes, a white "Signing you in…" screen like the splash (G2); "sign-in refused" back on the welcome, with the error in a box (S0-74, which replaced S0-73's plain page).</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Sun 11 Oct 2026 · S0-73 … S0-75</span></span>
</header>
${h2('1 · The sign-in page: your layout', 'M02 without the map (S0-75, round 2)')}
${L_OPTS.map(optRow).join('\n')}
${h2('2 · While the sign-in completes: G2', 'Back from the USJ Microsoft page (M02, M03)')}
${G_OPTS.map(optRow).join('\n')}
${h2('3 · Sign-in refused: back to the welcome', 'A Microsoft account that is not a current USJ member (was M04)')}
${R_OPTS.map(optRow).join('\n')}
${h2('Already decided, for checking', '05 M01 and M02, S0-57, S0-70, S0-75')}
${cardBox(`<div style="display: flex; gap: 24px; align-items: flex-start; flex-wrap: wrap">${CHECK.map(([l, f]) => col(l, f())).join('')}</div>${says(`The splash shows USJ's logo once USJ sends its files (B-3); until then it is plain white. A slow start adds "Starting…" under the logo. A cancelled sign-in puts "Sign-in was cancelled. You can try again." under the button, in the members line's place, in grey, never in error red (05 M02: back in under a second, no error colour). Offline, the strip says only "You're offline." (there is nothing loaded to show yet), the button is greyed and the line under it gives the reason: "Sign-in needs an internet connection." The page needs nothing from the network to draw.`, 1500)}`)}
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
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { writeFileSync(SRC, body); console.log('wrote', SRC); }
// for other boards (the B board draws the under-18 return to the sign-in page, S0-78)
export { welcomeL1, errStrip, primary, helper, whitePhone, S, gap, SIGN_IN, MEMBERS };
