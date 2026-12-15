// M21, the Published page (05 M21, S0-103; the S7-Published F0 board): a white page, the pale-teal disc with
// the teal check (good news), "Your trip is published" (the page's header), the trip in one line ("Tue 15 Dec ·
// To CST Mar Roukoz"), then at the bottom Find passengers now (filled, M28), Add the return trip (outlined; only
// after a trip to the campus) and Done (a text button, M26). An action whose screen is not built yet has no
// handler and is not drawn (05 M12: a dead link is not allowed): Find passengers now waits for M28 (B32). The
// one-day line is the trip title's (`trip.title.*`); a weekly trip's names its day and weekday ("Tue 15 Dec, then
// every Tuesday · To CST Mar Roukoz"; B29), or the weekday alone when its series made no date yet.
// The first-publish notifications sheet (S0-78) belongs to the push lane (B25) and is drawn over this page by
// the route. The disc is the 64 dp avatar size: the tokens have no 72 dp size (notes as built).
import { tokens } from '@cousj/design-tokens';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TripDirection } from '../../../ui';
import { useAppTheme } from '../../../theme/theme';
import { AppButton, AppIcon, AppText } from '../../../ui';
import { repeatLine } from '../repeat-line';
import type { LocalDate } from '../when';

export interface PublishedScreenProps {
  day: LocalDate;
  direction: TripDirection;
  /** The campus's short_name. */
  campus: string;
  /** A weekly trip (05 M16 "Every week"; B29). */
  weekly?: boolean;
  /** The series made the chosen day (false: a holiday or a clash skipped it). */
  dayMade?: boolean;
  /** Opens M28; absent until M28 exists. */
  onFindPassengers?: () => void;
  /** Opens M16 for the trip back; offered only after a trip to the campus. */
  onAddReturn?: () => void;
  onDone: () => void;
}

export function PublishedScreen({
  day,
  direction,
  campus,
  weekly = false,
  dayMade = true,
  onFindPassengers,
  onAddReturn,
  onDone,
}: PublishedScreenProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const date = repeatLine(t, day, weekly, dayMade);
  const line =
    direction === 'to_campus'
      ? t('trip.title.to', { date, campus })
      : t('trip.title.from', { date, campus });
  const disc = theme.size.avatarLg;
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface }}>
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: tokens.layout.gutter,
          gap: theme.space['3'],
        }}
      >
        <View
          style={{
            width: disc,
            height: disc,
            borderRadius: theme.radius.full,
            backgroundColor: theme.colors.successContainer,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppIcon name="accept" size="lg" color="success" />
        </View>
        <AppText role="screenTitle" style={{ color: theme.colors.primary, textAlign: 'center' }}>
          {t('publish.done.title')}
        </AppText>
        <AppText role="body" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}>
          {line}
        </AppText>
      </View>
      <View
        style={{
          paddingHorizontal: tokens.layout.gutter,
          paddingBottom: theme.space['4'],
          gap: theme.space['3'],
        }}
      >
        {onFindPassengers === undefined ? null : (
          <AppButton
            size="lg"
            label={t('publish.done.findPassengers')}
            onPress={onFindPassengers}
            testID="published-find"
          />
        )}
        {onAddReturn === undefined || direction !== 'to_campus' ? null : (
          <AppButton
            size="lg"
            variant="tertiary"
            label={t('publish.done.addReturn')}
            onPress={onAddReturn}
            testID="published-return"
          />
        )}
        <AppButton
          size="lg"
          variant="text"
          label={t('common.done')}
          onPress={onDone}
          testID="published-done"
        />
      </View>
    </View>
  );
}
