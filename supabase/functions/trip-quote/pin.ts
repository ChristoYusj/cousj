// trip-quote's pin check (B15 pin mode; 03 §4.3 `pin`, 04 §3.3.1, §3.3.6, 05 M17): one point for the pin picker,
// for the campus already picked. The snap check (farther than route.max_snap_m, or no road, is pin_off_road), the
// drive between the pin and the campus in the trip's direction (OSRM without geometry, or 04 §3.7's straight-line
// estimate when OSRM does not answer), and the drive times of up to three nearby curated places, each left out
// when it fails or outlasts the budget. Nothing is stored. Pure apart from the router it is given; it never logs.
import { fallbackLeg, round5, type LngLat } from '../_shared/geo.ts';
import { OsrmError, type OsrmPin } from '../_shared/osrm.ts';
import { QuoteError, type Direction } from './quote.ts';

export type Purpose = 'departure' | 'destination' | 'pickup' | 'dropoff';
export type PinRouter = OsrmPin;

export interface ParsedPin {
  mode: 'pin';
  campusId: string;
  direction: Direction;
  purpose: Purpose;
  lat: number;
  lng: number;
}

/** svc.pin_context's answer. */
export interface PinContext {
  campus: { point: LngLat; label: string };
  place_label: string;
  settings: { max_snap_m: number };
  places: { place_id: string; name: string; point: LngLat; distance_m: number }[];
}

export interface PinView {
  /** Where OSRM puts the point, rounded to 5 decimals; null when OSRM did not answer. */
  snapped: { lat: number; lng: number } | null;
  snap_m: number | null;
  place_label: string;
  /** The drive between the pin and the campus, in the trip's direction (05 M17's names, both directions). */
  drive_to_campus_s: number;
  drive_to_campus_m: number;
  estimated: boolean;
  places: {
    place_id: string;
    name: string;
    point: { lat: number; lng: number };
    distance_m: number;
    drive_to_campus_s: number | null;
  }[];
}

const KEYS = new Set(['mode', 'campus_id', 'direction', 'purpose', 'point']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// 05 M17's route: a departure or a pickup is on the way to the campus, a destination or a drop-off on the way from it.
const PURPOSE_DIRECTION: Record<Purpose, Direction> = {
  departure: 'to_campus',
  pickup: 'to_campus',
  destination: 'from_campus',
  dropoff: 'from_campus',
};
/** The places' drive times share this budget (04 §3.3.6: inside the pin quote's 3 s). */
export const PLACES_BUDGET_MS = 3_000;

const invalid = (field: string, rule: string): QuoteError =>
  new QuoteError(400, 'invalid_input', { field, rule });
const offRoad = (): QuoteError => new QuoteError(400, 'pin_off_road', { field: 'pin' });
const latLng = ([lng, lat]: LngLat): { lat: number; lng: number } => ({ lat, lng });

/** The body of a `pin` call: exactly the five keys (no departure: nothing is timed). */
export function parsePin(body: Record<string, unknown>): ParsedPin {
  const unknown = Object.keys(body)
    .filter((k) => !KEYS.has(k))
    .sort()[0];
  if (unknown !== undefined) throw invalid(unknown, 'unknown_key');
  if (typeof body.campus_id !== 'string' || !UUID.test(body.campus_id))
    throw invalid('campus_id', 'uuid');
  if (body.direction !== 'to_campus' && body.direction !== 'from_campus')
    throw invalid('direction', 'one_of');
  const purpose = body.purpose;
  if (typeof purpose !== 'string' || !Object.hasOwn(PURPOSE_DIRECTION, purpose))
    throw invalid('purpose', 'one_of');
  if (PURPOSE_DIRECTION[purpose as Purpose] !== body.direction)
    throw invalid('purpose', 'direction');
  const point = body.point as Record<string, unknown> | null | undefined;
  const lat = point?.lat;
  const lng = point?.lng;
  if (
    typeof point !== 'object' ||
    point === null ||
    Object.keys(point).some((k) => k !== 'lat' && k !== 'lng') ||
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !(Math.abs(lat) <= 90) ||
    !(Math.abs(lng) <= 180)
  ) {
    throw invalid('pin', 'lat_lng');
  }
  return {
    mode: 'pin',
    campusId: body.campus_id.toLowerCase(),
    direction: body.direction,
    purpose: purpose as Purpose,
    lat,
    lng,
  };
}

/** One place's drive time, or null when it fails (any fault: a place is only a hint) or the budget runs out first. */
function placeTime(
  router: PinRouter,
  ends: LngLat[],
  deadline: Promise<null>,
): Promise<number | null> {
  const drive = router.drive(ends).then(
    (d) => d.durationS,
    () => null,
  );
  return Promise.race([drive, deadline]);
}

/** 04 §3.3.1 `pin`: snap, then the drive pin ↔ campus and each place ↔ campus, in parallel. */
export async function pinCheck(
  input: { direction: Direction; point: LngLat },
  ctx: PinContext,
  router: PinRouter,
  budgetMs = PLACES_BUDGET_MS,
): Promise<PinView> {
  const toCampus = input.direction === 'to_campus';
  const order = (p: LngLat): LngLat[] => (toCampus ? [p, ctx.campus.point] : [ctx.campus.point, p]);

  let snapped: PinView['snapped'] = null;
  let snapM: number | null = null;
  let osrmUp = true;
  try {
    const snap = await router.snap(input.point);
    // Written as `!(<=)` so a limit that is not a number refuses instead of skipping the check.
    if (!(snap.distanceM <= ctx.settings.max_snap_m)) throw offRoad();
    snapped = latLng([round5(snap.point[0]), round5(snap.point[1])]);
    snapM = Math.round(snap.distanceM);
  } catch (error) {
    if (!(error instanceof OsrmError)) throw error;
    if (error.kind === 'no_route') throw offRoad();
    osrmUp = false;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), budgetMs);
  });
  try {
    const placeTimes = Promise.all(
      ctx.places.map((pl) => (osrmUp ? placeTime(router, order(pl.point), deadline) : null)),
    );
    let estimated = !osrmUp;
    let leg: { distanceM: number; durationS: number };
    if (osrmUp) {
      try {
        leg = await router.drive(order(input.point));
      } catch (error) {
        if (!(error instanceof OsrmError)) throw error;
        if (error.kind === 'no_route') throw offRoad();
        estimated = true;
        leg = fallbackLeg(...(order(input.point) as [LngLat, LngLat]));
      }
    } else {
      leg = fallbackLeg(...(order(input.point) as [LngLat, LngLat]));
    }
    const times = await placeTimes;
    return {
      snapped,
      snap_m: snapM,
      place_label: ctx.place_label,
      drive_to_campus_s: leg.durationS,
      drive_to_campus_m: leg.distanceM,
      estimated,
      places: ctx.places.map((pl, i) => ({
        place_id: pl.place_id,
        name: pl.name,
        point: latLng(pl.point),
        distance_m: pl.distance_m,
        drive_to_campus_s: times[i] ?? null,
      })),
    };
  } finally {
    clearTimeout(timer);
  }
}
