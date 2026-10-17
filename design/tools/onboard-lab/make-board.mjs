// Section 4, sub-section B: the first-run steps (Step 0, Sun 11 Oct 2026; A settled by S0-73 … S0-76).
//   node make-board.mjs -> design/canvas-src/S4-FirstRun.src.html (static; <i-con> is resolved by canvas-build)
// 05: M05 "Confirm you are 18 or over" (checkbox + Continue, "I'm under 18" → Sign out), M06 "Community charter" (5–7 key points,
// the full charter and the privacy notice, checkbox + Continue), M07 "Notifications pre-prompt" (Turn on / Not now), each with the
// Inter headline 28/36 and no illustration (S0-59). Open:
//   P the page's layout (top-aligned with the button at the bottom, or centred like the sign-in page of S0-75);
//   S how the three steps show their progress;
//   A how the member confirms (05's checkbox + Continue, or one button that says the statement).
// Links and text buttons are navy (tokens v1.10, S0-76); no teal.
// CHOSEN (Sun 11 Oct 2026, S0-77): P1 top-aligned with the button at the bottom, S1 the segments; for A the student asked why
// confirm 18+ at all ("they are all usj students ... ofc above 18 no?"), heard the reasons (the app cannot see an age; some first
// years are 17; 08 AC-24; USJ's answer OQ-S10 is open) and chose to fold the age into the charter step: two first-run steps, the
// charter ("I'm 18 or older and accept the charter") and notifications; M05 is retired as a screen. The options generator is kept
// outside the repo in the S0-76 backup as onboard-lab-options-v1.mjs.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAVY, INK, MUTED, LINE, BG, TINT, ON_TINT, ROBOTO, SFT, aStatus, iStatus, frame } from '../phone-kit/kit.mjs';
import { welcomeL1, errStrip } from '../signin-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S4-FirstRun.src.html');
const H = Number(process.env.BOARD_H || 2675);   // the measured height (measure.sh S4-FirstRun 1840)
const W = 1840;
const OUTLINE = '#767680';
const TILE_SHADOW = 'box-shadow: 0px 1px 2px 0px rgba(17,26,85,0.14), 0px 2px 6px 0px rgba(17,26,85,0.08)';

const S = (ios) => ({
  head: 'font-family: Inter, system-ui, sans-serif; font-size: 28px; line-height: 36px; font-weight: 800; letter-spacing: -0.4px',   // font.brand.headline
  body: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; letter-spacing: 0.5px`,
  sec: ios ? `font-family: ${SFT}; font-size: 15px; line-height: 20px; letter-spacing: -0.2px` : `font-family: ${ROBOTO}; font-size: 14px; line-height: 20px; letter-spacing: 0.25px`,
  cap: ios ? `font-family: ${SFT}; font-size: 12px; line-height: 16px; font-weight: 600` : `font-family: ${ROBOTO}; font-size: 12px; line-height: 16px; font-weight: 500; letter-spacing: 0.5px`,
  button: ios ? `font-family: ${SFT}; font-size: 17px; line-height: 22px; font-weight: 600; letter-spacing: -0.4px` : `font-family: ${ROBOTO}; font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0.15px`,
});
const gap = (h) => `<div style="height: ${h}px; flex-shrink: 0"></div>`;
const tile = (icon) => `<span aria-hidden="true" style="width: 48px; height: 48px; flex-shrink: 0; box-sizing: border-box; border-radius: 14px; background: #FFFFFF; ${TILE_SHADOW}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="24" color="${NAVY}"></i-con></span>`;
const primary = (ios, label, { off = false } = {}) => `<span role="button" ${off ? 'aria-disabled="true" ' : ''}style="height: 48px; flex-shrink: 0; border-radius: 999px; background: ${off ? 'rgba(27,27,33,0.12)' : NAVY}; color: ${off ? 'rgba(27,27,33,0.38)' : '#FFFFFF'}; ${S(ios).button}; display: flex; align-items: center; justify-content: center">${label}</span>`;
const textBtn = (ios, label) => `<span role="button" style="height: 48px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; ${S(ios).button}; color: ${NAVY}">${label}</span>`;
const check = (ios, label, on = false) => `<span role="checkbox" aria-checked="${on}" style="display: flex; align-items: center; gap: 12px; min-height: 36px"><span style="width: 24px; height: 24px; flex-shrink: 0; display: flex; align-items: center; justify-content: center"><span style="width: 18px; height: 18px; box-sizing: border-box; border-radius: 2px; ${on ? `background: ${NAVY}; display: flex; align-items: center; justify-content: center` : `border: 2px solid ${MUTED}`}">${on ? '<i-con name="check" size="14" color="#FFFFFF"></i-con>' : ''}</span></span><span style="${S(ios).body}; color: ${INK}; text-align: left">${label}</span></span>`;
const navyLink = (ios, t) => `<span role="link" style="min-height: 44px; display: flex; align-items: center; ${S(ios).sec}; font-weight: 600; color: ${NAVY}">${t}</span>`;

// ---------- S: progress ----------
const progress = (ios, s, step, total = 2) => {
  if (s === 'S3') return '';
  if (s === 'S2') return `<span style="${S(ios).cap}; color: ${MUTED}">Step ${step} of ${total}</span>`;
  return `<span role="progressbar" aria-label="Step ${step} of ${total}" style="display: flex; gap: 4px; width: 100%">${Array.from({ length: total }, (_, k) => k + 1).map((i) => `<span style="flex: 1 1 0; height: 4px; border-radius: 2px; background: ${i <= step ? NAVY : LINE}"></span>`).join('')}</span>`;
};

// ---------- the three steps' content ----------
const POINTS = [['scale-balance', 'Share costs, never profit'], ['cash-remove', 'No cash in the car'], ['hand-heart-outline', 'Respect everyone; no harassment'], ['message-text-outline', 'Keep chats in the app'], ['flag-outline', 'Report problems'], ['map-marker-radius-outline', "A driver's position shows only during the trip"]];
const STEPS = {
  under: { step: 0, icon: 'account-cancel-outline', head: "You can't use CoUSJ yet",
    body: (ios) => `<p style="margin: 0; ${S(ios).body}; color: ${INK}">CoUSJ is for USJ members aged 18 or over.</p>`,
    A2: (ios) => ({ middle: '', buttons: primary(ios, 'Sign out') }) },
  age: { step: 1, icon: 'account-check-outline', head: 'CoUSJ is for USJ members aged 18 or over',
    body: (ios) => `<p style="margin: 0; ${S(ios).sec}; color: ${MUTED}">We don't ask for your date of birth.</p>`,
    A1: (ios) => ({ middle: check(ios, 'I confirm I am 18 or older.'), buttons: `${primary(ios, 'Continue', { off: true })}${gap(4)}${textBtn(ios, "I'm under 18")}` }),
    A2: (ios) => ({ middle: '', buttons: `${primary(ios, "I'm 18 or older")}${gap(4)}${textBtn(ios, "I'm under 18")}` }) },
  charter: { step: 1, icon: 'handshake-outline', head: 'Our community charter',
    body: (ios) => `<span style="display: flex; flex-direction: column; gap: 4px">${POINTS.map(([i, t]) => `<span style="display: flex; align-items: center; gap: 12px; min-height: 36px"><i-con name="${i}" size="22" color="${NAVY}"></i-con><span style="${S(ios).sec}; color: ${INK}; text-align: left">${t}</span></span>`).join('')}</span><span style="display: flex; gap: 20px">${navyLink(ios, 'Full charter')}${navyLink(ios, 'Privacy notice')}</span>`,
    A1: (ios) => ({ middle: check(ios, 'I accept the community charter'), buttons: primary(ios, 'Continue', { off: true }) }),
    A2: (ios) => ({ middle: '', buttons: `<p style="margin: 0; ${S(ios).cap}; font-weight: 400; color: ${MUTED}; text-align: center">Accepting also confirms you've seen the privacy notice.</p>${gap(8)}${primary(ios, "I'm 18 or older and accept the charter")}${gap(4)}${textBtn(ios, "I'm under 18")}` }) },
  notif: { step: 2, icon: 'bell-outline', head: 'Get told what matters',
    body: (ios) => `<p style="margin: 0; ${S(ios).body}; color: ${INK}">When a driver answers, a trip changes, and before you leave.</p><p style="margin: 0; ${S(ios).sec}; color: ${MUTED}">Lock-screen notifications never show names or places.</p>`,
    A1: (ios) => ({ middle: '', buttons: `${primary(ios, 'Turn on notifications')}${gap(4)}${textBtn(ios, 'Not now')}` }),
    A2: (ios) => ({ middle: '', buttons: `${primary(ios, 'Turn on notifications')}${gap(4)}${textBtn(ios, 'Not now')}` }) },
};

// ---------- P: the page ----------
const page = (ios, key, { p = 'P1', s = 'S1', a = 'A2' } = {}) => {
  const st = STEPS[key], c = st[a](ios), bottom = ios ? 34 + 16 : 24 + 16, top = ios ? 54 + 16 : 24 + 16;
  if (p === 'P2') return frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}<div style="position: absolute; left: 24px; right: 24px; top: ${top}px">${progress(ios, s, st.step)}</div><div style="position: absolute; left: 32px; right: 32px; top: ${key === 'charter' ? (ios ? 130 : 110) : (ios ? 220 : 190)}px; display: flex; flex-direction: column; align-items: center; text-align: center">${tile(st.icon)}${gap(20)}<h1 style="margin: 0; ${S(ios).head}; color: ${NAVY}; text-wrap: balance">${st.head}</h1>${gap(12)}<div style="display: flex; flex-direction: column; align-items: center; gap: 8px">${st.body(ios)}</div>${c.middle ? `${gap(12)}${c.middle}` : ''}${gap(24)}<div style="align-self: stretch; display: flex; flex-direction: column">${c.buttons}</div></div>`);
  return frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}<div style="position: absolute; left: 24px; right: 24px; top: ${top}px; display: flex; flex-direction: column">${st.step ? progress(ios, s, st.step) : ''}${gap(s === 'S3' || !st.step ? 8 : 32)}${tile(st.icon)}${gap(20)}<h1 style="margin: 0; ${S(ios).head}; color: ${NAVY}">${st.head}</h1>${gap(12)}<div style="display: flex; flex-direction: column; gap: 8px">${st.body(ios)}</div>${c.middle ? `${gap(12)}${c.middle}` : ''}</div><div style="position: absolute; left: 24px; right: 24px; bottom: ${bottom}px; display: flex; flex-direction: column">${c.buttons}</div>`);
};
// ROUND 2 (same day, after S0-77): the student: "if they cant get in, dont make it a screen alone for it, jsut kick them back to the
// sign in page with an error in red, also for the terms and conditions make it a box ... once they press sign in and its good they
// will go a page with no 2 tabs, just one page with the terms and conditions in a widget box they can scroll into and a box under
// that where they tick and another box the im above 18 thing". One page: the terms in a scrolling box, two tick boxes, Continue.
const TERMS = [
  ['h', 'Community charter'],
  ['p', '1. CoUSJ is for sharing the cost of trips to and from USJ campuses, never for profit.'],
  ['p', '2. No cash changes hands in the car.'],
  ['p', '3. Respect everyone. Harassment leads to suspension.'],
  ['p', '4. Keep chats in the app.'],
  ['p', '5. Report problems from the trip page.'],
  ['p', "6. A driver's position is shown to booked passengers only during the trip."],
  ['h', 'Privacy notice'],
  ['p', 'We sign you in with your USJ Microsoft account and keep only what CoUSJ needs to run your trips. The notice says what we collect, why, for how long, and your rights.'],
];
const termsBox = (ios, h) => `<div role="region" aria-label="Terms and conditions" tabindex="0" style="position: relative; height: ${h}px; flex-shrink: 0; box-sizing: border-box; border-radius: 16px; border: 1px solid ${OUTLINE}; overflow: hidden"><div style="padding: 14px 20px 14px 16px; display: flex; flex-direction: column; gap: 8px"><span style="${S(ios).body}; font-weight: 600; color: ${INK}">Terms and conditions</span>${TERMS.map(([k, t]) => k === 'h' ? `<span style="${S(ios).sec}; font-weight: 600; color: ${NAVY}; margin-top: 4px">${t}</span>` : `<span style="${S(ios).sec}; color: ${INK}">${t}</span>`).join('')}</div><span aria-hidden="true" style="position: absolute; right: 5px; top: 10px; width: 4px; height: 64px; border-radius: 2px; background: rgba(27,27,33,0.28)"></span><span aria-hidden="true" style="position: absolute; left: 1px; right: 1px; bottom: 0; height: 40px; background: linear-gradient(rgba(255,255,255,0), #FFFFFF)"></span></div>`;
const termsPage = (ios, on = false) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}<div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 54 + 20 : 24 + 20}px; display: flex; flex-direction: column"><h1 style="margin: 0; ${S(ios).head}; color: ${NAVY}">Before you start</h1>${gap(6)}<p style="margin: 0; font-family: ${ios ? SFT : ROBOTO}; font-size: 12px; line-height: 16px; color: ${MUTED}">Please review the terms and conditions below before you continue.</p>${gap(16)}${termsBox(ios, ios ? 380 : 330)}${gap(8)}${check(ios, 'I accept the terms and conditions', on)}${check(ios, "I'm 18 or older", on)}</div><div style="position: absolute; left: 24px; right: 24px; bottom: ${ios ? 34 + 16 : 24 + 16}px; display: flex; flex-direction: column">${primary(ios, 'Continue', { off: !on })}${gap(4)}${textBtn(ios, 'Sign out')}</div>`);
// CHOSEN (same day, S0-78): the student kept the one page with three changes: "the red error will be not about the being 18" (the
// sign-in page's red box stays for non-USJ accounts only; an under-18 member cannot tick the box, and the way out is Sign out),
// "make the space between the boxes smaller a bit", and a more professional line under the title. Notifications are asked when
// they help (the first ride request or published trip).
// S0-141 options (Fri 16 Oct 2026): S0-124b made the faculty and the campus required, filled from the USJ account when it gives them,
// otherwise asked in first run. F1 on the same page (the terms box shorter), F2 a second short page "About you", skipped when known.
// CHOSEN (same day, S0-141): F2 (recommended). F1 stays below, unused.
const dd = (ios, lab, val, empty = false) => `<span role="button" style="position: relative; display: flex; align-items: center; gap: 12px; min-height: 52px; box-sizing: border-box; padding: 0 12px 0 16px; border: 1px solid ${OUTLINE}; border-radius: ${ios ? 12 : 4}px"><span style="position: absolute; left: 12px; top: -9px; padding: 0 4px; background: #FFFFFF; ${S(ios).cap}; font-weight: 400; color: ${MUTED}">${lab}</span><span style="flex-grow: 1; ${S(ios).body}; color: ${empty ? MUTED : INK}">${val}</span><i-con name="menu-down" size="24" color="${INK}"></i-con></span>`;
const termsPageF1 = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}<div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 54 + 20 : 24 + 20}px; display: flex; flex-direction: column"><h1 style="margin: 0; ${S(ios).head}; color: ${NAVY}">Before you start</h1>${gap(18)}${dd(ios, 'Faculty', 'Choose your faculty', true)}${gap(14)}${dd(ios, 'Campus', 'Choose your campus', true)}${gap(14)}${termsBox(ios, ios ? 250 : 200)}${gap(8)}${check(ios, 'I accept the terms and conditions')}${check(ios, "I'm 18 or older")}</div><div style="position: absolute; left: 24px; right: 24px; bottom: ${ios ? 34 + 16 : 24 + 16}px; display: flex; flex-direction: column">${primary(ios, 'Continue', { off: true })}${gap(4)}${textBtn(ios, 'Sign out')}</div>`);
const aboutPage = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}<div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 54 + 20 : 24 + 20}px; display: flex; flex-direction: column"><h1 style="margin: 0; ${S(ios).head}; color: ${NAVY}">About you</h1>${gap(24)}${dd(ios, 'Faculty', 'ESIB · Faculty of Engineering')}${gap(18)}${dd(ios, 'Campus', 'Choose your campus', true)}</div><div style="position: absolute; left: 24px; right: 24px; bottom: ${ios ? 34 + 16 : 24 + 16}px; display: flex; flex-direction: column">${primary(ios, 'Continue', { off: true })}</div>`);
const F_OPTS = [
  { key: 'F1', name: 'On the same page', phones: [['Android', termsPageF1(false)], ['iPhone', termsPageF1(true)]],
    says: `Faculty and Campus as two dropdowns at the top of "Before you start", the terms box shorter under them, the two tick boxes, Continue. Still one page; fuller.` },
  { key: 'F2', name: 'Chosen · a short second page, About you', chosen: true, phones: [['Android', aboutPage(false)], ['iPhone', aboutPage(true)]],
    says: `Your choice (S0-141). After "Before you start", a page "About you" with the two dropdowns and Continue. Whatever the USJ account already gave is filled in (here the faculty); if it gave both, the page is skipped. The terms page stays as you left it.` },
];
const topOnly = (inner, ios) => `<div style="height: ${ios ? 250 : 220}px; overflow: hidden; border-radius: ${ios ? 48 : 28}px ${ios ? 48 : 28}px 0 0">${inner}</div>`;

const P_OPTS = [
  { key: 'P1', name: 'Top-aligned, the button at the bottom', rec: true, draw: (ios) => page(ios, 'age', { p: 'P1' }),
    says: `Each step reads from the top: the progress, the step's icon tile (S0-52's white tile, navy glyph), the headline (Inter 28/36, navy, S0-59), the text; the answer sits at the bottom, in the thumb's reach and in the same place on all three steps, so the member can tap through without looking for it. The same structure fits the charter's six points without crowding.` },
  { key: 'P2', name: 'Centred, like the sign-in page', draw: (ios) => page(ios, 'age', { p: 'P2' }),
    says: `The sign-in page's layout (S0-75) carried on: the tile, the headline and the text centred in the upper middle, the buttons right under them. It flows straight on from sign-in, but the button moves from step to step (the charter is longer), and centred lists of points are harder to read.` },
];
const S_OPTS = [['S1', 'Three segments', 'A thin bar of three segments at the top, filled in navy as the member goes (read "Step 1 of 3").'], ['S2', '"Step 1 of 3"', 'The words only, small and grey at the top.'], ['S3', 'Nothing', 'No progress at all: three short steps, the member sees each one.']];
const A_OPTS = [
  { key: 'A1', name: 'A checkbox, then Continue', draw: (ios) => `<div style="display: flex; gap: 24px">${page(ios, 'age', { a: 'A1' })}${page(ios, 'charter', { a: 'A1' })}</div>`,
    says: `05 as written: tick "I confirm I am 18 or older." (or "I accept the community charter"), then Continue, which stays grey until the box is ticked; "I'm under 18" leads to "You can't use CoUSJ yet." and Sign out. Two taps per step, and the familiar legal pattern.` },
  { key: 'A2', name: 'One button that says it', rec: true, draw: (ios) => `<div style="display: flex; gap: 24px">${page(ios, 'age')}${page(ios, 'charter')}</div>`,
    says: `The button is the statement: "I'm 18 or older", "I accept the charter". One tap per step, nothing grey to puzzle over, and the record is the same (05: \`confirm_age_18\`, \`accept_legal_document\` with the text version). The charter's button also records the privacy notice as seen, and says so under it. The way out stays a navy text button ("I'm under 18").` },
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
const aRow = (o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · M05 and M06', o.draw(false))}${says(o.says, 560)}</div>`);
const sCard = cardBox(`<div style="display: flex; gap: 32px; align-items: flex-start">${S_OPTS.map(([k, n, t]) => `<div style="display: flex; flex-direction: column; gap: 12px; width: 360px">${keyHead({ key: k, name: n, rec: k === 'S1' })}${topOnly(page(false, 'charter', { s: k }), false)}${says(t, 360)}</div>`).join('')}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ first run</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 4 of 13 · Sign-in and onboarding · B: the first-run steps</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">One page before Home</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M05–M07, S0-59, S0-76): three steps after the first sign-in, 18 or over (M05), the community charter (M06) and notifications (M07); the Inter headline 28/36, no illustration, links and text buttons in navy. S0-77 chose two steps (the charter with the 18+ button, then notifications); your round 2 makes it one page (S0-78): the terms in a box you scroll, a tick box to accept them and a tick box for 18 or over, Continue, and Sign out; notifications are asked later, when they help. S0-77's drawing is kept in the S0-77 backup.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · S0-78 · S0-141</span></span>
</header>
${h2('1 · One page before Home', 'Your sketch: the terms in a box you scroll, a tick box to accept them, a tick box for 18 or over')}
${cardBox(`${keyHead({ key: 'T', name: 'Chosen · the terms box and two tick boxes', chosen: true })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android · nothing ticked yet', termsPage(false, false))}${col('iPhone · both ticked', termsPage(true, true))}${says(`After a good sign-in there is one page (S0-78), no steps and no progress bar: "Before you start", "Please review the terms and conditions below before you continue.", then the terms in an outlined box that scrolls on its own (radius 16; a thin scroll bar and a fade at the bottom show there is more): the community charter's points, then the privacy notice in short. Right under the box, closer together than in round 2, two tick boxes: "I accept the terms and conditions" and "I'm 18 or older", close together (rows 36 tall, each keeping a 48 dp touch area through its hit slop; your review). The line under the title is small, 12/16 grey (your review). Continue stays grey until both are ticked, then records the charter, the privacy notice and the 18+ attestation together (05: \`accept_legal_document\` ×2, \`confirm_age_18\`). An under-18 member cannot tick the box and leaves with Sign out: no page and no red error of its own (the sign-in page's red box stays for accounts that are not USJ accounts, S0-74). The box is a region a screen reader can enter, and its text grows with the phone's text size.`)}</div>`)}
${h2('2 · Faculty and campus (F)', 'Required since S0-124b')}
${F_OPTS.filter((o) => o.chosen).map((o) => cardBox(`${keyHead(o)}<div style="display: flex; gap: 32px; align-items: flex-start">${o.phones.map(([l, p]) => col(l, p)).join('')}${says(o.says)}</div>`)).join('\n')}
${h2('3 · Notifications, when they help', 'No longer a first-run page')}
${cardBox(says(`Your choice (S0-78): the notifications page (M07) leaves the first run. The question comes the first time the member sends a ride request or publishes a trip, the moment the phone's prompt makes sense: "Get told when Karim Haddad answers" (or, for a driver, "Get told when someone asks for a seat"), with "Turn on notifications" (the phone's own prompt) and "Not now" (never the prompt; the inbox still fills, 05). Drawn with those screens (M27, M21).`, 1500))}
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
