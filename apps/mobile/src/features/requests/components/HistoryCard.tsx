// A History card (05 M13 History, 7 days; the S8-Requests board): the initials, the full name with the
// check when earned, and one line for how it ended. Not pressable: the board draws no chevron.
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { AppText, Avatar, Card } from '../../../ui';
import { beirutDay } from '../beirut';
import type { HistoryItem } from '../types';
import { MemberName } from './parts';

export function HistoryCard({ item }: { item: HistoryItem }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const line =
    item.outcome === 'acceptedByThem'
      ? t('requests.history.accepted', { date: beirutDay(item.at) })
      : item.outcome === 'expired'
        ? t('requests.status.expired')
        : t('requests.status.withdrawnAuto');
  return (
    <Card testID={`history-${item.id}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['3'] }}>
        <Avatar name={item.otherMember.name} />
        <View style={{ flex: 1, gap: theme.space['1'] }}>
          <MemberName member={item.otherMember} />
          <AppText role="secondary" style={{ color: theme.colors.onSurfaceVariant }}>
            {line}
          </AppText>
        </View>
      </View>
    </Card>
  );
}
