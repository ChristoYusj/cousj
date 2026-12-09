// CousjMap (05 §4.9; B14b): the one MapLibre map of the app. It asks for location only when it opens, never
// before (Q8b); with location refused it still shows the map and a tap still places the pin by hand.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n } from '../../test/render';
import { CousjMap } from '../CousjMap';
import type { MapLocationPorts } from '../map-location';
import type { MapUrls } from '../map-style';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@maplibre/maplibre-react-native', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    Map: (props: Record<string, unknown>) => <View testID="maplibre-map" {...props} />,
    Camera: () => null,
    UserLocation: () => <View testID="maplibre-user-location" />,
    LocationManager: { requestPermissions: jest.fn() },
  };
});

const URLS: MapUrls = {
  tilesUrl: 'https://tiles.example.test/planet',
  glyphsUrl: 'https://tiles.example.test/fonts',
  spriteUrl: 'https://tiles.example.test/sprites/liberty',
};
const CENTER = { lat: 33.8655, lng: 35.5635 };
// The map is hidden from screen readers on purpose (its StopList twin speaks), so queries include it.
const HIDDEN = { includeHiddenElements: true };
const CREDIT = 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap';

function fakePorts(granted: boolean, asked = false) {
  const calls: string[] = [];
  const ports: MapLocationPorts = {
    wasAsked: () => (calls.push('wasAsked'), Promise.resolve(asked)),
    markAsked: () => (calls.push('markAsked'), Promise.resolve()),
    request: () => (calls.push('request'), Promise.resolve(granted)),
    check: () => (calls.push('check'), Promise.resolve(granted)),
  };
  return { ports, calls };
}

async function open(granted: boolean, onPress = jest.fn()) {
  const fake = fakePorts(granted);
  await renderWithI18n(
    <CousjMap center={CENTER} urls={URLS} locationPorts={fake.ports} onPress={onPress} />,
  );
  await act(async () => {
    await Promise.resolve();
  });
  return { ...fake, onPress };
}

describe('CousjMap', () => {
  it('asks for location only once the map is on screen', async () => {
    const fake = fakePorts(true);
    expect(fake.calls).toEqual([]);
    await renderWithI18n(<CousjMap center={CENTER} urls={URLS} locationPorts={fake.ports} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(fake.calls).toEqual(['wasAsked', 'markAsked', 'request']);
  });

  it('shows the member where they are when location is allowed', async () => {
    await open(true);
    expect(screen.getByTestId('maplibre-user-location', HIDDEN)).toBeOnTheScreen();
  });

  it('with location refused, shows the map, no position, and a tap places the pin by hand', async () => {
    const { onPress } = await open(false);
    expect(screen.getByTestId('maplibre-map', HIDDEN)).toBeOnTheScreen();
    expect(screen.queryByTestId('maplibre-user-location', HIDDEN)).toBeNull();
    await fireEvent(screen.getByTestId('maplibre-map', HIDDEN), 'press', {
      nativeEvent: { lngLat: [35.56789, 33.87654], point: [10, 10] },
    });
    expect(onPress).toHaveBeenCalledWith({ lat: 33.87654, lng: 35.56789 });
  });

  it('gives the resolved style, hides itself from screen readers and draws our own credit', async () => {
    await open(false);
    const map = screen.getByTestId('maplibre-map', HIDDEN);
    expect(map).toHaveProp('accessible', false);
    expect(map).toHaveProp('importantForAccessibility', 'no-hide-descendants');
    expect(map).toHaveProp('attribution', false);
    expect(map).toHaveProp('logo', false);
    expect(JSON.stringify(map.props.mapStyle)).toContain(URLS.tilesUrl);
    expect(screen.getByText(CREDIT)).toBeOnTheScreen();
  });

  it('shows no map, only the credit, when the config holds a bad URL (fails closed)', async () => {
    const fake = fakePorts(true);
    await renderWithI18n(
      <CousjMap
        center={CENTER}
        urls={{ ...URLS, tilesUrl: 'file:///x' }}
        locationPorts={fake.ports}
      />,
    );
    expect(screen.queryByTestId('maplibre-map', HIDDEN)).toBeNull();
    expect(fake.calls).toEqual([]);
  });
});
