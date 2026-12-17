// M17 wired (05 M17; B27 part 2a): the point check and Confirm. Fakes: functions.invoke, the map library, the
// campus list. The points are the fixtures' own.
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

jest.mock('@maplibre/maplibre-react-native', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    Map: (props: Record<string, unknown>) => <View testID="maplibre-map" {...props} />,
    Camera: () => <View />,
    UserLocation: () => <View />,
    LocationManager: { requestPermissions: jest.fn() },
  };
});
jest.mock('../../../map/map-config', () => ({
  ...jest.requireActual<object>('../../../map/map-config'),
  useMapUrls: () => ({
    tilesUrl: 'https://t.test/p',
    glyphsUrl: 'https://t.test/f',
    spriteUrl: 'https://t.test/s',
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
  useRouter: () => ({ back: mockBack }),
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
  error: { message: 'non-2xx' },
  response: new Response(JSON.stringify({ code: 'PT400', message: code, hint: `errors.${code}` }), {
    status: 400,
  }),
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
      nativeEvent: { center: [lng, lat], zoom: 15 },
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
  it('asks trip-quote in mode pin, and nothing but the point, 400 ms after the map rests', async () => {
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

  it('checks the first point too; shows the place, the drive from the campus and a 60 m move to the road', async () => {
    mockRespond = () => Promise.resolve(answer({ snap_m: 60 }));
    await open({ purpose: 'dropoff', direction: 'from_campus', campus: CAMPUS.id });
    await wait(400);
    await settle();
    expect(mockCalls).toHaveLength(1);
    expect(screen.getByText("We'll use the nearest road point (60 m away).")).toBeOnTheScreen();
    expect(screen.getByText('Near Zouk Mosbeh')).toBeOnTheScreen();
    expect(screen.getByText('22 min from CST Mar Roukoz')).toBeOnTheScreen();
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

  it.each([
    ['pin_off_road', "We can't find a road route from this point. Move the pin closer to a road."],
    ['pin_out_of_area', 'This point is outside the area CoUSJ serves for now.'],
  ])(
    'says a %s point in the refusal’s words, keeps Confirm off, and clears it once the pin moves',
    async (code, words) => {
      mockRespond = (call) => Promise.resolve(call === mockCalls[0] ? refusal(code) : answer());
      await open();
      await wait(400);
      await settle();
      expect(screen.getByText(words)).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Confirm this point' }));
      expect(takePinResult('departure')).toBeNull();
      await rested(33.9801, 35.6102);
      await wait(400);
      await settle();
      expect(screen.queryByText(words)).toBeNull();
      expect(screen.getByText('Near Zouk Mosbeh')).toBeOnTheScreen();
    },
  );
});

describe('Confirm', () => {
  it('hands the snapped point, its place and the drive back for the purpose, then goes back', async () => {
    await open({ purpose: 'pickup', direction: 'to_campus', campus: CAMPUS.id });
    await wait(400);
    await settle();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm this point' }));
    expect(takePinResult('departure')).toBeNull();
    expect(takePinResult('pickup')).toEqual({
      lat: 33.97515,
      lng: 35.61231,
      label: 'Zouk Mosbeh',
      driveToCampusS: 1320,
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('with no road point (routing down): no nearest-road line, the drive shown, the pin’s own point handed back', async () => {
    mockRespond = () => Promise.resolve(answer({ snapped: null, snap_m: null, estimated: true }));
    await open();
    await rested(33.975123, 35.612344);
    await wait(400);
    await settle();
    expect(screen.queryByText(/nearest road point/)).toBeNull();
    expect(screen.getByText('22 min to CST Mar Roukoz')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm this point' }));
    expect(takePinResult('departure')).toMatchObject({ lat: 33.97512, lng: 35.61234 });
  });
});

describe('the link and the rest of the screen', () => {
  const INVALID = "Something here isn't valid. Check it and try again.";

  it.each([
    { ...DEPARTURE, campus: '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a' },
    { ...DEPARTURE, purpose: 'meeting' },
    { purpose: 'departure', direction: 'to_campus' },
  ])('asks nothing for a link or a campus that is not valid (%j)', async (params) => {
    await open(params);
    await wait(1000);
    expect(mockCalls).toHaveLength(0);
    expect(screen.getByText(INVALID)).toBeOnTheScreen();
  });

  it('keeps "Use my location" off until its flow is built (part 2b), and goes back from Back', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Use my location' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
