// M26's sheet for a passenger before a seat is booked (05 M26, §4.9; S0-66, S0-67, S0-95, S0-110; B31): the
// title line (the day and the campus, "Mon 12 Oct · To CST Mar Roukoz"), then, once a request is sent, the
// strip "Request pending" with no time, then the trip card's first line and its driver row (the card's
// sheet form), and the ActionBar with the viewer's one action: "Request a seat" for a prospect (it opens
// M27), "Withdraw request", outlined as drawn, for a requester. It takes typed props and calls no server;
// the map, the three heights and the stop list come with their own parts (B14b, B27).
import { tokens } from '@cousj/design-tokens';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { ActionBar, AppText, StatusStrip, TripCard, type TripCardProps } from '../../../ui';
import { tripDay } from '../trip-day';

type WithoutHandlers<T> = T extends unknown
  ? Omit<T, 'onPress' | 'onDriverPress' | 'testID'>
  : never;

export type TripDetailViewer =
  | { role: 'prospect'; onRequest: () => void }
  | { role: 'requested'; onWithdraw: () => void; withdrawing?: boolean };

export interface TripDetailSheetProps {
  /** The trip as the card shows it, with its departure for the title's day. */
  trip: WithoutHandlers<TripCardProps> & { departureAt: Date };
  viewer: TripDetailViewer;
  /** The caller's clock, for "Today" and "Tomorrow". */
  now: Date;
  /** Opens the person card (M35). */
  onDriverPress: () => void;
}

export function TripDetailSheet({ trip, viewer, now, onDriverPress }: TripDetailSheetProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const campus = trip.campus.shortName;
  const titleOf = (date: string) =>
    trip.direction === 'to_campus'
      ? t('trip.title.to', { date, campus })
      : t('trip.title.from', { date, campus });
  const primary =
    viewer.role === 'prospect'
      ? { label: t('trip.actions.requestSeat'), onPress: viewer.onRequest, icon: 'seats' as const }
      : {
          label: t('trip.actions.withdrawRequest'),
          onPress: viewer.onWithdraw,
          loading: viewer.withdrawing ?? false,
          variant: 'tertiary' as const,
        };
  return (
    <View testID="trip.sheet" style={{ backgroundColor: theme.colors.surface }}>
      <View
        style={{
          paddingHorizontal: tokens.layout.gutter,
          paddingTop: theme.space['2'],
          gap: theme.space['3'],
        }}
      >
        <AppText
          role="cardTitle"
          accessibilityRole="header"
          accessibilityLabel={titleOf(tripDay(t, trip.departureAt, now, true))}
        >
          {titleOf(tripDay(t, trip.departureAt, now))}
        </AppText>
        {viewer.role === 'requested' ? (
          <StatusStrip kind="info" icon="time" text={t('trip.state.requestPending')} />
        ) : null}
      </View>
      <TripCard {...trip} onDriverPress={onDriverPress} testID="trip.card" />
      <ActionBar primary={primary} testID="trip.action" />
    </View>
  );
}
