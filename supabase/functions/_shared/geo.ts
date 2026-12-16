// Small geometry helpers for trip-quote (B15 part 3d; 04 §1.1, §3.2, §3.7): points are [lng, lat] in WGS 84, as
// GeoJSON and OSRM write them; distances are metres on a sphere. Pure, no I/O.

export type LngLat = [number, number];

const EARTH_R_M = 6_371_008.8;
const rad = (deg: number): number => (deg * Math.PI) / 180;

/** The great-circle distance in metres. */
export function haversineM(a: LngLat, b: LngLat): number {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * A coordinate rounded to 5 decimals (about 1 m) exactly as publish_trip rounds the pin (02 §1.2, 04 §1.1):
 * Postgres's round(v::numeric, 5) reads the double at 15 significant digits, then rounds half away from zero.
 * Math.round(v * 1e5) differs on ties such as 33.767635, and the quote's pin must match publish_trip's to 1 m.
 */
export function round5(value: number): number {
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(value.toPrecision(15));
  if (!m) return Number.NaN;
  const [, sign, whole, frac = '', exp = '0'] = m;
  const digits = BigInt(whole + frac);
  const shift = Number(exp) - frac.length + 5;
  let scaled: bigint;
  if (shift >= 0) {
    scaled = digits * 10n ** BigInt(shift);
  } else {
    const d = 10n ** BigInt(-shift);
    scaled = digits / d + (2n * (digits % d) >= d ? 1n : 0n);
  }
  if (scaled === 0n) return 0;
  return (sign === '-' ? -1 : 1) * (Number(scaled) / 1e5);
}

/** 04 §3.7: the fallback when OSRM is down: the straight line × 1.4, driven at 30 km/h. */
export function fallbackLeg(a: LngLat, b: LngLat): { distanceM: number; durationS: number } {
  const distanceM = Math.round(haversineM(a, b) * 1.4);
  return { distanceM, durationS: Math.ceil(distanceM / (30_000 / 3_600)) };
}

/** Douglas–Peucker in metres on a local plane (04 §3.2, `route.simplify_tolerance_m`); keeps both ends. */
export function simplify(points: LngLat[], toleranceM: number): LngLat[] {
  if (points.length <= 2 || !(toleranceM > 0)) return points.slice();
  const lat0 = rad(points[0]![1]);
  const xy = points.map(([lng, lat]) => [
    rad(lng) * Math.cos(lat0) * EARTH_R_M,
    rad(lat) * EARTH_R_M,
  ]);
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    const [ax, ay] = xy[first]!;
    const [bx, by] = xy[last]!;
    const dx = bx! - ax!;
    const dy = by! - ay!;
    const len2 = dx * dx + dy * dy;
    let worst = -1;
    let at = -1;
    for (let i = first + 1; i < last; i++) {
      const [px, py] = xy[i]!;
      let d: number;
      if (len2 === 0) {
        d = Math.hypot(px! - ax!, py! - ay!);
      } else {
        const t = Math.max(0, Math.min(1, ((px! - ax!) * dx + (py! - ay!) * dy) / len2));
        d = Math.hypot(px! - (ax! + t * dx), py! - (ay! + t * dy));
      }
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > toleranceM) {
      keep[at] = 1;
      stack.push([first, at], [at, last]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}

/** The encoded polyline of precision 5 (lat, then lng, as get_trip and search_trips return the route). */
export function encodePolyline(points: LngLat[]): string {
  let out = '';
  let prevLat = 0;
  let prevLng = 0;
  const put = (value: number): void => {
    let v = value < 0 ? ~(value << 1) : value << 1;
    while (v >= 0x20) {
      out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    out += String.fromCharCode(v + 63);
  };
  for (const [lng, lat] of points) {
    const la = Math.round(lat * 1e5);
    const ln = Math.round(lng * 1e5);
    put(la - prevLat);
    put(ln - prevLng);
    prevLat = la;
    prevLng = ln;
  }
  return out;
}
