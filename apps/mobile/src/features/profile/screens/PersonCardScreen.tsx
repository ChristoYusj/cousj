// M35, the person card (05 M35; 07 §12.2; S0-34..S0-38, S0-58; the S8-TripPage board): the full name as the
// sheet header, VerifiedBadge's `card` ("✓ Verified" over "Has completed a trip on CoUSJ") only when the
// read model's boolean is true and nothing in its place otherwise, the plain line "Signed in with a USJ
// account" for every member, the faculty only when the member added it (the one place riders see it,
// S0-36), this trip's weekly days for a series ("Drives this trip every Monday") and nothing for a one-off
// trip, then Report and Block as rows at the foot (as the trip page's other actions, S0-110). Never a role
// (S0-19). The content only: the route wraps it in the sheet (AppBottomSheet, B27) and reads
// `get_person_card`, or the cached search row for a prospect, whose card has no Block (05 M35).
import { tokens } from '@cousj/design-tokens';
import type { AppIconName } from '@cousj/design-tokens/icons';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { AppIcon, AppText, Avatar, ListRow, VerifiedBadge } from '../../../ui';

export interface PersonCardScreenProps {
  fullName: string;
  /** `get_person_card`'s boolean `verified` (03 DL-19, 02 §5.5): never a date or a reason. */
  verified: boolean;
  /** The faculty the member added on their own profile, as its label; null when none (a prospect's card). */
  faculty: string | null;
  /** The context trip's weekday when it belongs to a weekly series ("Monday"); null for a one-off trip. */
  weeklyDays: string | null;
  onReport: () => void;
  /** Left out for a prospect, who has nothing to block yet (05 M35). */
  onBlock?: () => void;
}

function Line({ icon, text }: { icon: AppIconName; text: string }) {
  const theme = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['3'] }}>
      <AppIcon name={icon} size="sm" />
      <AppText role="secondary" style={{ flex: 1, color: theme.colors.onSurface }}>
        {text}
      </AppText>
    </View>
  );
}

export function PersonCardScreen({
  fullName,
  verified,
  faculty,
  weeklyDays,
  onReport,
  onBlock,
}: PersonCardScreenProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  return (
    <View style={{ paddingVertical: theme.space['4'] }}>
      <View
        style={{
          paddingHorizontal: tokens.layout.gutter,
          gap: theme.space['3'],
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['4'] }}>
          <Avatar name={fullName} size="lg" />
          <View style={{ flex: 1, gap: theme.space['1'] }}>
            <AppText role="screenTitle" style={{ color: theme.colors.onSurface }}>
              {fullName}
            </AppText>
            <VerifiedBadge verified={verified} variant="card" />
          </View>
        </View>
        <Line icon="usjAccount" text={t('person.signedInWithUsj')} />
        {faculty === null ? null : <Line icon="faculty" text={faculty} />}
        {weeklyDays === null ? null : (
          <Line icon="repeat" text={t('person.drivesThisTrip', { days: weeklyDays })} />
        )}
      </View>
      <View style={{ marginTop: theme.space['2'] }}>
        <ListRow
          title={t('person.actions.report')}
          leading={<AppIcon name="report" />}
          onPress={onReport}
          testID="person-report"
        />
        {onBlock === undefined ? null : (
          <ListRow
            title={t('person.actions.block')}
            leading={<AppIcon name="block" />}
            onPress={onBlock}
            testID="person-block"
          />
        )}
      </View>
    </View>
  );
}
