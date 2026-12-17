// The map data of M26 and M23 (05 §4.9, M26, M23; 08 V-9; JD1): what each viewer's map draws, from the trip the
// screen already holds. Pure. A rider's stop other than the viewer's own is never a marker before acceptance.
import type { DriverTrip, RequesterTrip, SearchTrip } from '@cousj/api-client';
import { decodePolyline } from '../../lib/polyline';
import { driverTripMap, requesterTripMap, searchTripMap } from '../trip-map';

const KASLIK = { lat: 33.9822, lng: 35.6178 };
const CST = { lat: 33.8653, lng: 35.5632 };
const MINE = { lat: 33.96512, lng: 35.61234 };
const OTHER = { lat: 33.91, lng: 35.59 };
// Two pieces of one route, as B33 part 2d cuts it around a rider's circle.
const PART_A = 'wyzmEssnyE_@?';
const PART_B = '_p~iF~ps|U_ulLnnqC';

const end = (kind: 'origin' | 'destination', point: { lat: number; lng: number } | null) => ({
  kind,
  label: kind,
  point,
});

const requester = (over: Partial<RequesterTrip> = {}): RequesterTrip =>
  ({
    relation: 'requester',
    direction: 'to_campus',
    campus: { id: 'c', code: 'CST', shortName: 'CST Mar Roukoz' },
    routeParts: [PART_A, PART_B],
    ends: [end('origin', KASLIK), end('destination', CST)],
    stops: [
      { type: 'area', kind: 'pickup', centre: OTHER, radiusM: 500, count: 1, locality: null },
      { type: 'point', kind: 'pickup', point: OTHER, locality: null },
    ],
    myRequest: { id: 'r', pickupLabel: 'Zouk', pickup: MINE, note: null, expiresAt: 'x' },
    ...over,
  }) as unknown as RequesterTrip;

const driver = (over: Partial<DriverTrip> = {}): DriverTrip =>
  ({
    relation: 'driver',
    direction: 'to_campus',
    campus: { id: 'c', code: 'CST', shortName: 'CST Mar Roukoz' },
    route: PART_A,
    stops: [
      { seq: 0, kind: 'origin', label: 'Home', point: KASLIK },
      { seq: 1, kind: 'pickup', label: 'A', point: OTHER },
      { seq: 2, kind: 'pickup', label: 'B', point: null },
      { seq: 3, kind: 'destination', label: 'CST', point: CST },
    ],
    ...over,
  }) as unknown as DriverTrip;

const search = (over: Partial<SearchTrip> = {}): SearchTrip =>
  ({
    tripId: 't1',
    direction: 'to_campus',
    routeParts: [PART_A],
    stops: [
      { type: 'end', seq: 0, kind: 'origin', label: 'x', point: KASLIK },
      { type: 'area', kind: 'pickup', centre: OTHER, radiusM: 500, count: 1, locality: null },
      { type: 'end', seq: 9, kind: 'destination', label: 'y', point: CST },
    ],
    ...over,
  }) as unknown as SearchTrip;

describe('driverTripMap (the driver sees exact stops, 08 V-4)', () => {
  it('draws the route, the start, the numbered pickups that have a point, and the campus', () => {
    const map = driverTripMap(driver());
    expect(map?.parts).toEqual([decodePolyline(PART_A)]);
    expect(map?.departure).toEqual(KASLIK);
    expect(map?.stops).toEqual([{ at: OTHER, n: 1 }]);
    expect(map?.campus).toEqual({ at: CST, code: 'CST' });
    expect(map?.myStop).toBeUndefined();
  });

  it('a trip from the campus has no start marker and the campus is its origin', () => {
    const map = driverTripMap(
      driver({
        direction: 'from_campus',
        stops: [
          { seq: 0, kind: 'origin', label: 'CST', point: CST },
          { seq: 1, kind: 'dropoff', label: 'A', point: OTHER },
        ],
      } as Partial<DriverTrip>),
    );
    expect(map?.departure).toBeUndefined();
    expect(map?.campus.at).toEqual(CST);
    expect(map?.stops).toEqual([{ at: OTHER, n: 1 }]);
  });

  it('draws no line before the route is known, and no map with no campus point', () => {
    expect(driverTripMap(driver({ route: null }))?.parts).toEqual([]);
    expect(
      driverTripMap(
        driver({
          stops: [{ seq: 0, kind: 'origin', label: 'H', point: KASLIK }],
        } as Partial<DriverTrip>),
      ),
    ).toBeNull();
  });

  it('drops a polyline that does not decode instead of drawing a wrong line', () => {
    expect(driverTripMap(driver({ route: '!!!' }))?.parts).toEqual([]);
  });
});

describe('requesterTripMap (a pending request: V-9, one own pin)', () => {
  it('draws each route piece as its own line, the start, my pin and the campus', () => {
    const map = requesterTripMap(requester());
    expect(map?.parts).toEqual([decodePolyline(PART_A), decodePolyline(PART_B)]);
    expect(map?.departure).toEqual(KASLIK);
    expect(map?.myStop).toEqual(MINE);
    expect(map?.campus).toEqual({ at: CST, code: 'CST' });
  });

  it('never draws another rider as a marker, area or point', () => {
    const map = requesterTripMap(requester());
    expect(map?.stops).toEqual([]);
    expect(JSON.stringify(map)).not.toContain(String(OTHER.lat));
  });

  it('a trip from the campus has no start marker; with no campus point there is no map', () => {
    const from = requesterTripMap(
      requester({
        direction: 'from_campus',
        ends: [end('origin', CST), end('destination', KASLIK)],
      }),
    );
    expect(from?.departure).toBeUndefined();
    expect(from?.campus.at).toEqual(CST);
    expect(
      requesterTripMap(requester({ ends: [end('origin', KASLIK), end('destination', null)] })),
    ).toBeNull();
  });
});

describe('searchTripMap (M23 and a prospect on M26)', () => {
  it('draws the selected result’s line with my searched point and the campus', () => {
    const map = searchTripMap([search()], 't1', 'CST', MINE);
    expect(map?.parts).toEqual([decodePolyline(PART_A)]);
    expect(map?.departure).toEqual(KASLIK);
    expect(map?.myStop).toEqual(MINE);
    expect(map?.campus).toEqual({ at: CST, code: 'CST' });
  });

  it('never draws another rider’s area or point', () => {
    const map = searchTripMap([search()], 't1', 'CST', MINE);
    expect(map?.stops).toEqual([]);
    expect(JSON.stringify(map)).not.toContain(String(OTHER.lat));
  });

  it('with no selected result it draws the campus and my point only', () => {
    const map = searchTripMap([search()], null, 'CST', MINE);
    expect(map?.parts).toEqual([]);
    expect(map?.departure).toBeUndefined();
    expect(map?.campus.at).toEqual(CST);
  });

  it('takes the campus from any row, and gives no map when no row knows it', () => {
    const bare = search({ tripId: 't0', stops: [] } as Partial<SearchTrip>);
    expect(searchTripMap([bare, search()], 't0', 'CST', MINE)?.campus.at).toEqual(CST);
    expect(searchTripMap([bare], 't0', 'CST', MINE)).toBeNull();
    expect(searchTripMap([], null, 'CST', MINE)).toBeNull();
  });
});
