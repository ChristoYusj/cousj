// IconTile: the 24 dp navy glyph on the 48 dp white tile of quick actions, list leads and empty states (07 §4,
// S0-52; §5.11), radius 14, lifted by elevation.tile. Android: Paper's Surface at elevation 1 holding the icon;
// iOS: the two shadows of elevation.tile as drawn. It sits beside a label or a line of text, so the screen
// reader skips it. In a list row (TripRow) the tile is 44 dp.
import { tokens } from '@cousj/design-tokens';
import type { AppIconName } from '@cousj/design-tokens/icons';
import { Platform, View, type ViewStyle } from 'react-native';
import { Surface } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';

const SHADOW: ViewStyle['boxShadow'] = tokens.elevation.tile.map((shadow) => ({
  offsetX: shadow.offsetX,
  offsetY: shadow.offsetY,
  blurRadius: shadow.blur,
  spreadDistance: shadow.spread,
  color: shadow.color,
}));

export interface IconTileProps {
  name: AppIconName;
  /** The list rows' tile, 44 dp (07 §3.4 `size.iconTile`, §4; `TripRow`, S0-69). */
  inRow?: boolean;
  testID?: string;
}

export function IconTile({ name, inRow = false, testID }: IconTileProps) {
  const theme = useAppTheme();
  // 44 dp has no token of its own: 07 §3.4 writes it as the 48 dp tile "44 dp in list rows".
  const side = inRow ? theme.size.iconTile - theme.space['1'] : theme.size.iconTile;
  const tile: ViewStyle = {
    width: side,
    height: side,
    borderRadius: theme.radius.tile,
    // The tile's own white, not Surface's tonal level 1 (src/ui/OVERRIDES.md).
    backgroundColor: theme.colors.iconTile,
    alignItems: 'center',
    justifyContent: 'center',
  };
  const hidden = {
    testID,
    accessible: false,
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants',
  } as const;
  const icon = <AppIcon name={name} color="onIconTile" />;
  if (Platform.OS === 'android') {
    return (
      <Surface elevation={1} style={tile} {...hidden}>
        {icon}
      </Surface>
    );
  }
  return (
    <View style={[tile, { boxShadow: SHADOW }]} {...hidden}>
      {icon}
    </View>
  );
}
