// The map at the top of M29 (05 M29 as amended by S0-108): the driver's current route, the route through the new
// stop dashed, and the requester's point, framed in a band above the answer. Like every map it is hidden from
// screen readers: the stop's label and the effect lines under it say the same (05 §4.9).
import { View } from 'react-native';
import { RouteMap } from '../../../map';
import { useAppTheme } from '../../../theme/theme';
import type { RequestMapData } from '../request-map';

/** The band's height, in dp: room for the route and the dot above the first line of the sheet. */
const BAND = 220;
/** Room kept around what is drawn, in dp. */
const MARGIN = 32;

export function RequestMap({ data }: { data: RequestMapData }) {
  const theme = useAppTheme();
  const { base, preview, pin } = data;
  return (
    <View
      style={{ height: BAND, backgroundColor: theme.colors.surfaceVariant }}
      pointerEvents="box-none"
    >
      <RouteMap
        route={null}
        routeParts={base.parts}
        {...(base.departure === undefined ? {} : { departure: base.departure })}
        stops={base.stops}
        campus={base.campus}
        {...(preview === undefined ? {} : { previewRoute: preview })}
        {...(pin === undefined ? {} : { requestPin: pin })}
        // eslint-disable-next-line no-restricted-syntax -- the camera's ViewPadding is physical, as TripRouteMap's
        padding={{ top: MARGIN, left: MARGIN, right: MARGIN, bottom: MARGIN }}
        testID="request.map"
      />
    </View>
  );
}
