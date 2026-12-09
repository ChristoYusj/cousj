// CousjMap (05 §4.9, D9; B14b): the app's one MapLibre map, in map style D. The map itself is hidden from
// screen readers (05 RouteMap: a StopList or a label card beside it is the text twin); MapLibre's own logo and
// attribution button are off, since our AttributionControl draws the credit, always visible (07 §5.3, §6.1).
// Location (Q8b): asked once, when a map first opens, never at app start; refused, the map still works and a
// tap gives the point to place a pin by hand. A config URL that is not http(s) shows no map (fails closed).
import { Camera, Map, UserLocation, type PressEvent } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { type NativeSyntheticEvent, StyleSheet, View } from 'react-native';
import style from '../../assets/map/cousj-light.json';
import { useAppTheme } from '../theme/theme';
import { AttributionControl } from '../ui/AttributionControl';
import { locationOnMapOpen, type MapLocationAccess, type MapLocationPorts } from './map-location';
import { platformLocationPorts } from './map-location-ports';
import { type MapUrls, resolveMapStyle } from './map-style';

export type LatLng = { lat: number; lng: number };

export interface CousjMapProps {
  center: LatLng;
  urls: MapUrls;
  zoom?: number;
  /** A tap on the map: the point, for placing a pin by hand. */
  onPress?: (point: LatLng) => void;
  /** The credit's distance from the bottom, so a screen keeps it 8 dp above its sheet (07 §5.3). */
  attributionBottom?: number;
  children?: ReactNode;
  /** The platform's location ports; tests give fakes. */
  locationPorts?: MapLocationPorts;
  testID?: string;
}

function safeStyle(urls: MapUrls) {
  try {
    return resolveMapStyle(style, urls);
  } catch {
    return null;
  }
}

export function CousjMap({
  center,
  urls,
  zoom = 13,
  onPress,
  attributionBottom,
  children,
  locationPorts = platformLocationPorts,
  testID = 'cousj-map',
}: CousjMapProps) {
  const theme = useAppTheme();
  const mapStyle = useMemo(
    () => safeStyle(urls),
    [urls.tilesUrl, urls.glyphsUrl, urls.spriteUrl], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [access, setAccess] = useState<MapLocationAccess | null>(null);

  useEffect(() => {
    if (mapStyle === null) return;
    let live = true;
    void locationOnMapOpen(locationPorts).then((answer) => {
      if (live) setAccess(answer);
    });
    return () => {
      live = false;
    };
  }, [mapStyle, locationPorts]);

  const edge = theme.space['2'];
  return (
    <View style={StyleSheet.absoluteFill} testID={testID}>
      {mapStyle !== null && (
        <Map
          style={StyleSheet.absoluteFill}
          mapStyle={mapStyle}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          attribution={false}
          logo={false}
          compass={false}
          onPress={(event: NativeSyntheticEvent<PressEvent>) => {
            const [lng, lat] = event.nativeEvent.lngLat;
            onPress?.({ lat, lng });
          }}
          testID="maplibre-map"
        >
          <Camera initialViewState={{ center: [center.lng, center.lat], zoom }} />
          {access === 'granted' && <UserLocation />}
          {children}
        </Map>
      )}
      <View style={{ position: 'absolute', end: edge, bottom: attributionBottom ?? edge }}>
        <AttributionControl />
      </View>
    </View>
  );
}
