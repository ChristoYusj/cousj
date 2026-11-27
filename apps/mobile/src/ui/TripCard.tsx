// TripCard (07 §5.5, 05 §4.6; S0-58, S0-63, S0-64, S0-65, S0-94; B30): the passenger's search result on
// M23, the `searchResult` variant, drawn in the results' outlined box (1 dp outlineVariant, radius 16).
// To a campus the first line is two columns: "Pickup" over the range (tripTime) and "Arrives by" over the
// driver's promise (navy), the labels on one line and the times on one baseline; the columns wrap when
// they no longer fit side by side, so at the large text sizes each label stays with its value. From a
// campus it is "Leaves CST 17:30". No arrow, no driver start time, no detour, no car, no weekly days, no
// role and no "≈". Then the ride status line when there is one, a 1 dp line and the driver row: the avatar,
// the full name on two lines at most with the Verified check kept with its last word (nothing when it is
// not earned), the seats chip in a fixed place 12 dp before the chevron. Two buttons: the card reads the
// times and the campus, which it does not show; the driver row reads the name, Verified and the seats.
// It takes the read model's instants and formats them itself (lib/time.ts): no server call here.
import { tokens } from '@cousj/design-tokens';
import type { AppIconName } from '@cousj/design-tokens/icons';
import { tk } from '@cousj/i18n';
import { View } from 'react-native';
import { TouchableRipple } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { formatTime, formatTimeRange, pickupRange } from '../lib/time';
import { useAppTheme } from '../theme/theme';
import { AppIcon, type IconColour } from './AppIcon';
import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { withAlpha } from './colour';
import { hiddenFromAccessibility, RIPPLE } from './state';
import { VerifiedBadge } from './VerifiedBadge';

// A no-break space: keeps the check with the name's last word (§5.5).
const NBSP = String.fromCharCode(0xa0);
// A zero-width space in the tripTime role: it gives the promise's row the range's line and baseline.
const STRUT = String.fromCharCode(0x200b);
const LINE = 1; // the box's outline and the line above the driver row, 1 dp (S0-94; 07 §5.5)

/** The ride status line of a booked passenger (07 §5.5's table); the two lines with a dot come later. */
export type TripCardStatus =
  | { kind: 'notStarted' | 'notShared' | 'ended' }
  /** To a campus only: the live estimate of the arrival has passed the promise. */
  | { kind: 'late'; estimatedArrivalAt: Date };

const STATUS: Record<TripCardStatus['kind'], { icon: AppIconName; ink: IconColour; key: string }> =
  {
    notStarted: {
      icon: 'status.pending',
      ink: 'onSurfaceVariant',
      key: tk('tripday.status.notStarted'),
    },
    late: { icon: 'promise.risk', ink: 'warning', key: tk('tripday.status.late') },
    notShared: { icon: 'status.info', ink: 'onSurfaceVariant', key: tk('tripday.live.notShared') },
    ended: {
      icon: 'status.info',
      ink: 'onSurfaceVariant',
      key: tk('tripday.live.endedTimeLimit'),
    },
  };

interface TripCardBase {
  /** The trip's campus, from the campuses table: `short_name` is read, `code` is shown. */
  campus: { shortName: string; code: string };
  /** The driver's full name and the read model's `verified`. */
  driver: { name: string; verified: boolean };
  seatsLeft: number;
  status?: TripCardStatus;
  /** Opens the trip (M26). */
  onPress: () => void;
  /** Opens the person card (M35). */
  onDriverPress: () => void;
  testID?: string;
}

export type TripCardProps = TripCardBase &
  (
    | {
        direction: 'to_campus';
        /** The pickup stop's `eta_at` (a prospect: `prospect_preview.pickup_eta_at`). */
        pickupEtaAt: Date;
        /** The pickup stop's `promised_at`; a prospect has none yet. */
        promisedPickupAt?: Date;
        /** The driver's promise, `latest_arrival_at`: never an estimate. */
        latestArrivalAt: Date;
      }
    | { direction: 'from_campus'; departsAt: Date }
  );

export function TripCard(props: TripCardProps) {
  const { campus, driver, seatsLeft, status, onPress, onDriverPress, testID = 'trip-card' } = props;
  const theme = useAppTheme();
  const { t } = useTranslation();
  const ripple = withAlpha(theme.colors.onSurface, RIPPLE);
  const pad = tokens.layout.cardPadding;
  const caption = { color: theme.colors.onSurfaceVariant };

  // To a campus: the range and the promise; from a campus: the departure.
  const to =
    props.direction === 'to_campus'
      ? {
          range: pickupRange(props.pickupEtaAt, props.promisedPickupAt),
          arrival: formatTime(props.latestArrivalAt),
        }
      : undefined;
  const leaves = props.direction === 'from_campus' ? formatTime(props.departsAt) : undefined;
  const line =
    to === undefined
      ? t('trip.leavesCampus.a11y', { campus: campus.shortName, time: leaves })
      : t('trip.card.to.a11y', {
          pickup: t('trip.pickupRange.a11y', {
            from: formatTime(to.range.from),
            to: formatTime(to.range.to),
          }),
          arrival: t('trip.arrivesBy.a11y', { time: to.arrival }),
          campus: campus.shortName,
        });

  const look = status === undefined ? undefined : STATUS[status.kind];
  const late =
    status?.kind === 'late'
      ? { campus: campus.code, time: formatTime(status.estimatedArrivalAt) }
      : undefined;
  const statusText = look === undefined ? undefined : t(look.key, late);
  const statusSpoken = late === undefined ? statusText : t('tripday.status.late.a11y', late);
  const cardName =
    statusSpoken === undefined
      ? t('trip.card.a11y', { line })
      : t('trip.card.withStatus.a11y', { line, status: statusSpoken });
  const driverName = driver.verified
    ? t('trip.card.driver.verified.a11y', { name: driver.name, count: seatsLeft })
    : t('trip.card.driver.a11y', { name: driver.name, count: seatsLeft });

  return (
    <View
      testID={testID}
      style={{
        borderWidth: LINE,
        borderColor: theme.colors.outlineVariant,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.surface,
        overflow: 'hidden',
      }}
    >
      <TouchableRipple
        onPress={onPress}
        rippleColor={ripple}
        accessibilityRole="button"
        accessibilityLabel={cardName}
        accessibilityHint={t('trip.open.a11yHint')}
        style={{ minHeight: theme.size.touchMin, minWidth: theme.size.touchMin, padding: pad }}
      >
        <View style={{ gap: theme.space['2'] }}>
          {to === undefined ? (
            <AppText role="tripTime" style={{ color: theme.colors.onSurface }}>
              {t('trip.leavesCampus', { campusCode: campus.code, time: leaves })}
            </AppText>
          ) : (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                columnGap: theme.space['3'],
                rowGap: theme.space['2'],
              }}
            >
              <View style={{ flexShrink: 1 }}>
                <AppText role="caption" style={caption}>
                  {t('trip.pickupLabel')}
                </AppText>
                <AppText role="tripTime" style={{ color: theme.colors.onSurface }}>
                  {formatTimeRange(to.range.from, to.range.to)}
                </AppText>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <AppText role="caption" style={caption}>
                  {t('trip.arrivesBy')}
                </AppText>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <AppText role="tripTime" {...hiddenFromAccessibility}>
                    {STRUT}
                  </AppText>
                  {/* The promise: sectionTitle's size and weight, read as text, not as a header. */}
                  <AppText
                    role="sectionTitle"
                    accessibilityRole="text"
                    style={{ color: theme.colors.primary, fontVariant: ['tabular-nums'] }}
                  >
                    {to.arrival}
                  </AppText>
                </View>
              </View>
            </View>
          )}
          {look === undefined ? null : (
            <View
              testID={`${testID}-status`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['1'] }}
            >
              <AppIcon name={look.icon} size="sm" color={look.ink} />
              <AppText role="secondary" style={{ color: theme.colors[look.ink], flexShrink: 1 }}>
                {statusText}
              </AppText>
            </View>
          )}
        </View>
      </TouchableRipple>
      <View style={{ height: LINE, backgroundColor: theme.colors.outlineVariant }} />
      <TouchableRipple
        onPress={onDriverPress}
        rippleColor={ripple}
        accessibilityRole="button"
        accessibilityLabel={driverName}
        accessibilityHint={t('person.open.a11yHint')}
        style={{
          minHeight: theme.size.touchMin,
          minWidth: theme.size.touchMin,
          paddingHorizontal: pad,
          paddingVertical: theme.space['2'],
          justifyContent: 'center',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Avatar name={driver.name} testID={`${testID}-avatar`} />
          <View testID={`${testID}-name`} style={{ flex: 1, marginStart: theme.space['3'] }}>
            <AppText role="cardTitle" numberOfLines={2} style={{ color: theme.colors.onSurface }}>
              {driver.name}
              {driver.verified ? (
                <>
                  {NBSP}
                  <VerifiedBadge verified variant="inline" decorative />
                </>
              ) : null}
            </AppText>
          </View>
          <View
            testID={`${testID}-seats`}
            style={{
              flexShrink: 0,
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.space['1'],
              minHeight: theme.size.badgeHeight,
              paddingHorizontal: theme.space['2'],
              marginStart: theme.space['2'],
              marginEnd: theme.space['3'],
              borderRadius: theme.radius.full,
              backgroundColor: theme.colors.tealWash,
            }}
          >
            <AppIcon name="seats" size="sm" color="success" />
            <AppText role="chip" style={{ color: theme.colors.success }}>
              {t('trip.seatsLeftShort', { count: seatsLeft })}
            </AppText>
          </View>
          <AppIcon name="chevron.next" />
        </View>
      </TouchableRipple>
    </View>
  );
}
