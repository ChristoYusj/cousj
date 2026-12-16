// M26's route wired (05 M26, §3.2 `(app)/trip/[tripId]/index.tsx`; B28 part 4, B31): it reads get_trip under
// 05 §4.4's 10 s and shows the driver's sheet for the driver relation; any other answer is the passenger's page
// (B31's PassengerTrip): the requester's page for a member with a request, null for not_found (a prospect, or a
// trip the member may not see) and for an id that is not a UUID (no call). Another failure is an ErrorState
// with Try again. The requests row opens the Requests tab; PassengerTrip's onChanged reads the trip again; the
// link's `show=driver` reaches it. The Supabase client is a fake that answers as postgrest-js does;
// PassengerTrip is a probe (B31's own tests cover it). Queried by role and name. B36 part 4c: the driver's
// Edit trip row opens M30, and the page reads the trip again when it comes back into view (after M30).
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderWithI18n } from '../../../test/render';
import { TripRoute } from '../screens/TripRoute';

type Answer = { data: unknown; error: unknown; status: number };
type Call = { name: string; args: unknown; signal: AbortSignal };

const mockCalls: Call[] = [];
let mockRespond: (call: Call) => Promise<Answer>;
const mockPush = jest.fn<undefined, [unknown]>();
let mockParams: Record<string, string> = {};
const mockPassenger = jest.fn<null, [Record<string, unknown>]>(() => null);
let mockFocus: (() => void) | undefined;

jest.mock('../../../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: (name: string, args?: unknown) => ({
      abortSignal: (signal: AbortSignal) => {
        const call = { name, args, signal };
        mockCalls.push(call);
        return mockRespond(call);
      },
    }),
  }),
}));
jest.mock('../screens/PassengerTrip', () => ({
  PassengerTrip: (props: Record<string, unknown>) => mockPassenger(props),
}));
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
  // The page reads the trip again when it comes back into view: the tests focus it by hand.
  useFocusEffect: (effect: () => void) => {
    mockFocus = effect;
  },
}));

const TRIP = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const CAMPUS = '0b5a3c1e-7d2f-4e8a-9c6b-1f2e3d4c5b6a';
const DRIVER = '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f';
const REQUEST = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';

/** get_trip's driver page as the B28 migration builds it. */
const driverPage = {
  relation: 'driver',
  id: TRIP,
  status: 'scheduled',
  is_full: false,
  direction: 'to_campus',
  campus: { id: CAMPUS, code: 'CST', short_name: 'CST Mar Roukoz' },
  departure_at: '2026-12-16T05:30:00+00:00',
  latest_arrival_at: '2026-12-16T06:10:00+00:00',
  planned_arrival_at: '2026-12-16T05:52:00+00:00',
  seats_total: 3,
  seats_left: 2,
  edit_seq: 1,
  route_version: 0,
  route_status: 'ready',
  notes: null,
  route: null,
  driver: { id: DRIVER, first_name: 'Maya', last_name: 'Khoury', verified: false },
  stops: [],
  co_riders: [],
  pending_requests_count: 1,
};
/** get_trip's requester page as the B31 migration builds it. */
const requesterPage = {
  relation: 'requester',
  id: TRIP,
  status: 'scheduled',
  is_full: false,
  direction: 'to_campus',
  campus: { id: CAMPUS, code: 'CST', short_name: 'CST Mar Roukoz' },
  departure_at: '2026-12-16T05:20:00+00:00',
  latest_arrival_at: '2026-12-16T05:55:00+00:00',
  seats_left: 2,
  edit_seq: 0,
  route_version: 1,
  notes: null,
  route: null,
  driver: { id: DRIVER, first_name: 'Maya', last_name: 'Khoury', verified: true },
  ends: [
    { kind: 'origin', label: 'Jounieh, Kaslik', point: { lat: 33.98, lng: 35.62 } },
    { kind: 'destination', label: 'CST Mar Roukoz', point: { lat: 33.87, lng: 35.56 } },
  ],
  stops: [],
  my_request: {
    id: REQUEST,
    status: 'pending',
    pickup_label: 'Dbayeh, highway exit',
    pickup: { lat: 33.94, lng: 35.59 },
    note: null,
    expires_at: '2026-12-16T05:05:00+00:00',
  },
  est_pickup_eta_at: '2026-12-16T05:31:00+00:00',
};

const ok = (data: unknown): Answer => ({ data, error: null, status: 200 });
const raised = (code: string, status: number, detail: object = {}): Answer => ({
  data: null,
  error: { code: `PT${String(status)}`, message: code, details: JSON.stringify(detail) },
  status,
});
const noAnswer: Answer = {
  data: null,
  error: { message: 'TypeError: Network request failed' },
  status: 0,
};
const lastPassenger = () => mockPassenger.mock.lastCall?.[0];

beforeEach(() => {
  mockCalls.length = 0;
  mockRespond = () => Promise.resolve(ok(driverPage));
  mockPush.mockClear();
  mockPassenger.mockClear();
  mockParams = { tripId: TRIP };
  mockFocus = undefined;
});

describe('TripRoute (M26 wired)', () => {
  it("reads get_trip and shows the driver's sheet", async () => {
    await renderWithI18n(<TripRoute />);
    expect(await screen.findByText(/^Leaves \d\d:\d\d · at CST by \d\d:\d\d$/)).toBeOnTheScreen();
    expect(mockCalls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'get_trip', args: { p_trip_id: TRIP } },
    ]);
    expect(mockPassenger).not.toHaveBeenCalled();
  });

  it('opens the Requests tab from the requests row', async () => {
    await renderWithI18n(<TripRoute />);
    await fireEvent.press(await screen.findByRole('button', { name: /1 request waiting/ }));
    expect(mockPush).toHaveBeenCalledWith('/requests');
  });

  it("hands a requester's page to the passenger's view, with show=driver", async () => {
    mockRespond = () => Promise.resolve(ok(requesterPage));
    mockParams = { tripId: TRIP, show: 'driver' };
    await renderWithI18n(<TripRoute />);
    await waitFor(() => expect(lastPassenger()).toMatchObject({ tripId: TRIP, showDriver: true }));
    expect(lastPassenger()?.['page']).toMatchObject({ relation: 'requester', id: TRIP });
  });

  it('hands not_found to the passenger view as no page', async () => {
    mockRespond = () => Promise.resolve(raised('not_found', 404, { field: 'trip_id' }));
    await renderWithI18n(<TripRoute />);
    await waitFor(() =>
      expect(lastPassenger()).toMatchObject({ tripId: TRIP, page: null, showDriver: false }),
    );
  });

  it('reads the trip again when the passenger view says it changed', async () => {
    mockRespond = () => Promise.resolve(ok(requesterPage));
    await renderWithI18n(<TripRoute />);
    await waitFor(() => expect(lastPassenger()).toBeDefined());
    const onChanged = lastPassenger()?.['onChanged'] as () => void;
    await act(() => {
      onChanged();
    });
    await waitFor(() => expect(mockCalls).toHaveLength(2));
  });

  it('makes no call for an id that is not a UUID, and shows no page', async () => {
    mockParams = { tripId: 'not-a-trip' };
    await renderWithI18n(<TripRoute />);
    await waitFor(() => expect(lastPassenger()).toMatchObject({ page: null }));
    expect(mockCalls).toEqual([]);
  });

  it('shows an error with Try again, which reads again', async () => {
    mockRespond = () => Promise.resolve(noAnswer);
    await renderWithI18n(<TripRoute />);
    const retry = await screen.findByRole('button', { name: 'Try again' });
    mockRespond = () => Promise.resolve(ok(driverPage));
    await fireEvent.press(retry);
    expect(await screen.findByText(/^Leaves \d\d:\d\d · at CST by \d\d:\d\d$/)).toBeOnTheScreen();
    expect(mockCalls).toHaveLength(2);
  });

  it('an error has Get help, which opens M67 (B26)', async () => {
    mockRespond = () => Promise.resolve(noAnswer);
    await renderWithI18n(<TripRoute />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Get help' }));
    expect(mockPush).toHaveBeenLastCalledWith('/help');
  });

  describe("the driver's Edit trip (B36 part 4c)", () => {
    it('opens Edit trip (M30) from its row', async () => {
      await renderWithI18n(<TripRoute />);
      await fireEvent.press(await screen.findByRole('button', { name: 'Edit trip' }));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/trip/[tripId]/edit',
        params: { tripId: TRIP },
      });
    });

    it('reads the trip again when the page comes back into view, not on its first focus', async () => {
      await renderWithI18n(<TripRoute />);
      await screen.findByRole('button', { name: 'Edit trip' });
      await act(() => mockFocus?.());
      expect(mockCalls).toHaveLength(1);
      await act(() => mockFocus?.());
      await waitFor(() => expect(mockCalls).toHaveLength(2));
    });
  });
});
