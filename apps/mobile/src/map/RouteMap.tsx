// RouteMap (05 §4.4, §4.9; 07 §5.3, §6.4; B14b part D): CousjMap with a trip drawn on it, for the trip detail,
// the trip day and the driver's screens. Three GeoJSON sources, always mounted (empty when there is nothing to
// draw), so their layers keep 07 §6.4's order when a stop appears later: the route on its white casing, the
// trip's campus, then the numbered stops, the departure and my pickup (route-layers.ts), with the marker
// images they name registered first (marker-images.ts). It opens framed on
// everything it draws, once, inside the padding the screen's sheet leaves free (mount it with the route, or
// give it a new key, to frame a route that arrives later). Like every map it is hidden from
// screen readers: the screen's StopList beside it says the same (05 §4.9). It never asks for the position.
// A caller passes only what the viewer may see: before acceptance another rider's stop is an approximate area
// (07 StopArea, S0-95), never a numbered marker, so it is not a `stops` entry (05 P3).
import {
  GeoJSONSource,
  Images,
  Layer,
  type LayerProps,
  type ViewPadding,
} from '@maplibre/maplibre-react-native';
import { useMemo } from 'react';
import { useAppTheme } from '../theme/theme';
import { CousjMap, type LatLng } from './CousjMap';
import { MARKER_IMAGES } from './marker-images';
import type { MapLocationPorts } from './map-location';
import type { MapUrls } from './map-style';
import {
  ROUTE_LAYER_IDS,
  type RouteLayerId,
  type RouteLayerStyle,
  type RouteStop,
  type TripCampus,
  campusFeatures,
  markerFeatures,
  routeBounds,
  routeFeatures,
  routeLayerStyles,
  routePartsFeatures,
} from './route-layers';

const NO_STOPS: readonly RouteStop[] = [];

export interface RouteMapProps {
  /** The driver's planned route, in order; null while it is not known. */
  route: readonly LatLng[] | null;
  /** The route cut in pieces, each drawn as its own line; used in place of `route` when given. */
  routeParts?: readonly (readonly LatLng[])[];
  /** The driver's departure point. */
  departure?: LatLng;
  /** The numbered stops the viewer may see, in route order. */
  stops?: readonly RouteStop[];
  /** The viewer's own pickup or drop-off pin. */
  myStop?: LatLng;
  /** The trip's one campus. */
  campus: TripCampus;
  padding?: ViewPadding;
  attributionBottom?: number;
  urls?: MapUrls;
  locationPorts?: MapLocationPorts;
  testID?: string;
}

const SOURCE_OF: Record<RouteLayerId, 'cousj-route' | 'cousj-campus' | 'cousj-markers'> = {
  'cousj-route-casing': 'cousj-route',
  'cousj-route': 'cousj-route',
  'cousj-campus-pins': 'cousj-campus',
  'cousj-campus-block': 'cousj-campus',
  'cousj-stops': 'cousj-markers',
  'cousj-departure-pin': 'cousj-markers',
  'cousj-my-pickup-pin': 'cousj-markers',
};

function layersOf(source: string, styles: Record<RouteLayerId, RouteLayerStyle>) {
  return ROUTE_LAYER_IDS.filter((id) => SOURCE_OF[id] === source).map((id) => (
    // The style is plain data checked by route-layers.test.ts; MapLibre's types want its own expression tuples.
    <Layer key={id} {...(styles[id] as unknown as LayerProps)} id={id} />
  ));
}

export function RouteMap({
  route,
  routeParts,
  departure,
  stops = NO_STOPS,
  myStop,
  campus,
  padding,
  attributionBottom,
  urls,
  locationPorts,
  testID = 'route-map',
}: RouteMapProps) {
  const theme = useAppTheme();
  const styles = useMemo(
    () => routeLayerStyles(theme.map, theme.size.mapRoute),
    [theme.map, theme.size.mapRoute],
  );
  const routeData = useMemo(
    () => (routeParts ? routePartsFeatures(routeParts) : routeFeatures(route)),
    [route, routeParts],
  );
  const campusData = useMemo(() => campusFeatures(campus), [campus]);
  const markerData = useMemo(
    () => markerFeatures({ departure, stops, myStop }),
    [departure, stops, myStop],
  );
  const bounds = routeBounds([
    ...(routeParts ? routeParts.flat() : (route ?? [])),
    departure,
    ...stops.map((s) => s.at),
    myStop,
    campus.at,
  ]);

  return (
    <CousjMap
      center={campus.at}
      bounds={bounds}
      padding={padding}
      urls={urls}
      attributionBottom={attributionBottom}
      {...(locationPorts ? { locationPorts } : {})}
      testID={testID}
    >
      <Images images={MARKER_IMAGES} />
      <GeoJSONSource id="cousj-route" data={routeData}>
        {layersOf('cousj-route', styles)}
      </GeoJSONSource>
      <GeoJSONSource id="cousj-campus" data={campusData}>
        {layersOf('cousj-campus', styles)}
      </GeoJSONSource>
      <GeoJSONSource id="cousj-markers" data={markerData}>
        {layersOf('cousj-markers', styles)}
      </GeoJSONSource>
    </CousjMap>
  );
}
