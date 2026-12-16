// CousjMap (05 §4.9, D9; B14b): the app's one MapLibre map, in map style D. The map itself is hidden from
// screen readers (05 RouteMap: a StopList or a label card beside it is the text twin); MapLibre's own logo and
// attribution button are off, since our AttributionControl draws the credit, always visible (07 §5.3, §6.1);
// the compass shows when the map is rotated, tinted `primary` (07's CousjMap row).
// Location (Q8b; 05 §10.1; 08 BR-07.1): only a map that needs the position (`askLocation`, the pin picker M17)
// asks, once, the first time it opens, after our explainer and Continue; Home and the trip day never ask. Refused,
// the map still works and a tap gives the point to place a pin by hand. A config URL that is not http(s) shows no
// map (fails closed). Without `urls`, the map takes them from the public config (B14b part C, map-config.ts):
// our own tiles, or OpenFreeMap when an admin chose that fallback; while they are read, and with no usable
// config, it shows no map, only the credit, and asks nothing.
import {
  Camera,
  Map,
  UserLocation,
  type PressEvent,
  type ViewPadding,
} from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { type NativeSyntheticEvent, StyleSheet, View } from 'react-native';
import style from '../../assets/map/cousj-light.json';
import { useAppTheme } from '../theme/theme';
import { useTranslation } from 'react-i18next';
import { AppButton } from '../ui/AppButton';
import { AppText } from '../ui/AppText';
import { AttributionControl } from '../ui/AttributionControl';
import { locationOnMapOpen, type MapLocationAccess, type MapLocationPorts } from './map-location';
import { platformLocationPorts } from './map-location-ports';
import { useMapUrls } from './map-config';
import { type MapUrls, resolveMapStyle } from './map-style';
import type { GeoBounds } from './route-layers';

export type LatLng = { lat: number; lng: number };

export interface CousjMapProps {
  center: LatLng;
  /** The tile, glyph and sprite URLs; left out, they come from the public config (`map.*`). */
  urls?: MapUrls;
  zoom?: number;
  /** A box to frame instead of the centre and zoom (the route map, B14b part D). */
  bounds?: GeoBounds | null;
  /** Where the screen's sheet and buttons cover the map, so the framed box stays in the part left free. */
  padding?: ViewPadding;
  /** A tap on the map: the point, for placing a pin by hand. */
  onPress?: (point: LatLng) => void;
  /** Asks for the member's position on the first open (the pin picker only, 05 §10.1); off by default. */
  askLocation?: boolean;
  /** The credit's distance from the bottom, so a screen keeps it 8 dp above its sheet (07 §5.3). */
  attributionBottom?: number;
  children?: ReactNode;
  /** The platform's location ports; tests give fakes. */
  locationPorts?: MapLocationPorts;
  testID?: string;
}

function safeStyle(urls: MapUrls | null) {
  if (urls === null) return null;
  try {
    return resolveMapStyle(style, urls);
  } catch {
    return null;
  }
}

export function CousjMap({
  center,
  urls: given,
  zoom = 13,
  bounds,
  padding,
  onPress,
  askLocation = false,
  attributionBottom,
  children,
  locationPorts = platformLocationPorts,
  testID = 'cousj-map',
}: CousjMapProps) {
  const theme = useAppTheme();
  const configured = useMapUrls(given === undefined);
  const urls = given ?? configured;
  const mapStyle = useMemo(
    () => safeStyle(urls),
    [urls?.tilesUrl, urls?.glyphsUrl, urls?.spriteUrl], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const { t } = useTranslation();
  const [access, setAccess] = useState<MapLocationAccess | null>(null);
  // The explainer's answer, while it is on screen
  const [explainer, setExplainer] = useState<((go: boolean) => void) | null>(null);

  useEffect(() => {
    if (mapStyle === null || !askLocation) return;
    let live = true;
    // The open explainer's resolver, so that leaving the map answers it "no" and the shared ask settles (round 2)
    let answer: ((go: boolean) => void) | null = null;
    const explain = () =>
      new Promise<boolean>((resolve) => {
        if (!live) return resolve(false);
        answer = resolve;
        setExplainer(() => (go: boolean) => {
          answer = null;
          setExplainer(null);
          resolve(go);
        });
      });
    void locationOnMapOpen(locationPorts, explain).then((answer) => {
      if (live) setAccess(answer);
    });
    return () => {
      live = false;
      answer?.(false);
      answer = null;
      setExplainer(null);
    };
  }, [mapStyle, askLocation, locationPorts]);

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
          tintColor={theme.colors.primary}
          onPress={(event: NativeSyntheticEvent<PressEvent>) => {
            const [lng, lat] = event.nativeEvent.lngLat;
            onPress?.({ lat, lng });
          }}
          testID="maplibre-map"
        >
          <Camera
            initialViewState={
              bounds ? { bounds: [...bounds], padding } : { center: [center.lng, center.lat], zoom }
            }
          />
          {access === 'granted' && <UserLocation />}
          {children}
        </Map>
      )}
      <View style={{ position: 'absolute', end: edge, bottom: attributionBottom ?? edge }}>
        <AttributionControl />
      </View>
      {explainer !== null && (
        <View
          testID="map-location-explainer"
          style={{
            position: 'absolute',
            start: edge * 2,
            end: edge * 2,
            top: edge * 2,
            padding: edge * 2,
            gap: edge * 2,
            borderRadius: theme.radius.md,
            backgroundColor: theme.colors.surface,
          }}
        >
          <AppText role="body">{t('pin.location_explainer')}</AppText>
          <AppButton label={t('common.continue')} onPress={() => explainer(true)} />
          <AppButton label={t('common.notNow')} variant="text" onPress={() => explainer(false)} />
        </View>
      )}
    </View>
  );
}
