// CampusesMap (05 M11, §4.9; 07 §6.4; B14b): Home's map, every active campus as a navy pin with its short-name block
// (the campus layers of route-layers.ts), framed to show them all, or centred on a lone one. A tap on a pin gives
// that campus's id, and M22 opens with it chosen. It draws no other member's point, route or position (05 M11 P1,
// P5) and never asks for the position; like every map it is hidden from screen readers, since M22's list reaches
// every campus (05 M11 A11y). Home leaves it out while the points are not read, and when they cannot be.
import {
  GeoJSONSource,
  Images,
  Layer,
  type LayerProps,
  type PressEventWithFeatures,
  type ViewPadding,
} from '@maplibre/maplibre-react-native';
import type { CampusPoint } from '@cousj/api-client';
import { useMemo, type Ref } from 'react';
import type { NativeSyntheticEvent } from 'react-native';
import { useAppTheme } from '../theme/theme';
import { CousjMap, type CousjMapHandle } from './CousjMap';
import { MARKER_IMAGES } from './marker-images';
import type { MapLocationPorts } from './map-location';
import type { MapUrls } from './map-style';
import { ROUTE_LAYER_IDS, routeBounds, routeLayerStyles } from './route-layers';

const CAMPUS_LAYERS = ROUTE_LAYER_IDS.filter((id) => id.startsWith('cousj-campus-'));

export interface CampusesMapProps {
  campuses: readonly CampusPoint[];
  /** A tap on a campus pin: the campus's id. */
  onSelect: (campusId: string) => void;
  /** Where the card covers the map, so the framed box stays in the part left free. */
  padding?: ViewPadding;
  attributionBottom?: number;
  /** The map's style loaded or failed: a failure is Home's "Map unavailable". */
  onLoadState?: (state: 'loaded' | 'failed') => void;
  /** The camera's handle, for the zoom buttons. */
  ref?: Ref<CousjMapHandle>;
  urls?: MapUrls;
  locationPorts?: MapLocationPorts;
  testID?: string;
}

export function CampusesMap({
  campuses,
  onSelect,
  padding,
  attributionBottom,
  onLoadState,
  ref,
  urls,
  locationPorts,
  testID = 'campuses-map',
}: CampusesMapProps) {
  const theme = useAppTheme();
  const styles = useMemo(
    () => routeLayerStyles(theme.map, theme.size.mapRoute),
    [theme.map, theme.size.mapRoute],
  );
  const data = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: campuses.map((c) => ({
        type: 'Feature' as const,
        properties: { id: c.id, code: c.code },
        geometry: { type: 'Point' as const, coordinates: [c.at.lng, c.at.lat] },
      })),
    }),
    [campuses],
  );
  // One campus is a box with no size: the map centres on it at its default zoom instead.
  const bounds = campuses.length > 1 ? routeBounds(campuses.map((c) => c.at)) : null;
  const first = campuses[0]?.at ?? { lat: 33.89, lng: 35.5 };
  return (
    <CousjMap
      ref={ref}
      center={first}
      bounds={bounds}
      onLoadState={onLoadState}
      padding={padding}
      urls={urls}
      attributionBottom={attributionBottom}
      {...(locationPorts ? { locationPorts } : {})}
      testID={testID}
    >
      <Images images={MARKER_IMAGES} />
      <GeoJSONSource
        id="cousj-campus"
        data={data}
        onPress={(event: NativeSyntheticEvent<PressEventWithFeatures>) => {
          const id: unknown = event.nativeEvent.features[0]?.properties?.id;
          if (typeof id === 'string') onSelect(id);
        }}
      >
        {CAMPUS_LAYERS.map((id) => (
          // The style is plain data checked by route-layers.test.ts; MapLibre's types want its own expression tuples.
          <Layer key={id} {...(styles[id] as unknown as LayerProps)} id={id} />
        ))}
      </GeoJSONSource>
    </CousjMap>
  );
}
