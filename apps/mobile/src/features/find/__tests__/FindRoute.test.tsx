// M22 wired (05 M22, S0-90; B30): the `(app)/find` route's screen. The campuses and the Recent rows come from their
// hooks (faked here); a campus given by the route is chosen already; the place row pushes M17 with the purpose,
// the direction and the campus, and the point M17 confirmed (lib/pin-result.ts) is taken when M22 is focused
// again; Search keeps the search in the find session and pushes the results. Nothing calls the server on its own.
import { act, fireEvent, screen } from '@testing-library/react-native';
import type { Campus } from '@cousj/api-client';
import { putPinResult, takePinResult } from '../../../lib/pin-result';
import { renderWithI18n } from '../../../test/render';
import { currentSearch, forgetFind } from '../session';
import { FindRoute } from '../screens/FindRoute';

const mockPush = jest.fn<undefined, [unknown]>();
const mockBack = jest.fn<undefined, []>();
let mockParams: Record<string, string> = {};
let mockFocus: (() => void) | null = null;

// The find session listens for a sign-out on the app's client: a client with only that.
jest.mock('../../../lib/supabase', () => ({
  getSupabase: () => ({
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: jest.fn() } } }),
    },
  }),
}));
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  // M22 takes the point when it is focused: the tests focus it by hand.
  useFocusEffect: (effect: () => void) => {
    mockFocus = effect;
  },
}));

const CAMPUSES: Campus[] = [
  {
    id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
    code: 'CXA',
    short_name: 'CXA North Hill',
    name: 'Health Sciences Campus',
    aliases: [],
    address: 'North Hill, Rue des Pins',
    sort: 1,
  },
];
const CXA = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

let mockCampuses: unknown = { status: 'ready', campuses: CAMPUSES };
jest.mock('../../campuses', () => ({
  useActiveCampuses: () => ({ query: mockCampuses, retry: jest.fn() }),
}));
jest.mock('../search-queries', () => ({
  useRecentCampuses: () => ({ query: { status: 'ready', campuses: [] }, retry: jest.fn() }),
}));

const POINT = { label: 'Zouk Mosbeh, main road', lat: 33.96512, lng: 35.61234 };

async function setTime(iso: string) {
  const [field] = screen
    .getAllByRole('button')
    .filter((b) => /^(Arrive at|Leave) CXA North Hill/.test(String(b.props.accessibilityLabel)));
  if (field === undefined) throw new Error('no time field');
  await fireEvent.press(field);
  await fireEvent(screen.getByTestId('find.time-picker'), 'change', {
    nativeEvent: { timestamp: Date.parse(iso), utcOffset: 180 },
  });
}

describe('FindRoute (M22 wired)', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockParams = {};
    mockFocus = null;
    mockCampuses = { status: 'ready', campuses: CAMPUSES };
    forgetFind();
    takePinResult('pickup');
    takePinResult('dropoff');
  });

  it('shows the title and the campus step, then the trip step with the campus the route gives', async () => {
    await renderWithI18n(<FindRoute />);
    expect(screen.getByRole('header', { name: 'Where to?' })).toBeOnTheScreen();
    expect(screen.getByText('CXA North Hill')).toBeOnTheScreen();
    await screen.unmount();
    mockParams = { campus: CXA };
    await renderWithI18n(<FindRoute />);
    expect(screen.getByRole('button', { name: 'Search' })).toBeDisabled();
  });

  it('opens the pin picker for the pickup with the direction and the campus', async () => {
    mockParams = { campus: CXA };
    await renderWithI18n(<FindRoute />);
    const [place] = screen
      .getAllByRole('button')
      .filter((b) => /pickup point|drop-off point/.test(String(b.props.accessibilityLabel)));
    if (place === undefined) throw new Error('no place row');
    await fireEvent.press(place);
    const pushed = mockPush.mock.calls[0]?.[0] as { pathname: string; params: object };
    expect(pushed.pathname).toBe('/pin');
    expect(pushed.params).toEqual({
      purpose: expect.stringMatching(/^(pickup|dropoff)$/) as unknown,
      direction: expect.stringMatching(/^(to_campus|from_campus)$/) as unknown,
      campus: CXA,
    });
    // The pin's own coordinates never travel in the route.
    expect(JSON.stringify(pushed)).not.toMatch(/lat|lng/);
  });

  it('takes the confirmed point once on focus, then searches with it and opens the results', async () => {
    mockParams = { campus: CXA };
    await renderWithI18n(<FindRoute />);
    // The direction of the hour decides the purpose: put the point for both, as M17 would for one.
    putPinResult('pickup', POINT);
    putPinResult('dropoff', POINT);
    await act(() => mockFocus?.());
    expect(await screen.findByText(POINT.label)).toBeOnTheScreen();
    await setTime('2026-12-16T05:55:00Z');
    await fireEvent.press(screen.getByRole('button', { name: 'Search' }));
    expect(mockPush.mock.calls.at(-1)).toEqual(['/find/results']);
    const search = currentSearch();
    expect(search?.query.campusId).toBe(CXA);
    expect(search?.query.pin).toEqual({ lat: POINT.lat, lng: POINT.lng });
    expect(search?.query.localTime).toBe('07:55');
    expect(search?.campus).toEqual({ shortName: 'CXA North Hill', code: 'CXA' });
    expect(search?.place.label).toBe(POINT.label);
  });

  // Review (Tue 15 Dec 2026): a double tap on Search is one search (search_trips is rate-limited, 08 §14.2).
  it('opens the results once for a double tap on Search, and again after coming back', async () => {
    mockParams = { campus: CXA };
    await renderWithI18n(<FindRoute />);
    putPinResult('pickup', POINT);
    putPinResult('dropoff', POINT);
    await act(() => mockFocus?.());
    await setTime('2026-12-16T05:55:00Z');
    const search = screen.getByRole('button', { name: 'Search' });
    await fireEvent.press(search);
    await fireEvent.press(search);
    expect(mockPush.mock.calls).toEqual([['/find/results']]);
    await act(() => mockFocus?.());
    await fireEvent.press(search);
    expect(mockPush.mock.calls).toEqual([['/find/results'], ['/find/results']]);
  });

  it('shows the error with Try again when the campuses cannot be read', async () => {
    mockCampuses = { status: 'error', error: { code: 'network', params: {} }, retrying: false };
    await renderWithI18n(<FindRoute />);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
  });

  it('the campuses error has Get help, which opens M67 (B26)', async () => {
    mockCampuses = { status: 'error', error: { code: 'network', params: {} }, retrying: false };
    await renderWithI18n(<FindRoute />);
    await fireEvent.press(screen.getByRole('button', { name: 'Get help' }));
    expect(mockPush).toHaveBeenLastCalledWith('/help');
  });

  it('goes back from the top bar', async () => {
    await renderWithI18n(<FindRoute />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
