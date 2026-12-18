// What M29's map draws (05 M29, S0-108; 08 V-4): the driver's current route and ends, the route through the new
// stop dashed, and the requester's exact point. Pure. A route that does not decode is left out, never drawn wrong.
import type { DriverTrip, PassengerTrip } from '@cousj/api-client';
import { requestMapData } from '../request-map';

const point = (lat: number) => ({ lat, lng: 35.56 });
const trip = (over: Partial<DriverTrip> = {}) =>
  ({
    relation: 'driver',
    direction: 'to_campus',
    campus: { id: 'c', code: 'CST', shortName: 'CST Mar Roukoz' },
    route: '_p~iF~ps|U_ulLnnqC',
    stops: [
      { seq: 0, kind: 'origin', label: 'Kaslik', point: point(33.98) },
      { seq: 1, kind: 'pickup', label: 'Jdeideh', point: point(33.9) },
      { seq: 2, kind: 'destination', label: 'CST', point: point(33.87) },
    ],
    ...over,
  }) as unknown as DriverTrip;

describe('requestMapData', () => {
  it('keeps the current route, the start and the campus, with no numbered stop (the new one has none)', () => {
    const data = requestMapData(trip(), '_p~iF~ps|U', point(33.91));
    expect(data?.base.parts).toHaveLength(1);
    expect(data?.base.departure).toEqual(point(33.98));
    expect(data?.base.campus).toEqual({ at: point(33.87), code: 'CST' });
    expect(data?.base.stops).toEqual([]);
  });

  it('decodes the quote route as the dashed preview and carries the requester point', () => {
    const data = requestMapData(trip(), '_p~iF~ps|U_ulLnnqC', point(33.91));
    expect(data?.preview).toHaveLength(2);
    expect(data?.pin).toEqual(point(33.91));
  });

  it('has no preview before the quote is in or when it does not decode, and no pin without a point', () => {
    expect(requestMapData(trip(), undefined, point(33.91))?.preview).toBeUndefined();
    expect(requestMapData(trip(), '', point(33.91))?.preview).toBeUndefined();
    expect(requestMapData(trip(), '_p~iF~ps|U', null)?.pin).toBeUndefined();
  });

  it('is null for anyone but the driver, and while the campus has no point', () => {
    expect(
      requestMapData({ relation: 'passenger' } as unknown as PassengerTrip, undefined, null),
    ).toBeNull();
    expect(requestMapData(null, undefined, null)).toBeNull();
    expect(requestMapData(trip({ stops: [] }), undefined, null)).toBeNull();
  });
});
