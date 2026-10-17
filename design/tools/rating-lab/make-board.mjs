// Section 12, sub-section C: X4, rating a trip (M48) and Ratings & reliability (M49) (Step 0, Fri 16 Oct 2026; A by S0-129, B by S0-130).
//   node make-board.mjs -> design/canvas-src/S12-Ratings.src.html (static; <i-con> is resolved by canvas-build)
// Already decided (05 M48, M49; 03 §4.8 double-blind: hidden until both have rated or 7 days pass; S0-116 the wrap-up sheet has "Rate
// Karim"; S0-124 Ratings & reliability in Profile's Your rides; APP-CONCEPT §2 reliability counts only, nothing automatic). Open:
//   R where you rate: "Rate Karim" opens a page (05), or the stars sit in the wrap-up sheet itself.
//   S your ratings page: 05's full page, or the average, the tags and the counts in one box.
// CHOSEN after three rounds (same day, S0-131): R3 the full screen, T1 round icon tiles, Q2 the summary card, tiles and rows. Earlier
// rounds are kept in the S0-129 and S0-131 backups (R1, R2, R4, R5, S1, S2, T2, T3, Q1 stay below, unused).
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NAVY, INK, MUTED, BG, TEAL, TINT, ON_TINT, SOFT, T, aStatus, iStatus } from '../list-lab/make-board.mjs';
import * as F from '../form-lab/make-board.mjs';
import { frame } from '../phone-kit/kit.mjs';
import { passengerDay } from '../tripday-lab/make-board.mjs';
import { passengerWrap } from '../arrive-lab/make-board.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', '..', 'canvas-src', 'S12-Ratings.src.html');
const H = Number(process.env.BOARD_H || 2458);   // the measured height (measure.sh S12-Ratings 1840)
const W = 1840;
const FILL = '#EBECF2', OUT = '#767680', STAR = '#232C69';
const push = (ios, title, inner, b = '') => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}${F.topBar(ios, title)}<div style="position: absolute; left: 16px; right: 16px; top: ${ios ? 110 : 92}px; bottom: 0; overflow: hidden; display: flex; flex-direction: column">${inner}</div>${b}`);
const btn = (ios, t, bg, fg = '#FFFFFF') => `<span role="button" style="height: 52px; flex-shrink: 0; border-radius: 999px; background: ${bg}; color: ${fg}; display: flex; align-items: center; justify-content: center; ${T(ios).button}">${t}</span>`;
const bar = (ios, inner) => `<div style="position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; padding: 12px 16px ${ios ? 34 : 24}px; background: #FFFFFF; border-top: 1px solid ${SOFT}">${inner}</div>`;
const stars = (ios, n, px = 40) => `<div role="radiogroup" aria-label="Stars" style="display: flex; justify-content: center; gap: 8px">${[1, 2, 3, 4, 5].map((i) => `<span role="radio" aria-label="${i} star${i > 1 ? 's' : ''}" style="width: 48px; height: 48px; display: flex; align-items: center; justify-content: center"><i-con name="${i <= n ? 'star' : 'star-outline'}" size="${px}" color="${i <= n ? STAR : OUT}"></i-con></span>`).join('')}</div>`;
const tag = (ios, t, on) => `<span role="checkbox" style="height: 36px; box-sizing: border-box; padding: 0 14px; border-radius: ${ios ? 999 : 8}px; ${on ? `background: ${TINT}; color: ${ON_TINT}` : `border: 1px solid ${OUT}; color: ${INK}`}; display: flex; align-items: center; gap: 6px; ${T(ios).secStrong}">${on ? `<i-con name="check" size="18" color="${ON_TINT}"></i-con>` : ''}${t}</span>`;
const tags = (ios) => `<div style="display: flex; flex-wrap: wrap; gap: 8px; justify-content: center">${[['Punctual', true], ['Safe driving', true], ['Friendly', false], ['Clean car', false]].map(([t, on]) => tag(ios, t, on)).join('')}</div>`;
const hidden = (ios) => `<span style="${T(ios).sec}; color: ${MUTED}; text-align: center">Karim sees your rating only once he has rated you too.</span>`;
const ratePage = (ios) => push(ios, 'Rate your trip', `<div style="display: flex; flex-direction: column; align-items: center; gap: 18px; padding-top: 24px"><span style="${T(ios).name}; color: ${INK}; text-align: center">How was your trip with Karim Haddad?</span>${stars(ios, 4)}${tags(ios)}${hidden(ios)}</div>`, bar(ios, btn(ios, 'Send', NAVY)));
const scrim = `<div style="position: absolute; inset: 0; background: rgba(17,26,85,0.32)"></div>`;
const sheetIn = (ios, inner, minH = 0) => `${scrim}<div role="dialog" style="position: absolute; left: 0; right: 0; bottom: 0; min-height: ${minH}px; justify-content: center; box-sizing: border-box; padding: ${ios ? 22 : 24}px 20px ${ios ? 34 : 24}px; border-radius: ${ios ? 34 : 28}px ${ios ? 34 : 28}px 0 0; background: #FFFFFF; display: flex; flex-direction: column; gap: 10px">${inner}</div>`;
const inline = (ios) => passengerDay(ios, { overlay: sheetIn(ios, `${passengerWrap(ios)}<div style="height: 1px; background: ${SOFT}; margin: 6px 0"></div><span style="${T(ios).secStrong}; color: ${INK}; text-align: center">Rate Karim</span>${stars(ios, 4, 34)}${tags(ios)}${btn(ios, 'Done', NAVY)}`) });

const summary = (ios, s) => {
  const avg = `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 16px 0"><span style="font-family: ${T(ios).f}; font-size: 44px; line-height: 52px; font-weight: 600; color: ${INK}">4.8</span>${stars(ios, 5, 22).replace(/width: 48px; height: 48px/g, 'width: 26px; height: 26px')}<span style="${T(ios).sec}; color: ${MUTED}">12 ratings</span></div>`;
  const chips = `<div style="display: flex; flex-wrap: wrap; gap: 8px">${[['Punctual', 10], ['Friendly', 8], ['Safe driving', 6]].map(([t, n]) => `<span style="height: 32px; box-sizing: border-box; padding: 0 12px; border-radius: 999px; background: ${FILL}; display: flex; align-items: center; ${T(ios).sec}; color: ${INK}">${t} · ${n}</span>`).join('')}</div>`;
  const cnt = (t, n) => `<div style="display: flex; justify-content: space-between; min-height: 48px; align-items: center; border-bottom: 1px solid ${SOFT}"><span style="${T(ios).body}; color: ${INK}">${t}</span><span style="${T(ios).body}; color: ${INK}; font-variant-numeric: tabular-nums">${n}</span></div>`;
  const head = (t) => `<span style="padding: 18px 0 6px; ${T(ios).secStrong}; color: ${MUTED}">${t}</span>`;
  return s === 'S1'
    ? push(ios, 'Ratings & reliability', `${avg}${head('What people liked')}${chips}${head('Reliability')}${cnt('Late cancellations', '0')}${cnt('No-shows', '0')}${cnt('Late arrivals', '1')}<span style="padding-top: 10px; ${T(ios).sec}; color: ${MUTED}">Counts only: nothing happens automatically.</span>${head('To rate')}<div style="display: flex; align-items: center; justify-content: space-between; min-height: 52px"><span style="${T(ios).body}; color: ${INK}">Rana Nassar · Fri 9 Oct</span><span role="button" style="${T(ios).secStrong}; color: ${NAVY}">Rate</span></div>`)
    : push(ios, 'Ratings & reliability', `${avg}${chips}<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 20px; padding: 14px 8px; border-radius: 16px; background: ${FILL}">${[['0', 'late cancellations'], ['0', 'no-shows'], ['1', 'late arrival']].map(([n, t]) => `<span style="display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center"><span style="${T(ios).time}; color: ${INK}">${n}</span><span style="${T(ios).cap}; color: ${MUTED}">${t}</span></span>`).join('')}</div>`);
};

// round two (same day): the student, on R1/R2, "i dont like either's desing that much", then "show me all" of three directions
const av = (ios, px) => `<span aria-hidden="true" style="width: ${px}px; height: ${px}px; flex-shrink: 0; border-radius: 999px; background: ${TINT}; color: ${ON_TINT}; font-family: ${T(ios).f}; font-size: ${Math.round(px * 0.36)}px; font-weight: 500; display: flex; align-items: center; justify-content: center">KH</span>`;
const full = (ios) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}<span role="button" style="position: absolute; right: 20px; top: ${ios ? 64 : 36}px; ${T(ios).secStrong}; color: ${NAVY}">Skip</span><div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 150 : 120}px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center">${av(ios, 104)}<span style="margin-top: 8px; font-family: ${T(ios).f}; font-size: 24px; line-height: 30px; font-weight: 600; color: ${INK}">How was your ride with Karim?</span><span style="${T(ios).sec}; color: ${MUTED}">Mon 12 Oct · To CST 07:30</span><div style="height: 8px"></div>${stars(ios, 4, 44)}<div style="height: 8px"></div>${tags(ios)}</div>${bar(ios, btn(ios, 'Done', NAVY))}`);
const minimal = (ios) => passengerDay(ios, { overlay: sheetIn(ios, `<div style="display: flex; align-items: center; gap: 14px">${av(ios, 56)}<span style="display: flex; flex-direction: column"><span style="${T(ios).name}; color: ${INK}">Rate Karim Haddad</span><span style="${T(ios).sec}; color: ${MUTED}">Arrived at CST 07:52</span></span></div>${stars(ios, 0, 40)}<span role="button" style="align-self: center; padding: 6px; ${T(ios).secStrong}; color: ${NAVY}">Add a compliment</span>`, ios ? 320 : 336) });
const thumb = (ios, icon, t) => `<span role="button" style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 18px 0; border-radius: 20px; border: 1px solid ${OUT}"><i-con name="${icon}" size="36" color="${INK}"></i-con><span style="${T(ios).secStrong}; color: ${INK}">${t}</span></span>`;
const thumbs = (ios) => passengerDay(ios, { overlay: sheetIn(ios, `<div style="display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center">${av(ios, 56)}<span style="${T(ios).name}; color: ${INK}">How was your ride with Karim?</span></div><div style="display: flex; gap: 12px; padding-top: 8px">${thumb(ios, 'thumb-up-outline', 'Good')}${thumb(ios, 'thumb-down-outline', 'Not good')}</div><span role="button" style="align-self: center; padding: 6px; ${T(ios).secStrong}; color: ${NAVY}">Skip</span>`, ios ? 320 : 336) });
// round three (same day): "i liked the full screen , but not so much that.. and dont like this layout eiterh" (the tag chips, and S2's page)
const COMP = [['clock-check-outline', 'Punctual', true], ['steering', 'Safe driving', true], ['emoticon-happy-outline', 'Friendly', false], ['car-wash', 'Clean car', false]];
const tile = (ios, [icon, t, on], n = '') => `<span role="checkbox" style="display: flex; flex-direction: column; align-items: center; gap: 8px; width: 72px"><span style="position: relative; width: 60px; height: 60px; border-radius: 999px; background: ${on ? NAVY : FILL}; display: flex; align-items: center; justify-content: center"><i-con name="${icon}" size="28" color="${on ? '#FFFFFF' : INK}"></i-con></span><span style="${T(ios).cap}; color: ${INK}; text-align: center">${t}${n ? `<br><span style="color: ${MUTED}">${n}</span>` : ''}</span></span>`;
const tilesT = (ios) => `<span style="${T(ios).secStrong}; color: ${MUTED}">What went well?</span><div style="display: flex; justify-content: space-between; width: 100%">${COMP.map((c) => tile(ios, c)).join('')}</div>`;
const listT = (ios) => `<div style="width: 100%; display: flex; flex-direction: column; text-align: left">${COMP.map(([, t, on]) => `<div role="checkbox" style="display: flex; align-items: center; min-height: 48px; border-bottom: 1px solid ${SOFT}"><span style="flex-grow: 1; ${T(ios).body}; color: ${INK}">${t}</span>${on ? `<i-con name="check" size="22" color="${NAVY}"></i-con>` : ''}</div>`).join('')}</div>`;
const fullT = (ios, mode) => frame(ios, `<div style="position: absolute; inset: 0; background: #FFFFFF"></div>${ios ? iStatus : aStatus}<span role="button" style="position: absolute; right: 20px; top: ${ios ? 64 : 36}px; ${T(ios).secStrong}; color: ${NAVY}">Skip</span><div style="position: absolute; left: 24px; right: 24px; top: ${ios ? 130 : 100}px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center">${av(ios, 96)}<span style="margin-top: 6px; font-family: ${T(ios).f}; font-size: 24px; line-height: 30px; font-weight: 600; color: ${INK}">How was your ride with Karim?</span><span style="${T(ios).sec}; color: ${MUTED}">Mon 12 Oct · To CST 07:30</span>${stars(ios, 4, 44)}<div style="height: 10px"></div>${mode === 'T1' ? tilesT(ios) : mode === 'T2' ? listT(ios) : ''}</div>${bar(ios, btn(ios, 'Done', NAVY))}`);
const T_OPTS = [
  { key: 'T1', name: 'Chosen · the full screen with round icon tiles', chosen: true, phones: [['Android', fullT(false, 'T1')], ['iPhone', fullT(true, 'T1')]],
    says: `Your choice (S0-131), after "i liked the full screen , but not so much that": R3's full screen (Karim's photo, the question, the trip, big stars, Done or Skip) with "What went well?" and four round tiles with an icon and a word, filled navy when picked, like Uber's compliments. Bigger targets, no pills.` },
  { key: 'T2', name: 'A short checklist', phones: [['Android', fullT(false, 'T2')], ['iPhone', fullT(true, 'T2')]],
    says: `The four as plain rows with a check when picked. Calm and aligned; more like a form.` },
  { key: 'T3', name: 'Stars only', phones: [['Android', fullT(false, 'T3')], ['iPhone', fullT(true, 'T3')]],
    says: `No tags at all: the photo, the question, the stars, Done. The simplest; profiles show only the average.` },
];
const qRow = (ios, a, b) => `<div style="display: flex; align-items: center; justify-content: space-between; min-height: 52px; border-bottom: 1px solid ${SOFT}"><span style="${T(ios).body}; color: ${INK}">${a}</span><span style="${T(ios).body}; color: ${INK}; font-variant-numeric: tabular-nums">${b}</span></div>`;
const qHead = (ios, t) => `<span style="padding: 18px 0 4px; ${T(ios).secStrong}; color: ${MUTED}">${t}</span>`;
const qList = (ios) => push(ios, 'Ratings & reliability', `<div style="display: flex; align-items: center; gap: 12px; min-height: 64px; border-bottom: 1px solid ${SOFT}"><i-con name="star" size="28" color="${STAR}"></i-con><span style="flex-grow: 1; ${T(ios).name}; color: ${INK}">4.8</span><span style="${T(ios).sec}; color: ${MUTED}">12 ratings</span></div>${qHead(ios, 'What went well')}${qRow(ios, 'Punctual', '10')}${qRow(ios, 'Friendly', '8')}${qRow(ios, 'Safe driving', '6')}${qHead(ios, 'Reliability')}${qRow(ios, 'Late cancellations', '0')}${qRow(ios, 'No-shows', '0')}${qRow(ios, 'Late arrivals', '1')}`);
const qCard = (ios) => push(ios, 'Ratings & reliability', `<div style="display: flex; align-items: center; gap: 16px; padding: 16px; border-radius: 20px; background: ${FILL}"><span style="font-family: ${T(ios).f}; font-size: 40px; line-height: 44px; font-weight: 600; color: ${INK}">4.8</span><span style="display: flex; flex-direction: column; gap: 2px">${stars(ios, 5, 18).replace(/width: 48px; height: 48px/g, 'width: 20px; height: 20px').replace('justify-content: center; gap: 8px', 'gap: 2px')}<span style="${T(ios).sec}; color: ${MUTED}">12 ratings</span></span></div>${qHead(ios, 'What went well')}<div style="display: flex; justify-content: space-between; padding-top: 6px">${[['clock-check-outline', 'Punctual', false], ['emoticon-happy-outline', 'Friendly', false], ['steering', 'Safe driving', false], ['car-wash', 'Clean car', false]].map((c, i) => tile(ios, c, ['10', '8', '6', '3'][i])).join('')}</div>${qHead(ios, 'Reliability')}${qRow(ios, 'Late cancellations', '0')}${qRow(ios, 'No-shows', '0')}${qRow(ios, 'Late arrivals', '1')}`);
const Q_OPTS = [
  { key: 'Q1', name: 'A plain list', phones: [['Android', qList(false)], ['iPhone', qList(true)]],
    says: `Like Settings: the average with a star and the count on one row, then "What went well" and "Reliability" as rows with their numbers on the right. Everything aligned in one column.` },
  { key: 'Q2', name: 'Chosen · a summary card, tiles, then rows', chosen: true, phones: [['Android', qCard(false)], ['iPhone', qCard(true)]],
    says: `Your choice (S0-131). A grey card with the average and its stars side by side, the compliments as the same round tiles as the rating screen (with their counts), then Reliability as rows. Matches the rating moment.` },
];
const R_OPTS_2 = [
  { key: 'R3', name: 'Chosen · a full screen, like Uber or Bolt', chosen: true, phones: [['Android', full(false)], ['iPhone', full(true)]],
    says: `Right after arrival: Karim's photo large, "How was your ride with Karim?", the trip, five big stars; the tags appear once a star is tapped; Done, or Skip at the top. The moment feels like a moment, the way taxi apps do it.` },
  { key: 'R4', name: 'A minimal sheet', phones: [['Android', minimal(false)], ['iPhone', minimal(true)]],
    says: `A small sheet over the map: the photo, "Rate Karim Haddad", five stars; tapping a star sends it. Tags only behind "Add a compliment". The quickest; fewer compliments given.` },
  { key: 'R5', name: 'Thumbs up or down', phones: [['Android', thumbs(false)], ['iPhone', thumbs(true)]],
    says: `No stars: Good or Not good. Good then offers the tags; Not good offers to tell a moderator privately (M62). Simplest to answer; profiles would show "96% good" instead of an average (03 §4.8 changes).` },
];
const R_OPTS = [
  { key: 'R1', name: '"Rate Karim" opens a page (05)', phones: [['Android', ratePage(false)], ['iPhone', ratePage(true)]],
    says: `The wrap-up's "Rate Karim" button (S0-116) opens a page: the question, five stars, the tags (only positive ones), the hidden-until-both line, Send. Also reachable from the notification for 7 days.` },
  { key: 'R2', name: 'Stars in the wrap-up sheet', rec: true, phones: [['Android', inline(false)], ['iPhone', inline(true)]],
    says: `The stars sit right in the wrap-up sheet under "Arrived at CST": one tap to rate, the tags appear after a star is tapped, Done closes. No extra page at the moment people are most likely to rate. Missed it? The notification opens the same stars for 7 days.` },
];
const S_OPTS = [
  { key: 'S1', name: '05’s full page',
    phones: [['Android', summary(false, 'S1')], ['iPhone', summary(true, 'S1')]],
    says: `The average with its count, what people liked, then Reliability with its three counts and 05's "Counts only" line, then the ratings still to give. Everything, in sections.` },
  { key: 'S2', name: 'Chosen · average, tags, the counts in one box', chosen: true,
    phones: [['Android', summary(false, 'S2')], ['iPhone', summary(true, 'S2')]],
    says: `Chosen (S0-131; no preference given, so the recommended one). The average large with its stars and count, the tags as chips, and the three reliability counts side by side in one grey box. Ratings still to give show on Home's attention strip (S0-87), not here. Shorter.` },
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

const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>CoUSJ ratings</title>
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
<p style="margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: ${NAVY}">Section 12 of 13 · Extras · C: ratings (X4)</p>
<h1 style="margin: 0; font-size: 44px; line-height: 50px; font-weight: 800; letter-spacing: -1.2px; color: ${NAVY}">Rating a trip</h1>
<p style="margin: 0; max-width: 1240px; font-size: 17px; line-height: 26px; color: ${MUTED}">Already decided (05 M48, M49; 03 §4.8; S0-116, S0-124): both sides rate with five stars and positive tags; a rating stays hidden until the other side has rated too or 7 days pass; the average shows after 3 ratings; reliability is counted, never acted on automatically; ratings live in Profile's Your rides. Chosen after three rounds (S0-131): the rating moment as a full screen with round compliment tiles; your ratings page as a summary card, the same tiles, then rows.</p>
</div>
<span style="display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px 0 12px; border-radius: 999px; background: #FFFFFF; color: ${NAVY}; font-size: 14px; font-weight: 600; box-shadow: 0px 2px 8px 0px rgba(17,26,85,0.08); white-space: nowrap; flex-shrink: 0"><i-con name="check-circle-outline" size="18" color="${NAVY}"></i-con><span>Chosen · Fri 16 Oct 2026 · S0-131</span></span>
</header>
${h2('1 · The rating moment', 'Maya has just arrived at CST')}
${T_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
${h2('2 · Your ratings page', 'Maya opens Ratings & reliability')}
${Q_OPTS.filter((o) => o.chosen).map(optRow).join('\n')}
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
export { inline as rateInline, summary as ratingsPage };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(SRC, body);
  console.log('wrote', SRC);
}
