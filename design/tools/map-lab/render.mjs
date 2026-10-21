// CoUSJ map-lab renderer.
// Usage:
//   node render.mjs                      -> renders the default job list (A, B, C, D, B-close, D-close) into out/
//   node render.mjs D D-close            -> renders only those jobs
//   node render.mjs drafts               -> renders every layout-draft map into ../../drafts/maps/
//   node render.mjs s2                   -> renders the section-2 set (S2_JOBS: zooms, campuses, live car, marker sheet)
//   node render.mjs home-a-full m23-half -> renders single draft jobs by id (s2-* ids too)
//   node render.mjs --job '{"variant":"D","view":"close","zoom":15.5,"w":390,"h":300,"out":"out/x.png"}'
// Job fields (all optional): variant (D), view (overview|close), zoom, w, h, dpr (2),
//   padTop, padBottom, padLeft, padRight (CSS px), chips / markers (comma list of start,pickup,stop,campus or "none"),
//   routes ("main" | "results" | "none"), scrim (false), attrib (false), out (relative to this folder, or absolute),
//   pickupMark (pin | ring), chipText ({id: [[text, bold?]]}), avoid ("x0,y0,x1,y1;...") - see page.html.
//   Added Fri 2 Oct 2026: center ("lng,lat" | "pickup+campus" | "CSM+CSH+CIS"), campuses ("all" | "CSM,CST"), fit (keys),
//   live (metres from the pickup along the route, or "lng,lat,bearing"), liveChip ([[text, bold?]]), sheet ([{k,x,y,...}]),
//   attribBottom (px), edgeGuard (bool) - see page.html. Campus data: ../../../docs/design/campuses.json (served as /campuses.json).
//   Added Fri 2 Oct 2026 (section 2 review): passed (bool: the driven part of the route grey, with live), cluster (bool: campus
//   clusters, the proposed OQ-UI-11 default); the attribution is drawn at 12/16 on its plate, inset 8 px (page.html).
//   Section 2 round 2, Fri 2 Oct 2026 (S0-45..S0-47): variant D has the darker POI / transit / water label colours
//   (tokens v1.5); every chip is a canvas image in Roboto 500 / 700, which page.html loads from Google Fonts (network
//   needed; a job fails with "fatal" if Roboto did not load); each job's line reports chipFont (faces loaded, the chip
//   images made, one per distinct text); cluster is the settled campus behaviour (S0-47).
//   Round 2 review (same day): the attribution line is Roboto 400 too; chip ids carry the scale suffix "@1x<dpr>", the
//   campus chip id its text and the cluster chip id the member mask (07 §6.4); the campus and cluster chips are drawn
//   before the campus source is added (the Supercluster of @maplibre/geojson-vt, served as /geojson-vt.js), and each job's info reports
//   predraw and lateImages (images the fallback had to draw; expected none); 'drafts' now also renders the four draft
//   PNGs the boards use that had no job here (map2-half, map3-block, home-a-full-v2, home-c-card-144: their
//   parameters are the --job commands that made them on 2 Oct 2026, 09:12-09:16).
//   Labels pass everywhere, Fri 2 Oct 2026 (S0-45, 07 OQ-UI-22 settled): variant D's POI, transit and street names are
//   one step darker, the tokens v1.6 values (#61656D, #52677E, #525761; the water names stay #3D5975), in every s2 and
//   drafts render.
//   MapLibre 6.4.1, Wed 21 Oct 2026 (GHSA-jrc7-96c5-q579, Dependabot #13): GL JS is an ES module (page.html imports
//   /lib/maplibre-gl.mjs, served as text/javascript), the clusters come from @maplibre/geojson-vt, the missing-image
//   fallback is a resolver, and zoomLevelsToOverscale stays off (6.0 turned it on, which changes street and POI labels at
//   zoom 15 and above). Every job renders as with 4.7.1.
// Base styles are cached in styles/<base>.base.json (fetched from tiles.openfreemap.org if missing).
// Overrides live in styles/variants.mjs. Route + pins live in route.geojson (see prep-route.mjs).
// Marker glyphs are Material Design Icons paths from @mdi/js, drawn on canvas in page.html.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { mdiCar, mdiAccount, mdiSchool, mdiAccountClockOutline } from '@mdi/js';
import { VARIANTS, buildStyle } from './styles/variants.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const UA = 'CoUSJ-design-prototype/0.1 (student competition)';
const GLYPHS = { car: mdiCar, person: mdiAccount, school: mdiSchool, accountClock: mdiAccountClockOutline };
const CAMPUSES_FILE = path.resolve(ROOT, '../../../docs/design/campuses.json');

// legacy comparison renders (390 x 460): bottom 30% padded for a sheet, wash + attribution on, as before
const legacy = (h = 460) => ({ padTop: 56, padLeft: 40, padRight: 92, padBottom: Math.round(h * 0.30) + 24, scrim: true, attrib: true, chips: 'pickup,campus' });
const DEFAULT_JOBS = [
  { id: 'A', variant: 'A', view: 'overview', ...legacy() },
  { id: 'B', variant: 'B', view: 'overview', ...legacy() },
  { id: 'C', variant: 'C', view: 'overview', ...legacy() },
  { id: 'D', variant: 'D', view: 'overview', ...legacy() },
  { id: 'B-close', variant: 'B', view: 'close', zoom: 16, padBottom: 138, scrim: true, attrib: true, markers: 'pickup,stop,campus', chips: 'pickup,campus' },
  { id: 'D-close', variant: 'D', view: 'close', zoom: 16, padBottom: 138, scrim: true, attrib: true, markers: 'pickup,stop,campus', chips: 'pickup,campus' },
];

// layout-draft maps (variant D, Android 360-wide frames)
const DRAFTS = '../../drafts/maps/';
const DRAFT_JOBS = [
  { id: 'home-c-card', w: 328, h: 176, view: 'overview', padTop: 24, padBottom: 24, padLeft: 24, padRight: 24, chips: 'pickup,campus' },
  { id: 'home-a-full', w: 360, h: 800, view: 'overview', padTop: 120, padBottom: 420, padLeft: 40, padRight: 40, chips: 'start,pickup,campus' },
  { id: 'm26-peek', w: 360, h: 800, view: 'overview', padTop: 100, padBottom: 300, padLeft: 36, padRight: 72, chips: 'start,pickup,campus' },
  { id: 'm26-half', w: 360, h: 800, view: 'overview', padTop: 90, padBottom: 500, padLeft: 36, padRight: 72, chips: 'pickup,campus' },
  { id: 'm26-block', w: 360, h: 300, view: 'overview', padTop: 60, padBottom: 24, padLeft: 24, padRight: 24, chips: 'start,pickup,campus' },
  { id: 'm23-half', w: 360, h: 800, view: 'overview', routes: 'results', padTop: 100, padBottom: 470, padLeft: 30, padRight: 30 },
  { id: 'pin-close', w: 360, h: 800, view: 'close', zoom: 16.5, padBottom: 360, markers: 'pickup', chips: 'none' },
  // Map1 group (3-height sheet): pickup drawn as the stop-list node "1"; chips kept off the app chrome via avoid rects
  // (status band + ribbon, back button / search pill, map-control column, attribution plate, sheet)
  { id: 'map1-peek', w: 360, h: 800, view: 'overview', padTop: 140, padBottom: 370, padLeft: 36, padRight: 76, pickupMark: 'ring', chips: 'start,pickup,campus',
    avoid: '0,0,360,56;8,56,64,112;296,318,352,482;4,438,204,482;0,486,360,800' },
  { id: 'map1-half', w: 360, h: 800, view: 'overview', padTop: 96, padBottom: 560, padLeft: 36, padRight: 76, pickupMark: 'ring', chips: 'start,pickup,campus',
    avoid: '0,0,360,56;8,56,64,112;296,128,352,292;4,248,204,292;0,296,360,800' },
  { id: 'map1-full', w: 360, h: 800, view: 'close', zoom: 10, padLeft: 120, padRight: 0, padTop: 0, padBottom: 500, pickupMark: 'ring', chips: 'start,pickup',
    avoid: '0,0,360,56;8,56,64,112;4,124,204,168;0,172,360,800' },
  { id: 'map1-results', w: 360, h: 800, view: 'overview', routes: 'results', padTop: 124, padBottom: 480, padLeft: 30, padRight: 76,
    chipText: { start: [['Pickup ≈ '], ['07:41', 1]], 'start-alt-1': [['Pickup ≈ '], ['07:24', 1]], 'start-alt-2': [['Pickup ≈ '], ['07:50', 1]] },
    avoid: '0,0,360,116;296,210,352,374;4,330,204,374;0,378,360,800' },
  // the four draft maps the boards use (assets.d HomeAB, HomeC, Map23) that were rendered with --job on 2 Oct 2026
  // (09:12-09:16) and had no entry here until the section 2 round 2 review; the parameters are those commands'
  { id: 'map2-half', w: 360, h: 800, view: 'overview', padTop: 72, padBottom: 556, padLeft: 36, padRight: 72, chips: 'pickup,campus' },
  { id: 'map3-block', w: 360, h: 222, view: 'overview', padTop: 28, padBottom: 56, padLeft: 24, padRight: 72, chips: 'start,pickup,campus' },
  { id: 'home-a-full-v2', w: 360, h: 800, view: 'overview', padTop: 128, padBottom: 490, padLeft: 72, padRight: 40, chips: 'start,pickup,campus' },
  { id: 'home-c-card-144', w: 328, h: 144, view: 'overview', padTop: 30, padBottom: 20, padLeft: 140, padRight: 24, chips: 'pickup,campus' },
].map(j => ({ variant: 'D', dpr: 2, out: DRAFTS + j.id + '.png', ...j }));

// section 2 (Fri 2 Oct 2026, S0-21 / S0-30 / S0-43): the 07 §6.6 zoom set, the campus overviews, the live car, the marker sheet.
// All: variant D, dpr 2, attribution on, edgeGuard (no label is cut by the frame edge), base labels dropped under the attribution plate.
const ALL4 = 'start,pickup,stop,campus';
// the attribution plate (12/16 text, 2/6 padding, inset 8 px from the right and bottom; section 2 review): base labels under it are dropped
const plate = (w, h) => (w - 330) + ',' + (h - 30) + ',' + w + ',' + h;
const S2_JOBS = [
  // the real main route at fixed zooms (360 x 640); z12 cannot hold all four markers in 360 px (stop to departure = 455 px),
  // so it frames pickup, stop 2 and the campus, with the route leaving towards the departure at the top right
  { id: 's2-z12', w: 360, h: 640, view: 'close', zoom: 12, center: '35.5594,33.8881', chips: ALL4, avoid: plate(360, 640) },
  // also keeps base labels off the 24 dp status band and the 48 dp back button that the Colour board's M26 phone draws
  // over this render (placed at frame top -48, so the attribution sits 8 dp above that phone's sheet)
  { id: 's2-z14', w: 360, h: 640, view: 'close', zoom: 14, center: 'pickup', chips: ALL4, avoid: plate(360, 640) + ';0,48,360,72;16,80,64,128' },
  { id: 's2-z16', w: 360, h: 640, view: 'close', zoom: 16, center: '35.5651,33.8642', chips: ALL4, avoid: plate(360, 640) },
  // Home overview (S0-31): Greater Beirut + Metn campuses; header (top 110) and "Where to?" card (bottom 300) kept calm,
  // the attribution lifted to sit just above the card
  // the three Rue de Damas pins overlap at this zoom, so they are drawn as one cluster (cluster: true; proposed as the
  // OQ-UI-11 default, settled by S0-47 on Fri 2 Oct 2026)
  { id: 's2-home-beirut', w: 360, h: 800, view: 'overview', routes: 'none', campuses: 'all', fit: 'CSM,CFDSS,CST,CSH,CIS', cluster: true,
    padTop: 160, padBottom: 316, padLeft: 40, padRight: 60, attribBottom: 300, edgeGuard: true,
    avoid: '0,0,360,110;0,500,360,800;30,470,360,500' },
  // welcome (M02) options W1 and W3 (not chosen, S0-59; kept for the record), section 2 sub-section "welcome visual" (Fri 9 Oct 2026; S0-49 (6)): the top 426 dp of a 360 x 800
  // screen, under the status bar (the panel starts at 406, the credit ends 4 above it); the Beirut campuses, then all nine; no route, no chips of ours
  { id: 'welcome-beirut', w: 360, h: 426, view: 'overview', routes: 'none', campuses: 'all', fit: 'CSM,CFDSS,CST,CSH,CIS', cluster: true,
    padTop: 76, padBottom: 64, padLeft: 44, padRight: 60, edgeGuard: true, attribBottom: 24, avoid: '0,0,360,48;30,372,360,402' },
  { id: 'welcome-lebanon', w: 360, h: 426, view: 'overview', routes: 'none', campuses: 'all', cluster: true,
    padTop: 64, padBottom: 60, padLeft: 44, padRight: 44, edgeGuard: true, attribBottom: 24, avoid: '0,0,360,48;30,372,360,402' },
  // W2, chosen (S0-59): the Beirut campuses full screen above the white sheet that starts 414 dp down; the credit ends 12 dp above it
  { id: 'welcome-full', w: 360, h: 800, view: 'overview', routes: 'none', campuses: 'all', fit: 'CSM,CFDSS,CST,CSH,CIS', cluster: true,
    padTop: 76, padBottom: 420, padLeft: 44, padRight: 60, edgeGuard: true, attribBottom: 390, avoid: '0,0,360,48;0,414,360,800;30,380,360,410' },
  // all nine campuses (S0-30)
  { id: 's2-lebanon', w: 360, h: 800, view: 'overview', routes: 'none', campuses: 'all', cluster: true, padTop: 70, padBottom: 40, padLeft: 40, padRight: 40,
    edgeGuard: true, avoid: plate(360, 800) },
  // the three Rue de Damas campuses (~300 m apart); the clustered source of S0-47 (z15.5 is above clusterMaxZoom 14, so the
  // cluster has split into its three pins here)
  { id: 's2-damas', w: 360, h: 400, view: 'close', zoom: 15.5, routes: 'none', campuses: 'CSM,CSH,CIS', center: 'CSM+CSH+CIS', edgeGuard: true, cluster: true,
    avoid: plate(360, 400) },
  // X2 live car approaching my pickup (170 m before it along the route, on the last leg, rotated to the route bearing);
  // the driven part of the route grey (passed); the chip uses the short name (S0-34: "Karim H.")
  { id: 's2-live', w: 360, h: 400, view: 'close', zoom: 16, live: -170, passed: true, center: 'live+pickup', markers: 'pickup', chips: 'none',
    liveChip: [['Karim H. · '], ['3 min', 1]], avoid: plate(360, 400) },
  // the marker set at z17 on a calm patch of Bekaa farmland (two thin roads fall in the gaps), left to right
  { id: 's2-markers', w: 720, h: 360, view: 'close', zoom: 17, routes: 'none', center: '35.959839,33.8300', avoid: plate(720, 360),
    sheet: [{ k: 'start', x: 56, y: 172 }, { k: 'pickup', x: 124, y: 196 }, { k: 'stop', x: 190, y: 172 },
            { k: 'request', x: 252, y: 196, chip: [['07:40', 1]] }, { k: 'campus', x: 378, y: 196, label: 'CST Mar Roukoz' },
            { k: 'live', x: 548, y: 172, bearing: 0 }, { k: 'live', x: 612, y: 172, bearing: 45 }] },
  // section 3 B (Sat 10 Oct 2026): the S3-MapSheet board's M26 map, s2-z14's view made taller (360 x 1000, the pickup at its centre)
  // with no baked attribution: the board pans it so the pickup sits in the part the sheet leaves uncovered (05 §4.9) and draws
  // the attribution as text above the sheet
  { id: 's3-m26-tall', w: 360, h: 1000, view: 'close', zoom: 14, center: 'pickup', chips: ALL4, attrib: false },
].map(j => ({ variant: 'D', dpr: 2, attrib: true, edgeGuard: true, out: DRAFTS + j.id + '.png', ...j }));

async function baseStyle(name) {
  const f = path.join(ROOT, 'styles', name + '.base.json');
  if (!fs.existsSync(f)) {
    const r = await fetch('https://tiles.openfreemap.org/styles/' + name, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error('style fetch ' + name + ' ' + r.status);
    fs.writeFileSync(f, await r.text());
  }
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

function startServer() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/json' };
  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://x');
      let m;
      if ((m = u.pathname.match(/^\/style\/(\w+)\.json$/))) {
        const v = VARIANTS[m[1]];
        const s = buildStyle(m[1], await baseStyle(v.base));
        fs.writeFileSync(path.join(ROOT, 'styles', 'built-' + m[1] + '.json'), JSON.stringify(s));
        res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(s));
      }
      if ((m = u.pathname.match(/^\/variant\/(\w+)\.json$/))) {
        const v = VARIANTS[m[1]];
        res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ name: v.name, base: v.base, overlay: v.overlay }));
      }
      if (u.pathname === '/glyphs.json') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(GLYPHS)); }
      if (u.pathname === '/geojson-vt.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(fs.readFileSync(path.join(ROOT, 'node_modules/@maplibre/geojson-vt/dist/geojson-vt.js'))); }
      if (u.pathname === '/campuses.json') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(fs.readFileSync(CAMPUSES_FILE)); }
      let file = u.pathname === '/' ? '/page.html' : u.pathname;
      if (file.startsWith('/lib/')) file = '/node_modules/maplibre-gl/dist/' + file.slice(5);
      const fp = path.join(ROOT, file);
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'content-type': types[path.extname(fp)] || 'application/octet-stream' });
      fs.createReadStream(fp).pipe(res);
    } catch (e) { res.writeHead(500); res.end(String(e.stack || e)); }
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

function parseJobs(argv) {
  const jobs = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--job') { const j = JSON.parse(argv[++i]); j.id = j.id || ((j.variant || 'D') + '-' + (j.view || 'overview')); jobs.push(j); }
    else if (argv[i] === 'drafts') jobs.push(...DRAFT_JOBS);
    else if (argv[i] === 's2') jobs.push(...S2_JOBS);
    else { const j = [...DEFAULT_JOBS, ...DRAFT_JOBS, ...S2_JOBS].find(d => d.id === argv[i]); if (!j) throw new Error('unknown job ' + argv[i]); jobs.push(j); }
  }
  return jobs.length ? jobs : DEFAULT_JOBS;
}

function queryOf(j) {
  const q = { variant: j.variant || 'D', view: j.view || 'overview', dpr: String(j.dpr || 2) };
  for (const k of ['zoom', 'padTop', 'padBottom', 'padLeft', 'padRight', 'chips', 'markers', 'routes']) if (j[k] !== undefined) q[k] = String(j[k]);
  for (const k of ['pickupMark', 'avoid']) if (j[k] !== undefined) q[k] = String(j[k]);
  if (j.chipText !== undefined) q.chipText = typeof j.chipText === 'string' ? j.chipText : JSON.stringify(j.chipText);
  for (const k of ['center', 'campuses', 'fit', 'live', 'attribBottom', 'startArea', 'probe', 'dashed']) if (j[k] !== undefined) q[k] = String(j[k]);
  for (const k of ['liveChip', 'sheet']) if (j[k] !== undefined) q[k] = typeof j[k] === 'string' ? j[k] : JSON.stringify(j[k]);
  if (j.edgeGuard) q.edgeGuard = '1';
  if (j.passed) q.passed = '1';
  if (j.cluster) q.cluster = '1';
  q.scrim = j.scrim ? '1' : '0';
  q.attrib = j.attrib ? '1' : '0';
  return new URLSearchParams(q);
}

const pngSize = f => { const b = fs.readFileSync(f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

const jobs = parseJobs(process.argv.slice(2));
const server = await startServer();
const port = server.address().port;
fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-first-run', '--hide-scrollbars'],
});
let failed = 0;
try {
  for (const j of jobs) {
    const w = j.w || 390, h = j.h || 460, dpr = j.dpr || 2;
    const page = await browser.newPage();
    await page.setUserAgent(UA);
    await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr });
    const logs = [];
    page.on('console', m => logs.push(m.type() + ': ' + m.text()));
    page.on('pageerror', e => logs.push('pageerror: ' + e.message));
    await page.goto(`http://127.0.0.1:${port}/page.html?${queryOf(j)}`, { waitUntil: 'load' });
    try {
      await page.waitForFunction('window.__idle === true || !!window.__fatal', { timeout: 90000 });
    } catch (e) { logs.push('timeout waiting for idle'); }
    await new Promise(r => setTimeout(r, 1500));
    const state = await page.evaluate(() => ({ fatal: window.__fatal || null, errors: window.__errors || [], idle: !!window.__idle,
      info: window.__info || null, labelsUnderOurs: window.__checkLabels ? window.__checkLabels() : null,
      chipFont: window.__chipFont ? window.__chipFont() : null,
      ...(window.__campusLabelsShown && window.__campusLabelsShown() ? { campusLabels: window.__campusLabelsShown() } : {}) }));
    const out = path.resolve(ROOT, j.out || path.join('out', 'map-' + j.id + '.png'));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await page.screenshot({ path: out });
    const px = pngSize(out);
    const sizeOk = px.w === Math.round(w * dpr) && px.h === Math.round(h * dpr);
    const ok = state.idle && !state.fatal && sizeOk;
    if (!ok) failed++;
    console.log(JSON.stringify({ job: j.id, out, ok, px: px.w + 'x' + px.h, sizeOk, ...state, logs: logs.slice(0, 8) }));
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
