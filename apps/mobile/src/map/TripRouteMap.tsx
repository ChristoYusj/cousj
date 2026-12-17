// The fixed route map behind M26's and M23's sheet (05 §4.9; JD1): RouteMap fed with a trip's map data, framed on
// everything it draws inside the part of the screen the sheet leaves free. It fills its parent, under the sheet
// (a later sibling); the sheet's own height is the bottom padding. Hidden from screen readers like every map: the screen's
// text says the same. It never asks for the position.
import { useMemo } from 'react';
import { View } from 'react-native';
import { RouteMap } from './RouteMap';
import type { TripMapData } from './trip-map';

const FILL = { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 } as const;

/** Room kept around the drawn trip, in dp. */
const MARGIN = 48;

export interface TripRouteMapProps {
  data: TripMapData;
  /** Height the sheet covers at the bottom, in dp. */
  sheetHeight?: number;
  testID?: string;
}

export function TripRouteMap({ data, sheetHeight = 0, testID = 'trip.map' }: TripRouteMapProps) {
  // The camera's ViewPadding is physical, not a style (MapLibre's own keys): equal on both sides, so no
  // right-to-left flip is lost.
  const padding = useMemo(
    // eslint-disable-next-line no-restricted-syntax
    () => ({ top: MARGIN, left: MARGIN, right: MARGIN, bottom: sheetHeight + MARGIN }),
    [sheetHeight],
  );
  return (
    <View style={FILL} pointerEvents="box-none">
      <RouteMap
        route={null}
        routeParts={data.parts}
        {...(data.departure === undefined ? {} : { departure: data.departure })}
        stops={data.stops}
        {...(data.myStop === undefined ? {} : { myStop: data.myStop })}
        campus={data.campus}
        padding={padding}
        attributionBottom={sheetHeight}
        testID={testID}
      />
    </View>
  );
}
