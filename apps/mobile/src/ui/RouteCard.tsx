// RouteCard (07 §5.2, S0-68 "F2 A route card"; 05 §4.6): where from and where to as one card on M16 and M22.
// White, a 1 dp outline at radius 16; two rows of at least 64 dp, each a button: the end's mark (the teal dot
// for the member's point, the navy square with the campus glyph), a caption naming the end and the value in
// two lines at most. A 2 dp dotted line joins the marks; a 1 dp line parts the rows. The 48 dp swap button at
// the end edge flips the direction: the rows trade places, the point becomes the drop-off point, and the new
// order is said politely. Each row's name says its end and its action. The campus comes from the campuses
// table (its short_name), never from code; an empty point and the driver's own mark (S0-100) are drawn with
// M16. Press feedback is Paper's ripple (07 §3.8).
import type { ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { TouchableRipple } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';
import { AppIconButton } from './AppIconButton';
import { AppText } from './AppText';
import { withAlpha } from './colour';

/** 02's `trip_direction`. */
export type TripDirection = 'to_campus' | 'from_campus';

export interface RouteCardProps {
  direction: TripDirection;
  /** The campus's short_name, from the campuses table. */
  campus: string;
  /** The member's point: the pickup point to the campus, the drop-off point from it. */
  place: string;
  onChangeDirection: (next: TripDirection) => void;
  /** Opens the pin picker (M17). */
  onPressPlace: () => void;
  /** Opens the campus list (CampusPicker). */
  onPressCampus: () => void;
  testID?: string;
}

const DOTTED = 2; // the dotted line's width, 2 dp (07 §5.2)

export function RouteCard({
  direction,
  campus,
  place,
  onChangeDirection,
  onPressPlace,
  onPressCampus,
  testID = 'route-card',
}: RouteCardProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const toCampus = direction === 'to_campus';
  const mark = theme.size.iconMd; // 24 dp, the campus square and the point's halo
  const hidden = {
    accessible: false,
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants',
  } as const;

  const pointMark = (
    <View
      {...hidden}
      style={{
        width: mark,
        height: mark,
        borderRadius: theme.radius.full,
        backgroundColor: theme.colors.tealWash,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: theme.space['3'],
          height: theme.space['3'],
          borderRadius: theme.radius.full,
          backgroundColor: theme.colors.success,
        }}
      />
    </View>
  );
  const campusMark = (
    <View
      {...hidden}
      style={{
        width: mark,
        height: mark,
        borderRadius: theme.radius.xs,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AppIcon name="campus" size="sm" color="onPrimary" />
    </View>
  );

  const dots = (
    <View
      testID={`${testID}-dots`}
      {...hidden}
      style={{
        flex: 1,
        borderStyle: 'dotted',
        borderStartWidth: DOTTED,
        borderColor: theme.colors.outline,
      }}
    />
  );

  const row = (
    first: boolean,
    markView: ReactNode,
    caption: string,
    value: string,
    name: string,
    onPress: () => void,
  ) => (
    <TouchableRipple
      onPress={onPress}
      rippleColor={withAlpha(theme.colors.onSurface, 0.12)}
      accessibilityRole="button"
      accessibilityLabel={name}
      style={{ minHeight: theme.space['10'], minWidth: theme.size.touchMin }}
    >
      <View style={{ flexDirection: 'row', flexGrow: 1, gap: theme.space['3'] }}>
        <View style={{ width: mark, alignItems: 'center' }}>
          {first ? <View style={{ flex: 1 }} /> : dots}
          {markView}
          {first ? dots : <View style={{ flex: 1 }} />}
        </View>
        <View style={{ flex: 1, justifyContent: 'center', paddingVertical: theme.space['3'] }}>
          <AppText role="caption" style={{ color: theme.colors.onSurfaceVariant }}>
            {caption}
          </AppText>
          <AppText role="body" numberOfLines={2} style={{ color: theme.colors.onSurface }}>
            {value}
          </AppText>
        </View>
      </View>
    </TouchableRipple>
  );

  const pointRow = (first: boolean) =>
    toCampus
      ? row(
          first,
          pointMark,
          t('route.from.pickup'),
          place,
          t('route.from.pickup.a11y', { place }),
          onPressPlace,
        )
      : row(
          first,
          pointMark,
          t('route.to.dropoff'),
          place,
          t('route.to.dropoff.a11y', { place }),
          onPressPlace,
        );
  const campusRow = (first: boolean) =>
    toCampus
      ? row(
          first,
          campusMark,
          t('route.to.campus'),
          campus,
          t('route.to.campus.a11y', { campus }),
          onPressCampus,
        )
      : row(
          first,
          campusMark,
          t('route.from.campus'),
          campus,
          t('route.from.campus.a11y', { campus }),
          onPressCampus,
        );

  const swap = () => {
    const next: TripDirection = toCampus ? 'from_campus' : 'to_campus';
    AccessibilityInfo.announceForAccessibilityWithOptions(
      next === 'from_campus'
        ? t('route.swapped.fromCampus.a11y', { campus, place })
        : t('route.swapped.toCampus.a11y', { campus, place }),
      { queue: true },
    );
    onChangeDirection(next);
  };

  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.outline,
        borderRadius: theme.radius.md,
        paddingStart: theme.space['4'],
        paddingEnd: theme.space['2'],
        overflow: 'hidden',
      }}
    >
      <View style={{ flex: 1 }}>
        {toCampus ? pointRow(true) : campusRow(true)}
        <View
          {...hidden}
          style={{
            height: 1,
            marginStart: mark + theme.space['3'],
            backgroundColor: theme.colors.outlineVariant,
          }}
        />
        {toCampus ? campusRow(false) : pointRow(false)}
      </View>
      <AppIconButton
        icon="route.swap"
        color="primary"
        outlined
        accessibilityLabel={
          toCampus
            ? t('route.swap.fromCampus.a11y', { campus })
            : t('route.swap.toCampus.a11y', { campus })
        }
        onPress={swap}
        testID={`${testID}-swap`}
      />
    </View>
  );
}
