// Section 12, sub-section A: X1, the profile photo (M45) and the car (M46, M47) (Step 0, Fri 16 Oct 2026; section 11 locked by S0-128; the
// student chose the order A photo and cars, B price and Impact USJ, C ratings, D wallet, E comforts).
//   node make-board.mjs -> design/canvas-src/S12-Cars.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M45–M47; S0-124 Change photo in Edit profile; S0-124b the Car preset in Edit profile, shown to booked passengers;
// PLAN PRC-2 no free-text consumption; P4 the plate shown only to booked passengers). Open:
//   M how many cars: 05's My cars list (up to 3), or one car that the Car row opens directly.
//   F the car form: one page (05), or one question per step.
// CHOSEN (same day, S0-129): M1 and F1. The options generator is kept in the S0-129 backup (M2, F2 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TINT, ON_TINT, RED, SOFT, T, aStatus, iStatus } from '../list-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { frame } from '../phone-kit/kit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S12-Cars.src.html');
const H = Number(process.env.BOARD_H || 3460);   // the measured height (measure.sh S12-Cars 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#767680';
const push = (ios, title, inner, b = '') => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, title)}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 110 : 92}px; bottom: 0; overflow: hidden; display: flex; flex-direction: column">${inner}</div>${b}`);
const btn = (ios, t, bg, fg = '#FFFFFF') => `<span role="button" style="height: 52px; flex-shrink: 0; border-radius: 999px; background: ${bg}; color: ${fg}; display: flex; align-items: center; justify-content: center; ${T(ios).button}">${t}</span>`;
const bar = (ios, inner) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 12px 16px ${ios ? 34 : 24}px; background: #FFFFFF; border-top: 1px solid ${SOFT}">${inner}</div>`;
const dd = (ios, lab, val, icon = 'menu-down', sw = '') => `<span role="button" style="position: relative; flex-shrink: 0; display: flex; align-items: center; gap: 12px; min-height: 56px; box-sizing: border-box; padding: 0 12px 0 16px; border: 1px solid ${OUT}; border-radius: ${ios ? 12 : 4}px"><span style="position: absolute; left: 12px; top: -9px; padding: 0 4px; background: #FFFFFF; ${T(ios).cap}; color: ${MUTED}">${lab}</span>${sw}<span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${val}</span><i-con name="${icon}" size="24" color="${INK}"></i-con></span>`;
const swatch = `<span style="width: 20px; height: 20px; border-radius: 999px; background: #F4F4F4; box-shadow: inset 0 0 0 1px #C7C5D0"></span>`;
const carCard = (ios, t, sub, def = false) => `<div role="button" style="flex-shrink: 0; display: flex; align-items: center; gap: 14px; min-height: 64px; border-bottom: 1px solid ${SOFT}"><span style="width: 44px; height: 44px; border-radius: 12px; background: ${FILL}; display: flex; align-items: center; justify-content: center"><i-con name="car-side" size="26" color="${INK}"></i-con></span><span style="flex-grow: 1; display: flex; flex-direction: column"><span style="${T(ios).body}; color: ${INK}">${t}</span><span style="${T(ios).sec}; color: ${MUTED}">${sub}</span></span>${def ? `<span style="${T(ios).cap}; color: ${NAVY}; font-weight: 600">Default</span>` : ''}<i-con name="chevron-right" size="22" color="${MUTED}"></i-con></div>`;
const myCars = (ios) => push(ios, 'My cars', `<div style="height: 8px"></div>${carCard(ios, 'Kia Picanto 2019', 'White · B 123456', true)}${carCard(ios, 'Toyota Yaris 2015', 'Grey · M 482913')}<div role="button" style="display: flex; align-items: center; gap: 14px; min-height: 56px"><i-con name="plus" size="24" color="${NAVY}"></i-con><span style="${T(ios).secStrong}; color: ${NAVY}">Add a car</span></div><span style="${T(ios).sec}; color: ${MUTED}">Up to 3 cars. The default one fills in Offer a ride.</span>`);
const sw = (ios) => `<div style="display: flex; align-items: center; gap: 12px; min-height: 48px"><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">Default car</span><span style="width: 52px; height: 32px; border-radius: 999px; background: ${NAVY}; position: relative"><span style="position: absolute; right: 4px; top: 4px; width: 24px; height: 24px; border-radius: 999px; background: #FFFFFF"></span></span></div>`;
const form = (ios, title = 'Kia Picanto 2019') => push(ios, title, `<div style="display: flex; flex-direction: column; gap: 16px; padding-top: 8px">${dd(ios, 'Make and model', 'Kia Picanto', 'magnify')}${dd(ios, 'Year', '2019')}${dd(ios, 'Colour', 'White', 'menu-down', swatch)}${dd(ios, 'Plate', 'B 123456', 'pencil-outline')}<span style="margin-top: -10px; ${T(ios).cap}; color: ${MUTED}">Only your booked passengers see the plate.</span><span role="button" style="${T(ios).secStrong}; color: ${NAVY}">My model isn’t listed</span>${sw(ios)}</div>`, bar(ios, btn(ios, 'Save', NAVY)));
const step = (ios, n, q, inner) => push(ios, 'Your car', `<span style="padding: 8px 0; ${T(ios).sec}; color: ${MUTED}">Step ${n} of 4</span><span style="padding: 4px 0 16px; ${T(ios).name}; color: ${INK}">${q}</span>${inner}`, bar(ios, btn(ios, 'Next', NAVY)));
const opt = (ios, t, on = false) => `<div role="radio" style="flex-shrink: 0; display: flex; align-items: center; gap: 14px; min-height: 52px; border-bottom: 1px solid ${SOFT}"><span style="width: 20px; height: 20px; box-sizing: border-box; border-radius: 999px; border: 2px solid ${on ? NAVY : OUT}; display: flex; align-items: center; justify-content: center">${on ? `<span style="width: 10px; height: 10px; border-radius: 999px; background: ${NAVY}"></span>` : ''}</span><span style="${T(ios).body}; color: ${INK}">${t}</span></div>`;
const step1 = (ios) => step(ios, 1, 'What do you drive?', `${dd(ios, 'Search make or model', 'Kia Pic', 'magnify')}<div style="height: 8px"></div>${['Kia Picanto', 'Kia Picanto X-Line'].map((m, i) => opt(ios, m, i === 0)).join('')}`);
const step3 = (ios) => step(ios, 3, 'What colour is it?', `${[['White', '#F4F4F4'], ['Silver', '#C0C2C7'], ['Grey', '#6E7178'], ['Black', '#1D1D1F'], ['Red', '#B3261E']].map(([c, h], i) => `<div role="radio" style="flex-shrink: 0; display: flex; align-items: center; gap: 14px; min-height: 52px; border-bottom: 1px solid ${SOFT}"><span style="width: 24px; height: 24px; border-radius: 999px; background: ${h}; box-shadow: inset 0 0 0 1px #C7C5D0"></span><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${c}</span>${i === 0 ? `<i-con name="check" size="22" color="${NAVY}"></i-con>` : ''}</div>`).join('')}`);
const sheet = (ios, inner) => `<div style="position: absolute; inset: 0; background: rgba(17,26,85,0.32)"></div><div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 8px 16px ${ios ? 34 : 24}px; border-radius: 28px 28px 0 0; background: #FFFFFF; display: flex; flex-direction: column"><span style="align-self: center; width: 32px; height: 4px; border-radius: 2px; background: ${OUT}; opacity: 0.4; margin-bottom: 12px"></span>${inner}</div>`;
const photoRow = (ios, icon, t, c = INK) => `<div role="button" style="display: flex; align-items: center; gap: 16px; min-height: 56px"><i-con name="${icon}" size="24" color="${c}"></i-con><span style="${T(ios).body}; color: ${c}">${t}</span></div>`;
const photoSheet = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, 'Edit profile')}${sheet(ios, `<span style="padding: 4px 0 8px; ${T(ios).name}; color: ${INK}">Profile photo</span>${photoRow(ios, 'camera-outline', 'Take a photo')}${photoRow(ios, 'image-outline', 'Choose from your photos')}${photoRow(ios, 'delete-outline', 'Remove photo', RED)}<span style="padding-top: 8px; ${T(ios).sec}; color: ${MUTED}">A clear photo of your face helps your co-riders recognise you.</span>`)}`);

const M_OPTS = [
  { key: 'M1', name: 'Chosen · My cars, up to 3 (05)', chosen: true, phones: [['Android', myCars(false)], ['iPhone', myCars(true)]],
    says: `Your choice (S0-129). Edit profile's Car row (and Profile's My cars row) opens a list: each car with its colour and plate, the default one marked, "Add a car" (up to 3). For a student who borrows the family car some days.` },
  { key: 'M2', name: 'One car, opened directly', phones: [['Android', form(false)], ['iPhone', form(true)]],
    says: `Edit profile's Car row opens the form for your one car; Profile's "My cars" row goes. Change it when you change cars. One screen less; a second car could come later.` },
];
const F_OPTS = [
  { key: 'F1', name: 'Chosen · one page (05)', chosen: true, phones: [['Android', form(false)], ['iPhone', form(true)]],
    says: `Your choice (S0-129). Make and model (searchable), year, colour (named, with a swatch), plate, the Default car switch, Save; "My model isn't listed" opens a size and fuel picker. Tapping a car in My cars opens it; Add a car opens it empty.` },
  { key: 'F2', name: 'One question per step', phones: [['Android · 1', step1(false)], ['Android · 3', step3(false)]],
    says: `Four steps: the model, the year, the colour, the plate, each with Next. Simple to read; four screens for four fields.` },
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
const photoBox = cardBox(`${keyHead({ key: '✓', name: 'Already decided: the photo (M45)' })}<div style="display: flex; gap: 32px; align-items: flex-start">${col('Android', photoSheet(false))}${says(`Change photo (S0-124) opens this sheet: take a photo or choose one (the phone's picker, no permission on recent phones), a square crop, then the photo is resized and its location data removed before upload. Remove photo goes back to the initials.`)}</div>`);

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ photo and car</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 12 of 13 · Extras · A: photo and car (X1)</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Your photo and your car</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M45–M47; S0-124, S0-124b; P4): the photo from Edit profile, cropped square, location data removed; the car from Edit profile's Car row, picked from a list of models (never typed fuel figures), its colour and plate shown to booked passengers only. Chosen (S0-129): M1, up to 3 cars with a default; F1, the form on one page.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-129</span></span>
</header>
${h2('1 · How many cars (M)', 'Karim taps Car in Edit profile')}
${M_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · The car form (F)', 'Karim adds his car')}
${F_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('3 · The photo', 'For checking')}
${photoBox}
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
export { form as carForm };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
