// AttributionControl (07 §5.3, §6.1; 01 §9.3): the map's credit, "OpenFreeMap © OpenMapTiles Data from
// OpenStreetMap", always visible. The caption role in onSurfaceVariant, never a base-map label grey (OSMF
// asks for an easy-to-read credit), whole (it wraps, never cut), on an 82 % white plate padded 2 / 6 dp.
// The plate is one link to the OpenStreetMap copyright page (ODbL), opened in the system browser, with a
// hitSlop that makes its target 48 dp high. The screen places it 8 dp from the edge and 8 dp above the sheet
// (07 §5.3); the full credits (the Liberty design, CC BY 4.0) are on About/Credits (M66b).
import { Linking, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../theme/theme';
import { AppText } from './AppText';
import { withAlpha } from './colour';

/** The ODbL licence page that OpenStreetMap asks the credit to link to (07 §6.1 item 2). */
export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

/** The plate's white at 82 % (07 §5.3, as map-lab renders it). */
const PLATE_ALPHA = 0.82;

export interface AttributionControlProps {
  testID?: string;
}

export function AttributionControl({ testID = 'map-attribution' }: AttributionControlProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const credit = t('map.attribution');
  const plate = { vertical: 2, horizontal: 6 }; // 07 §5.3's 2 / 6 dp, finer than the spacing scale
  // The caption's 16 dp line plus the plate's padding, grown to 48 dp by the slop above and below.
  const slop = Math.max(0, (theme.size.touchMin - (16 + 2 * plate.vertical)) / 2);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={credit}
      accessibilityHint={t('map.attribution.a11yHint')}
      onPress={() => {
        Linking.openURL(OSM_COPYRIGHT_URL).catch(() => undefined);
      }}
      hitSlop={{ top: slop, bottom: slop }}
      testID={testID}
      style={{
        alignSelf: 'flex-start',
        minHeight: theme.size.touchMin - 2 * slop,
        minWidth: theme.size.touchMin,
        justifyContent: 'center',
        paddingVertical: plate.vertical,
        paddingHorizontal: plate.horizontal,
        borderRadius: theme.radius.xs,
        backgroundColor: withAlpha(theme.colors.surface, PLATE_ALPHA),
      }}
    >
      <AppText role="caption" style={{ color: theme.colors.onSurfaceVariant }}>
        {credit}
      </AppText>
    </Pressable>
  );
}
