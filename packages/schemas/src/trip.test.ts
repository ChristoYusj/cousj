// B28's three answers (03 §4.2, §4.1; 02 §7.1; 05 M20, M21, M26, M38): publish_trip's, get_trip's for the
// driver and record_consent's. Each fixture is the jsonb the migration builds (20261128170000_b28_review_fixes,
// 20261128220000_b31_request_reads, 20261128090000_b24a_first_run). A parser answers null on a malformed answer,
// keeps only the keys the screens use, and never takes one trip, purpose or relation for another.
import { describe, expect, it } from 'vitest';
import { parseConsentRecord, parseDriverTrip, parsePublishedTrip } from './trip.ts';

const TRIP = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const CAMPUS = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const DRIVER = '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e';

describe('parsePublishedTrip', () => {
  const answer = {
    series_id: null,
    trip_ids: [TRIP],
    first_departure_at: '2026-12-16T05:30:00+00:00',
  };

  it('reads a one-off publish: no series, the one trip and its departure', () => {
    expect(parsePublishedTrip(answer)).toEqual({
      seriesId: null,
      tripIds: [TRIP],
      firstDepartureAt: '2026-12-16T05:30:00+00:00',
    });
  });

  it('is null when the answer names no trip, a trip that is not an id, or no departure', () => {
    for (const bad of [
      null,
      [],
      { ...answer, trip_ids: [] },
      { ...answer, trip_ids: ['trip-1'] },
      { ...answer, first_departure_at: 'tomorrow' },
      { ...answer, series_id: 'series-1' },
      { trip_ids: [TRIP], first_departure_at: answer.first_departure_at },
    ]) {
      expect(parsePublishedTrip(bad)).toBeNull();
    }
  });

  // B29: a weekly trip names its series and the dates it made now, maybe none (a holiday, a clash), then no
  // departure.
  const SERIES = '0b1c2d3e-4f5a-4b6c-8d7e-8f9a0b1c2d3e';
  it('reads a weekly publish: the series, the dates made now and the first departure', () => {
    const weekly = { ...answer, series_id: SERIES, trip_ids: [TRIP, CAMPUS] };
    expect(parsePublishedTrip(weekly)).toEqual({
      seriesId: SERIES,
      tripIds: [TRIP, CAMPUS],
      firstDepartureAt: '2026-12-16T05:30:00+00:00',
    });
    const none = { series_id: SERIES, trip_ids: [], first_departure_at: null };
    expect(parsePublishedTrip(none)).toEqual({
      seriesId: SERIES,
      tripIds: [],
      firstDepartureAt: null,
    });
  });

  it('is null for a weekly answer whose trips and departure disagree, or a one-off with no departure', () => {
    for (const bad of [
      { series_id: SERIES, trip_ids: [TRIP], first_departure_at: null },
      { series_id: SERIES, trip_ids: [], first_departure_at: answer.first_departure_at },
      { ...answer, first_departure_at: null },
      { ...answer, trip_ids: [TRIP, CAMPUS] },
    ]) {
      expect(parsePublishedTrip(bad)).toBeNull();
    }
  });
});

describe('parseConsentRecord', () => {
  it('reads the purpose, the action and whether a row was added', () => {
    const answer = { purpose: 'live_location', action: 'grant', recorded: true };
    expect(parseConsentRecord(answer, 'live_location', 'grant')).toEqual(answer);
    // A grant already on record is a no-op that still confirms the grant (03 §4.1).
    expect(parseConsentRecord({ ...answer, recorded: false }, 'live_location', 'grant')).toEqual({
      ...answer,
      recorded: false,
    });
  });

  it('is null for another purpose or action than the one sent, or a malformed answer', () => {
    const answer = { purpose: 'live_location', action: 'grant', recorded: true };
    expect(
      parseConsentRecord({ ...answer, purpose: 'notifications' }, 'live_location', 'grant'),
    ).toBeNull();
    expect(
      parseConsentRecord({ ...answer, action: 'withdraw' }, 'live_location', 'grant'),
    ).toBeNull();
    expect(parseConsentRecord({ ...answer, recorded: 'yes' }, 'live_location', 'grant')).toBeNull();
    expect(parseConsentRecord(null, 'live_location', 'grant')).toBeNull();
  });
});

describe('parseDriverTrip', () => {
  const stops = [
    {
      seq: 0,
      kind: 'origin',
      label: 'Zouk Mosbeh',
      point: { lat: 33.95, lng: 35.62 },
      eta_at: '2026-12-16T05:30:00+00:00',
      promised_at: null,
      status: 'pending',
    },
    {
      seq: 1,
      kind: 'destination',
      label: 'CST Mar Roukoz',
      point: { lat: 33.87, lng: 35.56 },
      eta_at: '2026-12-16T05:52:00+00:00',
      promised_at: null,
      status: 'pending',
    },
  ];
  const answer = {
    relation: 'driver',
    id: TRIP,
    status: 'scheduled',
    is_full: false,
    direction: 'to_campus',
    campus: { id: CAMPUS, code: 'CST', short_name: 'CST Mar Roukoz' },
    departure_at: '2026-12-16T05:30:00+00:00',
    latest_arrival_at: '2026-12-16T05:55:00+00:00',
    planned_arrival_at: '2026-12-16T05:52:00+00:00',
    seats_total: 3,
    seats_left: 3,
    edit_seq: 1,
    route_version: 0,
    route_status: 'ready',
    notes: null,
    route: '_p~iF~ps|U_ulLnnqC',
    driver: { id: DRIVER, first_name: 'Maya', last_name: 'Khoury', verified: false },
    stops,
    co_riders: [],
    pending_requests_count: 0,
  };

  it("reads the driver's own trip page", () => {
    expect(parseDriverTrip(answer)).toEqual({
      relation: 'driver',
      id: TRIP,
      status: 'scheduled',
      isFull: false,
      direction: 'to_campus',
      campus: { id: CAMPUS, code: 'CST', shortName: 'CST Mar Roukoz' },
      departureAt: '2026-12-16T05:30:00+00:00',
      latestArrivalAt: '2026-12-16T05:55:00+00:00',
      plannedArrivalAt: '2026-12-16T05:52:00+00:00',
      seatsTotal: 3,
      seatsLeft: 3,
      editSeq: 1,
      routeVersion: 0,
      routeStatus: 'ready',
      notes: null,
      route: '_p~iF~ps|U_ulLnnqC',
      driver: { id: DRIVER, firstName: 'Maya', lastName: 'Khoury', verified: false },
      stops: [
        {
          seq: 0,
          kind: 'origin',
          label: 'Zouk Mosbeh',
          point: { lat: 33.95, lng: 35.62 },
          etaAt: '2026-12-16T05:30:00+00:00',
          promisedAt: null,
          status: 'pending',
        },
        {
          seq: 1,
          kind: 'destination',
          label: 'CST Mar Roukoz',
          point: { lat: 33.87, lng: 35.56 },
          etaAt: '2026-12-16T05:52:00+00:00',
          promisedAt: null,
          status: 'pending',
        },
      ],
      pendingRequestsCount: 0,
    });
  });

  it('reads a trip from the campus, with no promise and no route yet', () => {
    const parsed = parseDriverTrip({
      ...answer,
      direction: 'from_campus',
      latest_arrival_at: null,
      planned_arrival_at: null,
      route: null,
      route_status: 'estimated',
      notes: 'Blue car',
    });
    expect(parsed).toMatchObject({
      direction: 'from_campus',
      latestArrivalAt: null,
      plannedArrivalAt: null,
      route: null,
      routeStatus: 'estimated',
      notes: 'Blue car',
    });
  });

  it('reads instants with microseconds or another offset, as Postgres may write them', () => {
    const parsed = parseDriverTrip({
      ...answer,
      departure_at: '2026-12-16T07:30:00.123456+02:00',
      stops: [{ ...stops[0], eta_at: '2026-12-16T05:30:00.5+00:00' }],
    });
    expect(parsed?.departureAt).toBe('2026-12-16T07:30:00.123456+02:00');
    expect(parsed?.stops[0]?.etaAt).toBe('2026-12-16T05:30:00.5+00:00');
  });

  it('drops the keys the screens do not use', () => {
    const parsed = parseDriverTrip({ ...answer, home_pin: { lat: 1, lng: 2 }, role: 'student' });
    expect(parsed).not.toBeNull();
    expect(Object.keys(parsed ?? {})).not.toContain('home_pin');
    expect(Object.keys(parsed ?? {})).not.toContain('role');
    expect(Object.keys(parsed ?? {})).not.toContain('co_riders');
  });

  it("is null for another relation's answer or a malformed one", () => {
    for (const bad of [
      null,
      [],
      { ...answer, relation: 'requester' },
      { ...answer, relation: undefined },
      { ...answer, id: 'trip-1' },
      { ...answer, status: 'flying' },
      { ...answer, direction: 'campus_to_campus' },
      { ...answer, seats_total: 5 },
      { ...answer, seats_left: -1 },
      { ...answer, seats_left: 4 },
      { ...answer, departure_at: 'soon' },
      // A trip to the campus always carries its promise, and one from it never does (trips_promise_chk).
      { ...answer, latest_arrival_at: null },
      { ...answer, direction: 'from_campus' },
      { ...answer, campus: { id: CAMPUS, code: 'CST' } },
      { ...answer, driver: { ...answer.driver, verified: 'yes' } },
      { ...answer, stops: [{ ...stops[0], kind: 'campus' }] },
      { ...answer, stops: [{ ...stops[0], point: { lat: 'north', lng: 35 } }] },
      { ...answer, pending_requests_count: -1 },
    ]) {
      expect(parseDriverTrip(bad)).toBeNull();
    }
  });
});
