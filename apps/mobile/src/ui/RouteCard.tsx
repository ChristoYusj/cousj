// RouteCard (07 §5.2, S0-68 "F2 A route card"; 05 §4.6): where from and where to as one card on M16 and M22.
// White, a 1 dp outline at radius 16; two rows of at least 64 dp, each a button: the end's mark (the teal dot
// for the member's point, the navy square with the campus glyph), a caption naming the end and the value in
// two lines at most. A 2 dp dotted line joins the marks; a 1 dp line parts the rows. The 48 dp swap button at
// the end edge flips the direction: the rows trade places, the point becomes the drop-off point, and the new
// order is said politely. Each row's name says its end and its action. The campus comes from the campuses
// table (its short_name), never from code; an empty point and the driver's own mark (S0-100) are drawn with
// M16. Press feedback is Paper's ripple (07 §3.8). For the driver (M16, S0-100; B28) the point is "your start"
// or "where you're heading", its mark the navy circle with the car glyph, the size of the campus square, and
// an empty point shows 05 M16's prompt ("Where do you start?" / "Where are you heading?"); the swap after an
// empty point says the new direction alone ("From CST Mar Roukoz"). With no campus yet (M16) the campus row
// stays, empty, opening the campus list and named by its caption: 05's prompt "Which campus?" has no key yet,
// and with no campus there is no swap button (both wait for the student, decisions log, Sat 28 Nov 2026).
// The passenger's empty point (M22, B30) has no prompt in the copy draft either: its row shows its caption
// alone and is named by it, as the empty campus row is (waiting for the student, the same log).
import type { ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { TouchableRipple } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';
import { AppIconButton } from './AppIconButton';
import { AppText } from './AppText';
import { withAlpha } from './colour';
import { RIPPLE, hiddenFromAccessibility } from './state';

/** 02's `trip_direction`. */
export type TripDirection = 'to_campus' | 'from_campus';

export interface RouteCardProps {
  direction: TripDirection;
  /** The campus's short_name, from the campuses table; null until one is chosen (M16). */
  campus: string | null;
  /** The member's point: the pickup point to the campus, the drop-off point from it; null until set. */
  place: string | null;
  /** The driver's card of M16: the start or the destination, the car mark and the empty prompts. */
  forDriver?: boolean;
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
  forDriver = false,
  testID = 'route-card',
}: RouteCardProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const toCampus = direction === 'to_campus';
  const mark = theme.size.iconMd; // 24 dp, the campus square and the point's halo

  const pointMark = (
    <View
      testID={`${testID}-point-mark`}
      {...hiddenFromAccessibility}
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
  const driverMark = (
    <View
      testID={`${testID}-driver-mark`}
      {...hiddenFromAccessibility}
      style={{
        width: mark,
        height: mark,
        borderRadius: theme.radius.full,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AppIcon name="pin.driver" size="sm" color="onPrimary" />
    </View>
  );
  const campusMark = (
    <View
      {...hiddenFromAccessibility}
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
      {...hiddenFromAccessibility}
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
    empty: boolean,
    name: string,
    onPress: () => void,
  ) => (
    <TouchableRipple
      onPress={onPress}
      rippleColor={withAlpha(theme.colors.onSurface, RIPPLE)}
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
          {value === '' ? null : (
            <AppText
              role="body"
              numberOfLines={2}
              style={{ color: empty ? theme.colors.onSurfaceVariant : theme.colors.onSurface }}
            >
              {value}
            </AppText>
          )}
        </View>
      </View>
    </TouchableRipple>
  );

  // The point's caption, its prompt while empty (the driver's only) and its row name.
  const point = forDriver
    ? toCampus
      ? {
          caption: t('route.from.start'),
          prompt: t('route.from.start.placeholder'),
          name:
            place === null
              ? t('route.from.start.empty.a11y')
              : t('route.from.start.a11y', { place }),
        }
      : {
          caption: t('route.to.destination'),
          prompt: t('route.to.destination.placeholder'),
          name:
            place === null
              ? t('route.to.destination.empty.a11y')
              : t('route.to.destination.a11y', { place }),
        }
    : toCampus
      ? {
          caption: t('route.from.pickup'),
          prompt: '',
          name: place === null ? t('route.from.pickup') : t('route.from.pickup.a11y', { place }),
        }
      : {
          caption: t('route.to.dropoff'),
          prompt: '',
          name: place === null ? t('route.to.dropoff') : t('route.to.dropoff.a11y', { place }),
        };
  const pointRow = (first: boolean) =>
    row(
      first,
      forDriver ? driverMark : pointMark,
      point.caption,
      place ?? point.prompt,
      place === null,
      point.name,
      onPressPlace,
    );
  const campusRow = (first: boolean) =>
    toCampus
      ? row(
          first,
          campusMark,
          t('route.to.campus'),
          campus ?? '',
          false,
          campus === null ? t('route.to.campus') : t('route.to.campus.a11y', { campus }),
          onPressCampus,
        )
      : row(
          first,
          campusMark,
          t('route.from.campus'),
          campus ?? '',
          false,
          campus === null ? t('route.from.campus') : t('route.from.campus.a11y', { campus }),
          onPressCampus,
        );

  const swap = () => {
    const next: TripDirection = toCampus ? 'from_campus' : 'to_campus';
    AccessibilityInfo.announceForAccessibilityWithOptions(
      place === null
        ? next === 'from_campus'
          ? t('common.direction.from', { campus })
          : t('common.direction.to', { campus })
        : next === 'from_campus'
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
          {...hiddenFromAccessibility}
          style={{
            height: 1,
            marginStart: mark + theme.space['3'],
            backgroundColor: theme.colors.outlineVariant,
          }}
        />
        {toCampus ? campusRow(false) : pointRow(false)}
      </View>
      {campus === null ? null : (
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
      )}
    </View>
  );
}
