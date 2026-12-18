// M28 Find passengers, the driver's sheet over the map (05 M28 as amended by S0-104, §4.9; B32 part M28-P3): the
// peek says how many pins match and shows the best one, half lists the others, full adds the notes; a row or a
// badge selects; the map is given one memoized array of areas. Read only: no Invite yet (P4). The map is a probe.
import type { DriverTrip, PassengerPin } from '@cousj/api-client';
import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { renderWithI18n } from '../../../test/render';
import {
  FindPassengersScreen,
  type FindPassengersScreenProps,
} from '../screens/FindPassengersScreen';

type MapProps = {
  requestAreas?: { id: string; selected: boolean; label: string }[];
  onSelectArea?: (id: string) => void;
};
const mockMap = jest.fn<undefined, [MapProps]>();
jest.mock('../../../map', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    driverTripMap: () => ({
      parts: [],
      stops: [],
      campus: { at: { lat: 33.86, lng: 35.56 }, code: 'CST' },
    }),
    TripRouteMap: (props: MapProps) => {
      mockMap(props);
      return <View testID="trip-route-map" />;
    },
  };
});

const trip = {
  relation: 'driver',
  id: '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e',
  direction: 'to_campus',
  campus: { id: 'c', code: 'CST', shortName: 'CST Mar Roukoz' },
  stops: [],
} as unknown as DriverTrip;

const pin = (id: string, first: string, over: Partial<PassengerPin> = {}): PassengerPin => ({
  id,
  passenger: { firstName: first, lastName: 'Khoury', verified: false },
  area: { centre: { lat: 33.9, lng: 35.6 }, radiusM: 500, locality: 'Jounieh' },
  timeKind: 'arrive_by',
  neededAt: '2026-12-21T05:55:00Z',
  note: null,
  estDetourS: 240,
  timeDeltaS: 0,
  invited: false,
  ...over,
});
const MAYA = pin('p1', 'Maya', {
  passenger: { firstName: 'Maya', lastName: 'Khoury', verified: true },
});
const ELIE = pin('p2', 'Elie', {
  timeKind: 'depart_at',
  neededAt: '2026-12-21T15:30:00Z',
  invited: true,
  estDetourS: 600,
  note: 'Two bags, please',
  area: { centre: { lat: 33.95, lng: 35.61 }, radiusM: 1000, locality: null },
});
const NOUR = pin('p3', 'Nour', { estDetourS: 20 });

const ready = (pins: PassengerPin[]): FindPassengersScreenProps['query'] => ({
  status: 'ready',
  pins,
});
const props = (
  query: FindPassengersScreenProps['query'],
  over: { onRetry?: () => void; onBack?: () => void } = {},
) => ({
  trip,
  query,
  onRetry: over.onRetry ?? jest.fn(),
  onBack: over.onBack ?? jest.fn(),
  onHelp: jest.fn(),
});
const lastAreas = () => mockMap.mock.calls.at(-1)?.[0].requestAreas ?? [];

beforeEach(() => mockMap.mockClear());

describe('M28 with matches', () => {
  it('says how many match and shows the best one at the peek, the others in the list', async () => {
    await renderWithI18n(<FindPassengersScreen {...props(ready([MAYA, ELIE, NOUR]))} />);
    expect(screen.getByText('3 passengers match')).toBeOnTheScreen();
    const peek = within(screen.getByTestId('find-passengers.sheet-peek'));
    expect(peek.getByText(/Maya Khoury/)).toBeOnTheScreen();
    expect(peek.queryByText(/Elie Khoury/)).toBeNull();
    expect(screen.getByText(/Elie Khoury/)).toBeOnTheScreen();
    expect(screen.getByText(/Nour Khoury/)).toBeOnTheScreen();
  });

  it('says one match in the singular', async () => {
    await renderWithI18n(<FindPassengersScreen {...props(ready([MAYA]))} />);
    expect(screen.getByText('1 passenger matches')).toBeOnTheScreen();
  });

  it('writes each row from the area and the time, never a point or a role', async () => {
    await renderWithI18n(<FindPassengersScreen {...props(ready([MAYA, ELIE, NOUR]))} />);
    expect(screen.getAllByText('Jounieh · by 07:55')).toHaveLength(2);
    expect(screen.getByText('Near your route · from 17:30')).toBeOnTheScreen();
    expect(screen.getByText('Adds about 4 min')).toBeOnTheScreen();
    expect(screen.getByText('Adds about 10 min')).toBeOnTheScreen();
    expect(screen.getByText('Adds about 1 min')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Maya Khoury, Verified\./ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Elie Khoury\./ })).toBeOnTheScreen();
  });

  it('shows Invited on a row whose invite is pending, and no Invite control yet', async () => {
    await renderWithI18n(<FindPassengersScreen {...props(ready([MAYA, ELIE]))} />);
    expect(screen.getByText('Invited')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Invite/ })).toBeNull();
  });

  it('shows the notes only at full height', async () => {
    await renderWithI18n(<FindPassengersScreen {...props(ready([MAYA, ELIE]))} />);
    expect(screen.queryByText('Two bags, please')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Show more' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Show more' }));
    expect(screen.getByText('Two bags, please')).toBeOnTheScreen();
  });

  it('selects the first row by default and another on a tap, on the map too', async () => {
    await renderWithI18n(<FindPassengersScreen {...props(ready([MAYA, ELIE, NOUR]))} />);
    expect(lastAreas().map((a) => [a.id, a.selected])).toEqual([
      ['p1', true],
      ['p2', false],
      ['p3', false],
    ]);
    await fireEvent.press(screen.getByRole('button', { name: /Nour Khoury/ }));
    expect(lastAreas().map((a) => a.selected)).toEqual([false, false, true]);
    expect(screen.getByRole('button', { name: /Nour Khoury/ })).toBeSelected();
    expect(screen.getByRole('button', { name: /Maya Khoury/ })).not.toBeSelected();
  });

  it('selects the row of a badge the driver taps on the map', async () => {
    await renderWithI18n(<FindPassengersScreen {...props(ready([MAYA, ELIE]))} />);
    const onSelectArea = mockMap.mock.calls.at(-1)?.[0].onSelectArea;
    await act(() => {
      onSelectArea?.('p2');
      return Promise.resolve();
    });
    await screen.findByRole('button', { name: /Elie Khoury/, selected: true });
    expect(lastAreas().map((a) => a.selected)).toEqual([false, true]);
  });

  it('gives the map the same array when only the sheet moves (a new one rebuilds every ring)', async () => {
    await renderWithI18n(<FindPassengersScreen {...props(ready([MAYA, ELIE]))} />);
    const first = mockMap.mock.calls.at(-1)?.[0].requestAreas;
    const drawn = mockMap.mock.calls.length;
    await fireEvent.press(screen.getByRole('button', { name: 'Show more' }));
    expect(mockMap.mock.calls.length).toBeGreaterThan(drawn);
    expect(mockMap.mock.calls.at(-1)?.[0].requestAreas).toBe(first);
  });

  it('goes back from the bar and from the back button', async () => {
    const onBack = jest.fn();
    await renderWithI18n(<FindPassengersScreen {...props(ready([MAYA]), { onBack })} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back to my trip' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledTimes(2);
  });
});

describe('M28 without matches', () => {
  it('says nobody is looking along the route, with no row and no area', async () => {
    await renderWithI18n(<FindPassengersScreen {...props(ready([]))} />);
    expect(
      screen.getByText(
        "Nobody is looking along your route right now. We'll notify you when someone posts a request that fits.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/match/)).toBeNull();
    expect(lastAreas()).toEqual([]);
  });

  it('waits quietly while the pins are read', async () => {
    await renderWithI18n(<FindPassengersScreen {...props({ status: 'loading' })} />);
    expect(screen.getByText('Looking along your route…')).toBeOnTheScreen();
    expect(lastAreas()).toEqual([]);
  });

  it('shows a failed read with Try again, which reads once more', async () => {
    const onRetry = jest.fn();
    await renderWithI18n(
      <FindPassengersScreen
        {...props(
          { status: 'error', error: { code: 'rate_limited', params: {} }, retrying: false },
          { onRetry },
        )}
      />,
    );
    expect(
      screen.getByText('Too many actions in a short time. Try again in a minute.'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
