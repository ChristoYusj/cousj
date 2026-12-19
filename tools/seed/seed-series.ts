// The weekly series of the demo seed (design 02 §14.4, demo script §8.1 (1); B23 IE2), from supabase/seed/demo-series.json,
// and the live-location consent every seeded driver holds (03 §4.2 step 11). A series is a rule: private.job_materialise_series
// makes its trips with the reset instant, never by hand, so each passes the job's checks (horizon, lead time,
// holidays; a clash with the driver's other trips is a conflict_skip, demo script §8.1 (5)). Fictitious people only.
import { read } from '../checks/lib/repo.ts';
import { beirutDate, lit, rows, type DemoPlan } from './seed.ts';

interface SeriesSpec {
  key: string;
  driver: string;
  like: string;
  reverse?: boolean;
  weekdays: number[];
  time: string;
  promiseMin?: number;
}

export interface PlanSeries {
  key: string;
  id: string;
  driver: string;
  /** The trip of demo.json whose start, campus and line the series repeats. */
  like: string;
  reverse: boolean;
  campus: string;
  direction: 'to_campus' | 'from_campus';
  weekdays: number[];
  time: string;
  /** The promise to a campus, as a Beirut clock time; none when leaving one. */
  latest: string | null;
  startsOn: string;
}

const specs = (JSON.parse(read('supabase/seed/demo-series.json')) as { series: SeriesSpec[] })
  .series;
const DAY_MS = 86_400_000;

const clockPlus = (time: string, minutes: number): string => {
  const total = Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

export function seriesPlan(plan: DemoPlan, now: Date): PlanSeries[] {
  return specs.map((s, i): PlanSeries => {
    const like = plan.trips.find((t) => t.key === s.like);
    if (like === undefined) throw new Error(`demo series: no trip ${s.like}`);
    const reverse = s.reverse === true;
    const direction = (like.direction === 'to_campus') !== reverse ? 'to_campus' : 'from_campus';
    return {
      key: s.key,
      id: `d4100000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      driver: s.driver,
      like: s.like,
      reverse,
      campus: like.campus,
      direction,
      weekdays: s.weekdays,
      time: s.time,
      latest: direction === 'to_campus' ? clockPlus(s.time, s.promiseMin ?? 0) : null,
      startsOn: beirutDate(now),
    };
  });
}

/**
 * The consents, the rules, then the job's run at the reset instant. The job's in-app notices (a trip made, a date
 * skipped) go to a driver who is not using the app yet, so they are marked read: the inbox the demo opens holds
 * only what the scenes need.
 */
export function seriesSql(plan: DemoPlan, now: Date): string {
  const series = seriesPlan(plan, now);
  const drivers = plan.members.filter((m) => m.driver && m.state === 'active');
  const out: string[] = [];
  out.push(`-- The live-location consent of the seeded drivers (B23 IE2): the newest published notice, as record_consent writes it.
insert into public.consents (user_id, purpose, action, text_version, created_at)
select v.id::uuid, 'live_location'::public.consent_purpose, 'grant'::public.consent_action,
  private.consent_version('live_location'), v.at::timestamptz
from (values
${rows(drivers.map((m) => [lit(m.sub), lit(new Date(now.getTime() - 30 * DAY_MS).toISOString())]))}
) as v (id, at)
where private.consent_version('live_location') is not null;
`);
  out.push(`-- The weekly series (B23 IE2): each repeats the start, campus and line of one trip, then the job makes the dates.
insert into public.trip_series (id, driver_id, campus_id, direction, home_pin, home_label, weekdays, local_departure_time,
  local_latest_arrival_time, seats_total, starts_on, route_line, route_distance_m, route_duration_s)
select v.id::uuid, t.driver_id, t.campus_id, v.direction::public.trip_direction, t.home_pin, t.home_label,
  v.days::smallint[], v.at::time, v.latest::time, t.seats_total, v.starts::date,
  case when v.rev then extensions.st_reverse(t.route_line::extensions.geometry)::extensions.geography else t.route_line end,
  t.route_distance_m, t.route_duration_s
from (values
${rows(
  series.map((s) => [
    lit(s.id),
    lit(plan.trips.find((t) => t.key === s.like)?.id ?? ''),
    lit(s.direction),
    lit(`{${s.weekdays.join(',')}}`),
    lit(s.time),
    lit(s.latest),
    lit(s.startsOn),
    String(s.reverse),
  ]),
)}
) as v (id, trip, direction, days, at, latest, starts, rev)
join public.trips as t on t.id = v.trip::uuid;
select private.job_materialise_series(${lit(now.toISOString())}::timestamptz);
update public.notifications set read_at = ${lit(now.toISOString())}::timestamptz
where type in ('trip.materialised', 'series.conflict_skipped', 'series.holiday_skipped') and read_at is null;
`);
  return out.join('\n');
}
