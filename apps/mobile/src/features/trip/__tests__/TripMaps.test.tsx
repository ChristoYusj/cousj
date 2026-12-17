// The fixed route map behind M26 (05 §4.9, M26; 08 V-9; JD1): the driver's page draws the route, the start, the
// numbered stops and the campus; a passenger's page (a pending request, or a prospect from M23) draws the route,
// the start, the campus and only the viewer's own pin, never another rider's stop; with no campus point there is
// no map. The map is a probe that records what it was given (as TripDayRoute's test does).
import type { DriverTrip, RequesterTrip, SearchTrip } from '@cousj/api-client';
import { screen } from '@testing-library/react-native';
import { renderWithI18n } from '../../../test/render';
import { forgetFind, rememberResults, startSearch, currentSearch } from '../../find';
import { DriverTripPage } from '../screens/DriverTripPage';
import { PassengerTrip } from '../screens/PassengerTrip';

const mockMap = jest.fn<undefined, [{ data: Record<string, unknown> }]>();
jest.mock('../../../map', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ...jest.requireActual<object>('../../../map'),
    TripRouteMap: (props: { data: Record<string, unknown> }) => {
      mockMap(props);
      return <View testID="trip-route-map" />;
    },
  };
});
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('../trip-writes', () => ({
  useCancelTerms: () => ({ query: { status: 'loading' }, refetch: jest.fn() }),
  useCancelTrip: () => ({ submitting: false, cancel: jest.fn() }),
}));
jest.mock('../request-mutations', () => ({
  useRequestSeat: () => ({ submitting: false, request: jest.fn() }),
  useWithdrawRequest: () => ({ submitting: false, withdraw: jest.fn() }),
}));
jest.mock('../../../lib/supabase', () => ({
  getSupabase: () => ({
    auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: jest.fn() } } }) },
  }),
}));

const TRIP = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const CAMPUS = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const NOW = new Date('2026-12-15T16:00:00Z');
const KASLIK = { lat: 33.9822, lng: 35.6178 };
const CST = { lat: 33.8653, lng: 35.5632 };
const MINE = { lat: 33.96512, lng: 35.61234 };
const OTHER = { lat: 33.91, lng: 35.59 };
const PLACE = { label: 'Zouk Mosbeh, main road', ...MINE };
const campus = { id: CAMPUS, code: 'CST', shortName: 'CST Mar Roukoz' };

const driver = {
  relation: 'driver',
  id: TRIP,
  status: 'scheduled',
  isFull: false,
  direction: 'to_campus',
  campus,
  departureAt: '2026-12-16T05:20:00Z',
  latestArrivalAt: '2026-12-16T05:55:00Z',
  plannedArrivalAt: null,
  seatsTotal: 3,
  seatsLeft: 2,
  editSeq: 0,
  routeVersion: 1,
  routeStatus: 'ready',
  notes: null,
  route: 'wyzmEssnyE_@?',
  driver: { id: 'd', firstName: 'Maya', lastName: 'Khoury', verified: true },
  stops: [
    {
      seq: 0,
      kind: 'origin',
      label: 'Home',
      point: KASLIK,
      etaAt: null,
      promisedAt: null,
      status: 'pending',
    },
    {
      seq: 1,
      kind: 'pickup',
      label: 'A',
      point: OTHER,
      etaAt: null,
      promisedAt: null,
      status: 'pending',
    },
    {
      seq: 2,
      kind: 'destination',
      label: 'CST',
      point: CST,
      etaAt: null,
      promisedAt: null,
      status: 'pending',
    },
  ],
  pendingRequestsCount: 0,
  boardingAt: null,
  startedAt: null,
  arrivedAt: null,
  seats: [],
} as unknown as DriverTrip;

const requester = {
  relation: 'requester',
  id: TRIP,
  status: 'scheduled',
  isFull: false,
  direction: 'to_campus',
  campus,
  departureAt: '2026-12-16T05:20:00+00:00',
  latestArrivalAt: '2026-12-16T05:55:00+00:00',
  seatsLeft: 2,
  editSeq: 0,
  routeVersion: 1,
  notes: null,
  routeParts: ['wyzmEssnyE_@?'],
  driver: { id: 'd', firstName: 'Maya', lastName: 'Khoury', verified: true },
  ends: [
    { kind: 'origin', label: 'Home', point: KASLIK },
    { kind: 'destination', label: 'CST', point: CST },
  ],
  stops: [{ type: 'point', kind: 'pickup', point: OTHER, locality: null }],
  myRequest: { id: 'r', pickupLabel: PLACE.label, pickup: MINE, note: null, expiresAt: 'x' },
  estPickupEtaAt: '2026-12-16T05:41:00+00:00',
} as unknown as RequesterTrip;

const row = {
  tripId: TRIP,
  routeVersion: 1,
  direction: 'to_campus',
  campusId: CAMPUS,
  departureAt: '2026-12-16T05:20:00+00:00',
  latestArrivalAt: '2026-12-16T05:55:00+00:00',
  seatsLeft: 2,
  homeLabel: 'Jounieh',
  routeParts: ['wyzmEssnyE_@?'],
  driver: { firstName: 'Maya', lastName: 'Khoury', verified: true },
  estDetourS: 240,
  timeDeltaS: 0,
  routeFraction: 0.4,
  estPickupEtaAt: '2026-12-16T05:41:00+00:00',
  stops: [
    { type: 'end', seq: 0, kind: 'origin', label: 'Home', point: KASLIK },
    { type: 'point', kind: 'pickup', point: OTHER, locality: null },
    { type: 'end', seq: 9, kind: 'destination', label: 'CST', point: CST },
  ],
} as unknown as SearchTrip;

const lastData = () => mockMap.mock.lastCall?.[0].data;

describe('the fixed route map behind M26', () => {
  beforeEach(() => {
    mockMap.mockClear();
    forgetFind();
  });

  it("the driver's page draws the route, the start, the numbered stops and the campus", async () => {
    await renderWithI18n(<DriverTripPage trip={driver} now={NOW} onChanged={jest.fn()} />);
    expect(screen.getByTestId('trip-route-map')).toBeOnTheScreen();
    expect(lastData()).toMatchObject({
      departure: KASLIK,
      stops: [{ at: OTHER, n: 1 }],
      campus: { at: CST, code: 'CST' },
    });
  });

  it("a pending request's page draws my own pin and no other rider", async () => {
    await renderWithI18n(
      <PassengerTrip tripId={TRIP} page={requester} onChanged={jest.fn()} now={NOW} />,
    );
    expect(screen.getByTestId('trip-route-map')).toBeOnTheScreen();
    expect(lastData()).toMatchObject({ myStop: MINE, stops: [], campus: { at: CST, code: 'CST' } });
    expect(JSON.stringify(lastData())).not.toContain(String(OTHER.lat));
  });

  it("a prospect's page draws the route M23 showed with the searched point, and no other rider", async () => {
    startSearch({
      query: {
        direction: 'to_campus',
        campusId: CAMPUS,
        pin: MINE,
        localDate: '2026-12-16',
        localTime: '07:55',
      },
      campus: { shortName: 'CST Mar Roukoz', code: 'CST' },
      place: PLACE,
    });
    const search = currentSearch();
    if (search === null) throw new Error('no search');
    rememberResults(search, [row]);
    await renderWithI18n(
      <PassengerTrip tripId={TRIP} page={null} onChanged={jest.fn()} now={NOW} />,
    );
    expect(lastData()).toMatchObject({ myStop: MINE, stops: [], campus: { at: CST, code: 'CST' } });
    expect(JSON.stringify(lastData())).not.toContain(String(OTHER.lat));
  });

  it('draws no map when the trip has no campus point', async () => {
    const bare: RequesterTrip = {
      ...requester,
      ends: [requester.ends[0], { ...requester.ends[1], point: null }],
    };
    await renderWithI18n(
      <PassengerTrip tripId={TRIP} page={bare} onChanged={jest.fn()} now={NOW} />,
    );
    expect(screen.queryByTestId('trip-route-map')).toBeNull();
  });
});
