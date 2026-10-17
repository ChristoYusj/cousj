// Builds route.geojson from the OSRM responses.
// Main route (osrm-raw.json): Zouk Mosbeh (driver departure) -> Jal el Dib (my pickup, stop 1) -> USJ CST Mar Roukoz.
// A second, FICTITIOUS co-passenger stop (stop 2) is placed on the real line, ~55% along leg 2, for design only.
// Alternatives for the search-results draft (osrm-alt-1.json, osrm-alt-2.json), both routed via the same pickup to CST:
//   alt-1 from Antelias (Nominatim town centroid 33.9123639, 35.5936231)
//   alt-2 from Bsalim   (Nominatim town centroid 33.8992650, 35.6044683)
// Fetch commands (OSRM demo server, one request each):
//   https://router.project-osrm.org/route/v1/driving/<start>;35.58187,33.909;35.564443,33.864918?overview=full&geometries=geojson
// Times and detours on the alternatives are design fiction (the app does not exist yet); geometry and distances are real.
import fs from 'node:fs';
const read = f => JSON.parse(fs.readFileSync(new URL('./' + f, import.meta.url)));
const r = read('osrm-raw.json');
const route = r.routes[0];
const coords = route.geometry.coordinates;
const [wDep, wPick, wCst] = r.waypoints.map(w => w.location);
const d2 = (a, b) => (a[0]-b[0])**2 + (a[1]-b[1])**2;
let iPick = 0; coords.forEach((c, i) => { if (d2(c, wPick) < d2(coords[iPick], wPick)) iPick = i; });
// cumulative length along leg 2 to find the 55% point
const seg = coords.slice(iPick);
const hav = (a, b) => { const R=6371000, t=Math.PI/180; const dLat=(b[1]-a[1])*t, dLon=(b[0]-a[0])*t;
  const h=Math.sin(dLat/2)**2+Math.cos(a[1]*t)*Math.cos(b[1]*t)*Math.sin(dLon/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };
let tot = 0; const cum = [0]; for (let i=1;i<seg.length;i++){ tot+=hav(seg[i-1],seg[i]); cum.push(tot); }
const iStop2 = cum.findIndex(c => c >= 0.55*tot);
const stop2 = seg[iStop2];

// keep the original fetch time of the main route if route.geojson already exists
let fetched = new Date().toISOString();
try { fetched = read('route.geojson').properties.fetched || fetched; } catch {}

const ALTS = [
  { n: 1, file: 'osrm-alt-1.json', from: 'Antelias', time: '07:20', detour_min: 6 },
  { n: 2, file: 'osrm-alt-2.json', from: 'Bsalim', time: '07:45', detour_min: 9 },
];
const altFeatures = [], altProps = [];
for (const a of ALTS) {
  if (!fs.existsSync(new URL('./' + a.file, import.meta.url))) continue;
  const ar = read(a.file); const rt = ar.routes[0];
  const start = ar.waypoints[0].location;
  altProps.push({ kind: 'route-alt-' + a.n, from: a.from, start, distance_m: rt.distance, duration_s: rt.duration,
    legs: rt.legs.map(l => ({ distance_m: l.distance, duration_s: l.duration })) });
  altFeatures.push(
    { type: 'Feature', properties: { kind: 'route-alt-' + a.n, from: a.from, distance_m: rt.distance, duration_s: rt.duration }, geometry: rt.geometry },
    { type: 'Feature', properties: { kind: 'start-alt-' + a.n, label: a.from, time: a.time, detour_min: a.detour_min, who: 'driver' }, geometry: { type: 'Point', coordinates: start } });
}

// Tue 13 Oct 2026 (section 7 C): the driver's route with no passengers yet, Zouk Mosbeh straight to CST Mar Roukoz (osrm-direct.json,
// one request: https://router.project-osrm.org/route/v1/driving/35.615116,33.955329;35.564443,33.864918?overview=full&geometries=geojson)
if (fs.existsSync(new URL('./osrm-direct.json', import.meta.url))) { const rt = read('osrm-direct.json').routes[0];
  altFeatures.push({ type: 'Feature', properties: { kind: 'route-direct', distance_m: rt.distance, duration_s: rt.duration }, geometry: rt.geometry }); }

const fc = {
  type: 'FeatureCollection',
  properties: {
    source: 'OSRM demo server router.project-osrm.org (OpenStreetMap data, ODbL)', fetched,
    distance_m: route.distance, duration_s: route.duration, legs: route.legs.map(l => ({ distance_m: l.distance, duration_s: l.duration })),
    detour_min: 4,
    alts: altProps
  },
  features: [
    { type: 'Feature', properties: { kind: 'route' }, geometry: route.geometry },
    { type: 'Feature', properties: { kind: 'departure', label: 'Zouk Mosbeh', time: '07:30', detour_min: 4, who: 'driver' }, geometry: { type: 'Point', coordinates: wDep } },
    { type: 'Feature', properties: { kind: 'pickup', label: 'Jal el Dib', time: '07:41', stop: 1, who: 'me' }, geometry: { type: 'Point', coordinates: wPick } },
    { type: 'Feature', properties: { kind: 'stop', label: 'Stop 2 (fictitious co-rider, near Dekwaneh)', time: '07:47', stop: 2 }, geometry: { type: 'Point', coordinates: stop2 } },
    { type: 'Feature', properties: { kind: 'campus', label: 'USJ CST, Mar Roukoz', time: '07:55' }, geometry: { type: 'Point', coordinates: wCst } },
    ...altFeatures
  ]
};
fs.writeFileSync(new URL('./route.geojson', import.meta.url), JSON.stringify(fc, null, 1));
console.log('route pts', coords.length, 'pickup idx', iPick, 'stop2', stop2, 'leg2 m', Math.round(tot));
for (const a of altProps) console.log(a.kind, a.from, 'start', a.start, Math.round(a.distance_m) + ' m', Math.round(a.duration_s) + ' s');
