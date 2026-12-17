// trip-quote's insert mode (B15 part 5b; 03 §3.7, §4.3; 04 §3.3.2): the driver's quote for accepting one pending
// request. This file starts with the reader of `svc.insert_quote_context`'s answer: the computation that tries the
// request's pin at every position between the trip's first and last stop comes next (`insertQuote`), then the
// handler's mode. The reader trusts nothing it is given: the service read is ours, so a shape it should never have
// is a fault (a 500), never a refusal. Pure; it never logs.
import type { LngLat } from '../_shared/geo.ts';
import type { Direction, QuoteContext } from './quote.ts';

export interface InsertStop {
  id: string;
  seq: number;
  kind: string;
  point: LngLat;
  label: string;
  planned_eta_at: string | null;
  promised_at: string | null;
  leg_distance_m: number | null;
  leg_duration_s: number | null;
}

/** svc.insert_quote_context's answer. */
export interface InsertContext extends Omit<QuoteContext, 'home_label'> {
  trip_id: string;
  route_version: number;
  direction: Direction;
  departure_at: string;
  latest_arrival_at: string | null;
  route_distance_m: number | null;
  route_duration_s: number | null;
  stops: InsertStop[];
  request: { id: string; point: LngLat; label: string };
}

export interface InsertQuote {
  /** What svc.store_route_quote stores. */
  stored: Record<string, unknown>;
  /** What the driver's preview (05 M29) gets beside the quote id and its expiry. */
  view: {
    route_version: number;
    detour_s: number;
    detour_m: number;
    new_stop_eta_at: string;
    campus_eta_at: string | null;
    breaks_promise: boolean;
    late_by_s: number | null;
    shifts: { stop_id: string; shift_s: number }[];
    estimated: boolean;
    route: string;
    stops: {
      seq: number;
      kind: string;
      stop_id: string | null;
      eta_at: string;
    }[];
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function broken(what: string): never {
  throw new Error(`insert context: ${what}`);
}
const isLngLat = (v: unknown): v is LngLat =>
  Array.isArray(v) &&
  v.length === 2 &&
  typeof v[0] === 'number' &&
  typeof v[1] === 'number' &&
  Math.abs(v[0]) <= 180 &&
  Math.abs(v[1]) <= 90;
const isTime = (v: unknown): v is string =>
  typeof v === 'string' && /[Zz]$|[+-]\d{2}(:?\d{2})?$/.test(v) && !Number.isNaN(Date.parse(v));
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e9;
const isFiniteSize = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v) && v >= 0;
/** The settings the insert computation reads as numbers (the publish mode's QuoteContext settings). */
const SETTING_COUNTS = [
  'slice_s',
  'dwell_s',
  'max_snap_m',
  'min_distance_m',
  'simplify_tolerance_m',
] as const;
const orNull = <T>(v: unknown, ok: (x: unknown) => x is T): v is T | null => v === null || ok(v);

/**
 * The context as the computation needs it, or an error (a 500: the service read is ours, so a shape it should never
 * have is a fault, never a refusal): the ends first and last, the passenger stops of the trip's one kind between
 * them, at most five stops (seats ≤ 4, so the quote holds at most six), every point, time and count in range.
 */
export function readInsertContext(raw: unknown): InsertContext {
  if (typeof raw !== 'object' || raw === null) broken('object');
  const c = raw as Record<string, unknown>;
  if (typeof c.trip_id !== 'string' || !UUID.test(c.trip_id)) broken('trip_id');
  if (!isCount(c.route_version)) broken('route_version');
  if (c.direction !== 'to_campus' && c.direction !== 'from_campus') broken('direction');
  if (!isTime(c.departure_at)) broken('departure_at');
  if (!orNull(c.latest_arrival_at, isTime)) broken('latest_arrival_at');
  if (!orNull(c.route_distance_m, isCount) || !orNull(c.route_duration_s, isCount)) broken('route');
  const req = c.request as Record<string, unknown> | null | undefined;
  if (
    typeof req !== 'object' ||
    req === null ||
    typeof req.id !== 'string' ||
    !UUID.test(req.id) ||
    !isLngLat(req.point) ||
    typeof req.label !== 'string' ||
    req.label === ''
  )
    broken('request');
  const campus = c.campus as Record<string, unknown> | null | undefined;
  if (
    typeof campus !== 'object' ||
    campus === null ||
    !isLngLat(campus.point) ||
    typeof campus.label !== 'string'
  )
    broken('campus');
  const settings = c.settings as Record<string, unknown> | null | undefined;
  if (
    typeof settings !== 'object' ||
    settings === null ||
    typeof settings.tod_factors !== 'object' ||
    settings.tod_factors === null ||
    typeof settings.dataset_version !== 'string' ||
    !SETTING_COUNTS.every((k) => isFiniteSize(settings[k]))
  )
    broken('settings');
  if (!Array.isArray(c.holidays) || !c.holidays.every((d) => typeof d === 'string'))
    broken('holidays');
  const stops = c.stops;
  if (!Array.isArray(stops) || stops.length < 2 || stops.length > 5) broken('stops');
  const passenger = c.direction === 'to_campus' ? 'pickup' : 'dropoff';
  const ids = new Set<string>();
  let lastSeq = -1;
  stops.forEach((x: unknown, i) => {
    const s = x as Record<string, unknown> | null;
    // The computation keeps the stops in the order given and names them by id: seq must grow, ids must differ.
    if (typeof s !== 'object' || s === null || !isCount(s.seq) || s.seq <= lastSeq) broken('stop');
    if (typeof s.id !== 'string' || ids.has(s.id)) broken('stop');
    lastSeq = s.seq;
    ids.add(s.id);
    const kind = i === 0 ? 'origin' : i === stops.length - 1 ? 'destination' : passenger;
    if (
      typeof s !== 'object' ||
      s === null ||
      typeof s.id !== 'string' ||
      !UUID.test(s.id) ||
      s.kind !== kind ||
      !isLngLat(s.point) ||
      typeof s.label !== 'string' ||
      s.label === '' ||
      !orNull(s.planned_eta_at, isTime) ||
      !orNull(s.promised_at, isTime) ||
      (s.promised_at !== null && kind !== 'pickup') ||
      !orNull(s.leg_distance_m, isCount) ||
      !orNull(s.leg_duration_s, isCount)
    )
      broken('stop');
  });
  return raw as InsertContext;
}
