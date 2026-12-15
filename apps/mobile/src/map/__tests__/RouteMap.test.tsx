// RouteMap (05 §4.4 RouteMap, §4.9; 07 §5.3, §6.4; B14b part D): CousjMap with the trip drawn on it, the
// route line on its white casing, the trip's campus and the markers, as symbol layers in 07 §6.4's order.
import { tokens } from '@cousj/design-tokens';
import { screen } from '@testing-library/react-native';
import { renderWithI18n } from '../../test/render';
import type { MapLocationPorts } from '../map-location';
import type { MapUrls } from '../map-style';
import { ROUTE_LAYER_IDS } from '../route-layers';
import { RouteMap } from '../RouteMap';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@maplibre/maplibre-react-native', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const named =
    (prefix: string) =>
    ({ id, ...props }: Record<string, unknown>) => (
      <View testID={`${prefix}${String(id)}`} {...props} />
    );
  return {
    Map: (props: Record<string, unknown>) => <View testID="maplibre-map" {...props} />,
    Camera: (props: Record<string, unknown>) => <View testID="maplibre-camera" {...props} />,
    UserLocation: () => null,
    GeoJSONSource: named('source:'),
    Layer: named('layer:'),
    LocationManager: { requestPermissions: jest.fn() },
  };
});
jest.mock('../../lib/supabase', () => ({
  getSupabase: () => ({ rpc: () => ({ abortSignal: () => new Promise(() => undefined) }) }),
}));

const URLS: MapUrls = {
  tilesUrl: 'https://tiles.example.test/planet',
  glyphsUrl: 'https://tiles.example.test/fonts',
  spriteUrl: 'https://tiles.example.test/sprites/liberty',
};
const HIDDEN = { includeHiddenElements: true };
const NEVER_ASKED: MapLocationPorts = {
  wasAsked: () => Promise.resolve(true),
  markAsked: () => Promise.resolve(),
  request: () => Promise.resolve(false),
  check: () => Promise.resolve(false),
};
const KASLIK = { lat: 33.9822, lng: 35.6178 };
const ZOUK = { lat: 33.9722, lng: 35.6104 };
const JDEIDEH = { lat: 33.8939, lng: 35.5612 };
const CST = { lat: 33.8653, lng: 35.5632 };
const CREDIT = 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap';

const layers = () =>
  screen.getAllByTestId(/^layer:/, HIDDEN).map((l) => String(l.props.testID).slice(6));
const source = (id: string) => screen.getByTestId(`source:${id}`, HIDDEN);
const layer = (id: string) => screen.getByTestId(`layer:${id}`, HIDDEN);

describe('RouteMap', () => {
  it('draws the trip on the map in 07 §6.4 order: route, campus, stops, departure, my pickup on top', async () => {
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={NEVER_ASKED}
        route={[KASLIK, ZOUK, JDEIDEH, CST]}
        departure={KASLIK}
        stops={[
          { at: ZOUK, n: 1, mine: true },
          { at: JDEIDEH, n: 2 },
        ]}
        myStop={ZOUK}
        campus={{ at: CST, code: 'CST' }}
      />,
    );
    expect(layers()).toEqual([...ROUTE_LAYER_IDS]);
    expect(source('cousj-route').props.data.features[0].geometry.coordinates).toHaveLength(4);
    expect(source('cousj-campus').props.data.features[0].properties).toEqual({ code: 'CST' });
    expect(
      source('cousj-markers').props.data.features.map(
        (f: { properties: { kind: string } }) => f.properties.kind,
      ),
    ).toEqual(['departure', 'stop', 'stop', 'mine']);
  });

  it('gives each layer its paint and layout from the tokens', async () => {
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={NEVER_ASKED}
        route={[KASLIK, CST]}
        campus={{ at: CST, code: 'CST' }}
      />,
    );
    expect(layer('cousj-route')).toHaveProp('type', 'line');
    expect(layer('cousj-route').props.paint['line-color']).toBe(tokens.color.map.route);
    expect(layer('cousj-route-casing').props.paint['line-color']).toBe(
      tokens.color.map.routeCasing,
    );
    expect(layer('cousj-my-pickup-pin').props.filter).toEqual(['==', ['get', 'kind'], 'mine']);
    expect(layer('cousj-my-pickup-pin').props.layout['icon-anchor']).toBe('bottom');
  });

  it('keeps every layer mounted with nothing to draw, so a stop added later never changes the order', async () => {
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={NEVER_ASKED}
        route={null}
        campus={{ at: CST, code: 'CST' }}
      />,
    );
    expect(layers()).toEqual([...ROUTE_LAYER_IDS]);
    expect(source('cousj-route').props.data.features).toEqual([]);
    expect(source('cousj-markers').props.data.features).toEqual([]);
  });

  it('frames the route, the markers and the campus, inside the padding a screen gives for its sheet', async () => {
    const padding = { top: 64, right: 48, bottom: 260, left: 48 };
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={NEVER_ASKED}
        route={[ZOUK, CST]}
        departure={KASLIK}
        campus={{ at: CST, code: 'CST' }}
        padding={padding}
      />,
    );
    expect(screen.getByTestId('maplibre-camera', HIDDEN)).toHaveProp('initialViewState', {
      bounds: [CST.lng, CST.lat, KASLIK.lng, KASLIK.lat],
      padding,
    });
  });

  it('stays hidden from screen readers (its StopList speaks) and keeps the credit visible', async () => {
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={NEVER_ASKED}
        route={[KASLIK, CST]}
        campus={{ at: CST, code: 'CST' }}
        attributionBottom={160}
      />,
    );
    expect(screen.getByTestId('maplibre-map', HIDDEN)).toHaveProp(
      'importantForAccessibility',
      'no-hide-descendants',
    );
    expect(screen.getByText(CREDIT)).toBeOnTheScreen();
  });

  it('never asks for the position: the route map is not the pin picker', async () => {
    const calls: string[] = [];
    const ports: MapLocationPorts = {
      wasAsked: () => (calls.push('wasAsked'), Promise.resolve(false)),
      markAsked: () => (calls.push('markAsked'), Promise.resolve()),
      request: () => (calls.push('request'), Promise.resolve(true)),
      check: () => (calls.push('check'), Promise.resolve(true)),
    };
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={ports}
        route={[KASLIK, CST]}
        campus={{ at: CST, code: 'CST' }}
      />,
    );
    expect(calls).not.toContain('request');
    expect(calls).not.toContain('markAsked');
  });
});
