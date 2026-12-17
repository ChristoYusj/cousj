// M17 wired (05 M17; B27 part 2a): what `(app)/pin.tsx?purpose&direction&campus` shows. The point under the pin
// is checked through trip-quote's `pin` mode (quotePin) once the camera has rested for 400 ms, the older ask is
// aborted when it moves, and the place, the drive time or the refusal's words show on the sheet. Confirm puts
// the snapped point (the pin's own point when the router gave none) in lib/pin-result and goes back. The
// Supabase client is a fake of functions.invoke; the map is the library's stand-in; the campus list is a fake.
// The points are the fixtures' own, and no coordinate is read off the screen.
import type { Campus } from '@cousj/api-client';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { takePinResult } from '../../../lib/pin-result';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import { PinPickerRoute } from '../screens/PinPickerRoute';

type Call = { name: string; body: Record<string, unknown>; signal: AbortSignal };
type Answer = { data: unknown; error: unknown; response?: Response };

const mockCalls: Call[] = [];
let mockRespond: (call: Call) => Promise<Answer>;
const mockBack = jest.fn<undefined, []>();
let mockParams: Record<string, string> = {};
let mockCampuses: { status: 'ready'; campuses: Campus[] } | { status: 'loading' };

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@maplibre/maplibre-react-native', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const { useImperativeHandle } = jest.requireActual<typeof import('react')>('react');
  return {
    Map: (props: Record<string, unknown>) => <View testID="maplibre-map" {...props} />,
    Camera: ({ ref }: { ref?: import('react').Ref<unknown> }) => {
      useImperativeHandle(ref, () => ({ easeTo: jest.fn(), zoomTo: jest.fn() }));
      return <View testID="maplibre-camera" />;
    },
    UserLocation: () => <View testID="maplibre-user-location" />,
    LocationManager: { requestPermissions: jest.fn() },
  };
});
jest.mock('../../../map/map-config', () => ({
  ...jest.requireActual<object>('../../../map/map-config'),
  useMapUrls: () => ({
    tilesUrl: 'https://tiles.example.test/planet',
    glyphsUrl: 'https://tiles.example.test/fonts',
    spriteUrl: 'https://tiles.example.test/sprites/liberty',
  }),
}));
jest.mock('../../../lib/supabase', () => ({
  getSupabase: () => ({
    functions: {
      invoke: (name: string, options: { body: Record<string, unknown>; signal: AbortSignal }) => {
        const call = { name, body: options.body, signal: options.signal };
        mockCalls.push(call);
        return mockRespond(call);
      },
    },
  }),
}));
jest.mock('../../campuses', () => ({
  useActiveCampuses: () => ({ query: mockCampuses, retry: jest.fn() }),
}));
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  useRouter: () => ({ back: mockBack, push: jest.fn(), replace: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));

const HIDDEN = { includeHiddenElements: true };
const CAMPUS: Campus = {
  id: '0b5a3c1e-7d2f-4e8a-9c6b-1f2e3d4c5b6a',
  code: 'CST',
  name: 'Campus des sciences et technologies',
  short_name: 'CST Mar Roukoz',
  aliases: [],
  address: 'Mkalles, Mar Roukoz',
  sort: 1,
};
const DEPARTURE = { purpose: 'departure', direction: 'to_campus', campus: CAMPUS.id };

/** trip-quote's `pin` answer for the snapped point; the fields are the server's. */
const answer = (over: Record<string, unknown> = {}): Answer => ({
  data: {
    snapped: { lat: 33.97515, lng: 35.61231 },
    snap_m: 12,
    place_label: 'Zouk Mosbeh',
    drive_to_campus_s: 1320,
    drive_to_campus_m: 14_200,
    estimated: false,
    places: [],
    ...over,
  },
  error: null,
});
const refusal = (code: string): Answer => ({
  data: null,
  error: { message: 'Edge Function returned a non-2xx status code' },
  response: new Response(
    JSON.stringify({
      code: 'PT400',
      message: code,
      details: '{"field":"pin"}',
      hint: `errors.${code}`,
    }),
    { status: 400 },
  ),
});

/** The i-th call, which the test has made sure exists. */
function nth<T>(list: readonly T[], i: number): T {
  const item = list[i];
  if (item === undefined) throw new Error(`no entry ${String(i)}`);
  return item;
}

const rested = (lat: number, lng: number) =>
  act(() =>
    fireEvent(screen.getByTestId('maplibre-map', HIDDEN), 'regionDidChange', {
      nativeEvent: { center: [lng, lat], zoom: 15, userInteraction: true },
    }),
  );
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));
const settle = () => act(() => Promise.resolve());

async function open(params: Record<string, string> = DEPARTURE) {
  mockParams = params;
  await renderWithI18n(<PinPickerRoute />);
}

beforeEach(() => {
  jest.useFakeTimers();
  mockCalls.length = 0;
  mockBack.mockClear();
  mockCampuses = { status: 'ready', campuses: [CAMPUS] };
  mockRespond = () => Promise.resolve(answer());
  takePinResult('departure');
  takePinResult('pickup');
});
afterEach(() => jest.useRealTimers());

describe('the point check', () => {
  it('asks trip-quote in mode pin for the point under the pin, 400 ms after the map rests', async () => {
    await open();
    await rested(33.975123, 35.612344);
    await wait(399);
    expect(mockCalls).toHaveLength(0);
    await wait(1);
    expect(nth(mockCalls, 0)).toEqual({
      name: 'trip-quote',
      body: {
        mode: 'pin',
        campus_id: CAMPUS.id,
        direction: 'to_campus',
        purpose: 'departure',
        point: { lat: 33.97512, lng: 35.61234 },
      },
      signal: expect.any(AbortSignal) as AbortSignal,
    });
  });

  it('checks the first point too, before the map has said anything', async () => {
    await open();
    await wait(400);
    expect(mockCalls).toHaveLength(1);
  });

  it('shows the place and the drive time to the campus once the answer is in', async () => {
    await open();
    await wait(400);
    await settle();
    expect(screen.getByText('Near Zouk Mosbeh')).toBeOnTheScreen();
    expect(screen.getByText('22 min to CST Mar Roukoz')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Selected point: near Zouk Mosbeh, 22 minutes to CST Mar Roukoz'),
    ).toBeOnTheScreen();
  });

  it('reads the drive time from the campus on a from-campus trip', async () => {
    await open({ purpose: 'dropoff', direction: 'from_campus', campus: CAMPUS.id });
    await wait(400);
    await settle();
    expect(screen.getByText('22 min from CST Mar Roukoz')).toBeOnTheScreen();
    expect(nth(mockCalls, 0).body).toMatchObject({ purpose: 'dropoff', direction: 'from_campus' });
  });

  it('aborts the older ask when the map moves, and asks only for the point it came to', async () => {
    let first: ((a: Answer) => void) | null = null;
    mockRespond = (call) =>
      call === mockCalls[0]
        ? new Promise((resolve) => {
            first = resolve;
          })
        : Promise.resolve(answer({ place_label: 'Kaslik' }));
    await open();
    await wait(400);
    expect(nth(mockCalls, 0).signal.aborted).toBe(false);
    await rested(33.9801, 35.6102);
    expect(nth(mockCalls, 0).signal.aborted).toBe(true);
    await wait(400);
    await settle();
    expect(mockCalls).toHaveLength(2);
    expect(nth(mockCalls, 1).body['point']).toEqual({ lat: 33.9801, lng: 35.6102 });
    await act(() => {
      first?.(answer({ place_label: 'Jounieh' }));
    });
    await settle();
    expect(screen.getByText('Near Kaslik')).toBeOnTheScreen();
    expect(screen.queryByText('Near Jounieh')).toBeNull();
  });

  it('never sends a price or a fuel figure, and shows no coordinate', async () => {
    await open();
    await wait(400);
    await settle();
    expect(Object.keys(nth(mockCalls, 0).body).sort()).toEqual([
      'campus_id',
      'direction',
      'mode',
      'point',
      'purpose',
    ]);
    expect(visibleTexts().join(' ')).not.toMatch(/\d+\.\d{3,}/);
  });
});

describe('the sheet while it checks and when it is refused', () => {
  it('keeps Confirm busy while the check runs, so a press hands nothing back', async () => {
    mockRespond = () => new Promise(() => undefined);
    await open();
    await wait(400);
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm this point' }));
    expect(takePinResult('departure')).toBeNull();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('says a point off the road in the refusal’s words and keeps Confirm off', async () => {
    mockRespond = () => Promise.resolve(refusal('pin_off_road'));
    await open();
    await wait(400);
    await settle();
    expect(
      screen.getByText(
        "We can't find a road route from this point. Move the pin closer to a road.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm this point' }));
    expect(takePinResult('departure')).toBeNull();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('says a point outside the area in the refusal’s words', async () => {
    mockRespond = () => Promise.resolve(refusal('pin_out_of_area'));
    await open();
    await wait(400);
    await settle();
    expect(
      screen.getByText('This point is outside the area CoUSJ serves for now.'),
    ).toBeOnTheScreen();
  });

  it('clears the refusal once the pin moves to a point that works', async () => {
    mockRespond = (call) =>
      Promise.resolve(call === mockCalls[0] ? refusal('pin_off_road') : answer());
    await open();
    await wait(400);
    await settle();
    await rested(33.9801, 35.6102);
    await wait(400);
    await settle();
    expect(screen.queryByText(/can't find a road route/)).toBeNull();
    expect(screen.getByText('Near Zouk Mosbeh')).toBeOnTheScreen();
  });

  it('tells a point that moved more than 50 m to the nearest road', async () => {
    mockRespond = () => Promise.resolve(answer({ snap_m: 60 }));
    await open();
    await wait(400);
    await settle();
    expect(screen.getByText("We'll use the nearest road point (60 m away).")).toBeOnTheScreen();
  });

  it('shows no nearest-road line when the router gave no road point, and still shows the drive', async () => {
    mockRespond = () => Promise.resolve(answer({ snapped: null, snap_m: null, estimated: true }));
    await open();
    await wait(400);
    await settle();
    expect(screen.queryByText(/nearest road point/)).toBeNull();
    expect(screen.getByText('Near Zouk Mosbeh')).toBeOnTheScreen();
    expect(screen.getByText('22 min to CST Mar Roukoz')).toBeOnTheScreen();
  });

  it('shows a failed check as the connection sentence', async () => {
    mockRespond = () => Promise.resolve({ data: null, error: new Error('offline') });
    await open();
    await wait(400);
    await settle();
    expect(screen.getByText('No connection. Check your network and try again.')).toBeOnTheScreen();
  });
});

describe('Confirm', () => {
  it('hands the snapped point, its place and the drive back for the purpose, then goes back', async () => {
    await open();
    await wait(400);
    await settle();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm this point' }));
    expect(takePinResult('departure')).toEqual({
      lat: 33.97515,
      lng: 35.61231,
      label: 'Zouk Mosbeh',
      driveToCampusS: 1320,
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('hands the pin’s own point back when the router gave no road point', async () => {
    mockRespond = () => Promise.resolve(answer({ snapped: null, snap_m: null, estimated: true }));
    await open();
    await rested(33.975123, 35.612344);
    await wait(400);
    await settle();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm this point' }));
    expect(takePinResult('departure')).toEqual({
      lat: 33.97512,
      lng: 35.61234,
      label: 'Zouk Mosbeh',
      driveToCampusS: 1320,
    });
  });

  it('keeps a passenger’s pickup under its own purpose', async () => {
    await open({ purpose: 'pickup', direction: 'to_campus', campus: CAMPUS.id });
    await wait(400);
    await settle();
    expect(screen.getByTestId('pin-placer-mine', HIDDEN)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm this point' }));
    expect(takePinResult('departure')).toBeNull();
    expect(takePinResult('pickup')).toMatchObject({ label: 'Zouk Mosbeh' });
  });

  it('hands back the point it checked, not one the map moved to afterwards', async () => {
    await open();
    await wait(400);
    await settle();
    await rested(33.9801, 35.6102);
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm this point' }));
    expect(takePinResult('departure')).toBeNull();
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('the link and the rest of the screen', () => {
  it('asks nothing for a campus that is not an active one, and says so', async () => {
    await open({ ...DEPARTURE, campus: '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a' });
    await wait(1000);
    expect(mockCalls).toHaveLength(0);
    expect(
      screen.getByText("Something here isn't valid. Check it and try again."),
    ).toBeOnTheScreen();
  });

  it.each([
    { ...DEPARTURE, purpose: 'meeting' },
    { ...DEPARTURE, direction: 'sideways' },
    { purpose: 'departure', direction: 'to_campus' },
  ])('asks nothing for a link with a missing or odd value (%j)', async (params) => {
    await open(params);
    await wait(1000);
    expect(mockCalls).toHaveLength(0);
    expect(
      screen.getByText("Something here isn't valid. Check it and try again."),
    ).toBeOnTheScreen();
  });

  it('waits for the campus list before it asks', async () => {
    mockCampuses = { status: 'loading' };
    await open();
    await wait(1000);
    expect(mockCalls).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Confirm this point' })).toBeOnTheScreen();
  });

  it('opens the tip in full, then as the "About this point" row after Got it', async () => {
    await open();
    expect(screen.getByText(/Choose a nearby corner or landmark/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByText(/Choose a nearby corner or landmark/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: /About this point/ }));
    expect(screen.getByText(/Choose a nearby corner or landmark/)).toBeOnTheScreen();
  });

  it('keeps "Use my location" off until its flow is built (B27 part 2b)', async () => {
    await open();
    const locate = screen.getByRole('button', { name: 'Use my location' });
    expect(locate).toBeDisabled();
  });

  it('goes back from the back button', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
