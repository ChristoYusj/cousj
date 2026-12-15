// B28's three answers (03 §4.2, §4.1; 02 §7.1; 05 M20, M21, M26, M38): publish_trip's, get_trip's for the
// driver and record_consent's. Each fixture is the jsonb the migration builds (20261128170000_b28_review_fixes,
// 20261128220000_b31_request_reads, 20261128090000_b24a_first_run). A parser answers null on a malformed answer,
// keeps only the keys the screens use, and never takes one trip, purpose or relation for another.
import { describe, expect, it } from 'vitest';
import {
  parseConsentRecord,
  parseDriverTrip,
  parsePassengerTrip,
  parsePublishedTrip,
} from './trip.ts';

const TRIP = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const CAMPUS = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const DRIVER = '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e';
const RIDER = '5e6f7a8b-9c0d-4e1f-8a2b-4c5d6e7f8a9b';
const CO_RIDER = '6f7a8b9c-0d1e-4f2a-9b3c-5d6e7f8a9b0c';
const BOOKING = '7a8b9c0d-1e2f-4a3b-8c4d-6e7f8a9b0c1d';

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

// 20261215210000_b31_get_trip_passenger: the booked passenger's page (02 §7.1, 05 M26, 08 V-4).
describe('parsePassengerTrip', () => {
  const maya = { id: RIDER, first_name: 'Maya', last_name: 'Khoury', verified: true };
  const nour = { id: CO_RIDER, first_name: 'Nour', last_name: 'Salameh', verified: false };
  const stops = [
    {
      seq: 0,
      kind: 'origin',
      label: 'Kaslik',
      point: { lat: 33.98, lng: 35.63 },
      eta_at: '2026-12-16T05:30:00+00:00',
      promised_at: null,
      status: 'pending',
      rider: null,
    },
    {
      seq: 1,
      kind: 'pickup',
      label: 'Zouk Mosbeh roundabout',
      point: { lat: 33.95, lng: 35.61 },
      eta_at: '2026-12-16T05:41:00+00:00',
      promised_at: '2026-12-16T05:41:00+00:00',
      status: 'pending',
      rider: maya,
    },
    {
      seq: 2,
      kind: 'pickup',
      label: 'Jounieh highway exit',
      point: { lat: 33.97, lng: 35.62 },
      eta_at: '2026-12-16T05:45:00+00:00',
      promised_at: '2026-12-16T05:45:00+00:00',
      status: 'pending',
      rider: nour,
    },
    {
      seq: 3,
      kind: 'destination',
      label: 'CST Mar Roukoz',
      point: { lat: 33.87, lng: 35.56 },
      eta_at: '2026-12-16T05:52:00+00:00',
      promised_at: null,
      status: 'pending',
      rider: null,
    },
  ];
  const answer = {
    relation: 'passenger',
    id: TRIP,
    status: 'scheduled',
    is_full: false,
    direction: 'to_campus',
    campus: { id: CAMPUS, code: 'CST', short_name: 'CST Mar Roukoz' },
    departure_at: '2026-12-16T05:30:00+00:00',
    latest_arrival_at: '2026-12-16T05:55:00+00:00',
    seats_left: 1,
    edit_seq: 2,
    route_version: 3,
    notes: null,
    route: '_p~iF~ps|U_ulLnnqC',
    driver: { id: DRIVER, first_name: 'Karim', last_name: 'Haddad', verified: false },
    stops,
    co_riders: [nour],
    my_booking: {
      id: BOOKING,
      status: 'confirmed',
      pickup_label: 'Zouk Mosbeh roundabout',
      planned_eta_at: '2026-12-16T05:41:00+00:00',
      promised_at: '2026-12-16T05:41:00+00:00',
      changed: true,
    },
  };

  it("reads the booked passenger's page: every stop exact with its rider, the co-riders, the own seat", () => {
    expect(parsePassengerTrip(answer)).toEqual({
      relation: 'passenger',
      id: TRIP,
      status: 'scheduled',
      isFull: false,
      direction: 'to_campus',
      campus: { id: CAMPUS, code: 'CST', shortName: 'CST Mar Roukoz' },
      departureAt: '2026-12-16T05:30:00+00:00',
      latestArrivalAt: '2026-12-16T05:55:00+00:00',
      seatsLeft: 1,
      editSeq: 2,
      routeVersion: 3,
      notes: null,
      route: '_p~iF~ps|U_ulLnnqC',
      driver: { id: DRIVER, firstName: 'Karim', lastName: 'Haddad', verified: false },
      stops: [
        {
          seq: 0,
          kind: 'origin',
          label: 'Kaslik',
          point: { lat: 33.98, lng: 35.63 },
          etaAt: '2026-12-16T05:30:00+00:00',
          promisedAt: null,
          status: 'pending',
          rider: null,
        },
        {
          seq: 1,
          kind: 'pickup',
          label: 'Zouk Mosbeh roundabout',
          point: { lat: 33.95, lng: 35.61 },
          etaAt: '2026-12-16T05:41:00+00:00',
          promisedAt: '2026-12-16T05:41:00+00:00',
          status: 'pending',
          rider: { id: RIDER, firstName: 'Maya', lastName: 'Khoury', verified: true },
        },
        {
          seq: 2,
          kind: 'pickup',
          label: 'Jounieh highway exit',
          point: { lat: 33.97, lng: 35.62 },
          etaAt: '2026-12-16T05:45:00+00:00',
          promisedAt: '2026-12-16T05:45:00+00:00',
          status: 'pending',
          rider: { id: CO_RIDER, firstName: 'Nour', lastName: 'Salameh', verified: false },
        },
        {
          seq: 3,
          kind: 'destination',
          label: 'CST Mar Roukoz',
          point: { lat: 33.87, lng: 35.56 },
          etaAt: '2026-12-16T05:52:00+00:00',
          promisedAt: null,
          status: 'pending',
          rider: null,
        },
      ],
      coRiders: [{ id: CO_RIDER, firstName: 'Nour', lastName: 'Salameh', verified: false }],
      myBooking: {
        id: BOOKING,
        status: 'confirmed',
        pickupLabel: 'Zouk Mosbeh roundabout',
        plannedEtaAt: '2026-12-16T05:41:00+00:00',
        promisedAt: '2026-12-16T05:41:00+00:00',
        changed: true,
      },
    });
  });

  it('reads a hidden driver, no route, no co-rider and a past seat from the campus', () => {
    const parsed = parsePassengerTrip({
      ...answer,
      direction: 'from_campus',
      latest_arrival_at: null,
      route: null,
      driver: null,
      co_riders: [],
      my_booking: {
        ...answer.my_booking,
        status: 'completed',
        planned_eta_at: null,
        promised_at: null,
        changed: false,
      },
    });
    expect(parsed).toMatchObject({
      direction: 'from_campus',
      latestArrivalAt: null,
      route: null,
      driver: null,
      coRiders: [],
      myBooking: { status: 'completed', plannedEtaAt: null, promisedAt: null, changed: false },
    });
  });

  it('drops the keys the screens do not use', () => {
    const parsed = parsePassengerTrip({
      ...answer,
      role: 'student',
      faculty: 'ESIB',
      co_riders: [{ ...nour, email: 'nour.salameh@demo.usj.test' }],
      stops: [{ ...stops[1], rider: { ...maya, badge: 'staff' }, booking_id: BOOKING }],
    });
    expect(parsed).not.toBeNull();
    expect(Object.keys(parsed ?? {})).not.toContain('role');
    expect(Object.keys(parsed ?? {})).not.toContain('faculty');
    expect(Object.keys(parsed?.coRiders[0] ?? {})).not.toContain('email');
    expect(Object.keys(parsed?.stops[0] ?? {})).not.toContain('booking_id');
    expect(Object.keys(parsed?.stops[0]?.rider ?? {})).not.toContain('badge');
  });

  it("is null for another relation's answer or a malformed one", () => {
    for (const bad of [
      null,
      { ...answer, relation: 'driver' },
      { ...answer, relation: 'requester' },
      { ...answer, id: 'trip-1' },
      { ...answer, status: 'flying' },
      { ...answer, seats_left: -1 },
      { ...answer, latest_arrival_at: null },
      { ...answer, direction: 'from_campus' },
      { ...answer, driver: { ...answer.driver, verified: 'yes' } },
      { ...answer, stops: [{ ...stops[1], rider: { ...maya, first_name: '' } }] },
      { ...answer, stops: [{ ...stops[1], status: 'removed' }] },
      { ...answer, co_riders: [null] },
      { ...answer, my_booking: undefined },
      { ...answer, my_booking: { ...answer.my_booking, status: 'cancelled_by_passenger' } },
      { ...answer, my_booking: { ...answer.my_booking, changed: 'yes' } },
    ]) {
      expect(parsePassengerTrip(bad)).toBeNull();
    }
  });

  it("is null for the driver's page, and the driver's parser is null for the passenger's", () => {
    expect(parsePassengerTrip({ ...answer, relation: 'driver' })).toBeNull();
    expect(parseDriverTrip(answer)).toBeNull();
  });
});
