// RouteMap (05 §4.4 RouteMap, §4.9; 07 §5.3, §6.4; B14b part D): CousjMap with the trip drawn on it, the
// route line on its white casing, the trip's campus and the markers, as symbol layers in 07 §6.4's order.
import { tokens } from '@cousj/design-tokens';
import { screen, within } from '@testing-library/react-native';
import { renderWithI18n } from '../../test/render';
import type { MapLocationPorts } from '../map-location';
import type { MapUrls } from '../map-style';
import { MARKER_IMAGES } from '../marker-images';
import { MARKER_IMAGE, ROUTE_LAYER_IDS, routeLayerStyles } from '../route-layers';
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
    Images: (props: Record<string, unknown>) => <View testID="maplibre-images" {...props} />,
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
  position: () => Promise.resolve(null),
};
const KASLIK = { lat: 33.9822, lng: 35.6178 };
const ZOUK = { lat: 33.9722, lng: 35.6104 };
const JDEIDEH = { lat: 33.8939, lng: 35.5612 };
const CST = { lat: 33.8653, lng: 35.5632 };
const CREDIT = 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap';

const layers = () =>
  screen.getAllByTestId(/^layer:/, HIDDEN).map((l) => String(l.props.testID).slice(6));
interface Drawn {
  features: { properties: Record<string, unknown>; geometry: { coordinates: unknown[] } }[];
}
const data = (id: string) => screen.getByTestId(`source:${id}`, HIDDEN).props.data as Drawn;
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
    expect(data('cousj-route').features.map((f) => f.geometry.coordinates.length)).toEqual([4]);
    expect(data('cousj-campus').features.map((f) => f.properties)).toEqual([{ code: 'CST' }]);
    expect(data('cousj-markers').features.map((f) => f.properties.kind)).toEqual([
      'departure',
      'stop',
      'stop',
      'mine',
    ]);
  });

  it('draws a route cut in pieces as one line per piece (JD1)', async () => {
    const parts = [
      [KASLIK, ZOUK],
      [JDEIDEH, CST],
    ];
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={NEVER_ASKED}
        route={null}
        routeParts={parts}
        campus={{ at: CST, code: 'CST' }}
      />,
    );
    expect(data('cousj-route').features.map((f) => f.geometry.coordinates.length)).toEqual([2, 2]);
  });

  it('registers the marker images the layers name, before the sources that draw them (part E)', async () => {
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={NEVER_ASKED}
        route={null}
        campus={{ at: CST, code: 'CST' }}
      />,
    );
    const images = screen.getByTestId('maplibre-images', HIDDEN).props.images as Record<
      string,
      unknown
    >;
    expect(Object.keys(images).sort()).toEqual(
      [
        MARKER_IMAGE.departure,
        MARKER_IMAGE.mine,
        MARKER_IMAGE.campus,
        MARKER_IMAGE.campusBlock,
      ].sort(),
    );
    expect(images).toBe(MARKER_IMAGES);
  });

  it('draws each layer from its own source (review round 1)', async () => {
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={NEVER_ASKED}
        route={null}
        campus={{ at: CST, code: 'CST' }}
      />,
    );
    const of = (id: string) =>
      within(screen.getByTestId(`source:${id}`, HIDDEN))
        .getAllByTestId(/^layer:/, HIDDEN)
        .map((l) => String(l.props.testID).slice(6));
    expect(of('cousj-route')).toEqual(['cousj-route-casing', 'cousj-route']);
    expect(of('cousj-campus')).toEqual(['cousj-campus-pins', 'cousj-campus-block']);
    expect(of('cousj-markers')).toEqual([
      'cousj-stops',
      'cousj-departure-pin',
      'cousj-my-pickup-pin',
    ]);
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
    const styles = routeLayerStyles(tokens.color.map, tokens.size.mapRoute);
    for (const id of ROUTE_LAYER_IDS) {
      const { props } = layer(id);
      expect({ ...props, testID: undefined }).toEqual({ ...styles[id], testID: undefined });
    }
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
    expect(data('cousj-route').features).toEqual([]);
    expect(data('cousj-markers').features).toEqual([]);
  });

  it('frames the route, the markers and the campus, inside the padding a screen gives for its sheet', async () => {
    const padding = { top: 64, bottom: 260 };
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
      position: () => Promise.resolve(null),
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
  it('adds the dashed preview and the requester dot above the route, below the campus (M29)', async () => {
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={NEVER_ASKED}
        route={[KASLIK, CST]}
        previewRoute={[KASLIK, ZOUK, CST]}
        requestPin={ZOUK}
        campus={{ at: CST, code: 'CST' }}
      />,
    );
    expect(layers()).toEqual([
      'cousj-route-casing',
      'cousj-route',
      'cousj-preview-casing',
      'cousj-preview',
      'cousj-request-pin',
      'cousj-campus-pins',
      'cousj-campus-block',
      'cousj-stops',
      'cousj-departure-pin',
      'cousj-my-pickup-pin',
    ]);
    expect(data('cousj-preview').features.map((f) => f.geometry.coordinates.length)).toEqual([3]);
    expect(data('cousj-request-pin').features.map((f) => f.geometry.coordinates)).toEqual([
      [ZOUK.lng, ZOUK.lat],
    ]);
  });

  it('mounts neither extra source when the screen gives no preview and no dot', async () => {
    await renderWithI18n(
      <RouteMap
        urls={URLS}
        locationPorts={NEVER_ASKED}
        route={[KASLIK, CST]}
        campus={{ at: CST, code: 'CST' }}
      />,
    );
    expect(screen.queryByTestId('source:cousj-preview', HIDDEN)).toBeNull();
    expect(screen.queryByTestId('source:cousj-request-pin', HIDDEN)).toBeNull();
  });
});
