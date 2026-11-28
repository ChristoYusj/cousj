// A To answer card (05 M13, S0-107, S0-109; the S8-Requests board): one white card that is one button and
// opens the request (M29), with no inline Accept or Decline. The initials, the full name with the check
// when earned, what is asked and the day, then what the stop adds (a request on my trip) or the pickup (an
// invite to me), and, when the stop breaks the promise, the red line with the clock (no strip, no pill).
// The button's name holds every visible text, the range read as "between" (05 §4.3).
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { AppIcon, AppText, Avatar, Card } from '../../../ui';
import { beirutDay, beirutTime } from '../beirut';
import type { ToAnswerItem } from '../types';
import { MemberName } from './parts';

export function ToAnswerCard({ item, onOpen }: { item: ToAnswerItem; onOpen: () => void }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { otherMember, trip } = item;
  const ask = { date: beirutDay(trip.departureAt), campusCode: trip.campusCode };
  const to = trip.direction === 'to_campus';
  let asked: string;
  let effect: string;
  let effectSpoken: string;
  let late: string | undefined;
  if (item.kind === 'request') {
    asked = to ? t('requests.row.asksForSeat.to', ask) : t('requests.row.asksForSeat.from', ask);
    const values = {
      minutes: item.extraMinutes,
      campusCode: trip.campusCode,
      time: beirutTime(item.campusEtaAt),
    };
    // Drawn "at CST about 07:58" only on the card that breaks the promise (the S8-Requests board).
    effect =
      item.lateRisk === undefined
        ? t('requests.row.effect', values)
        : t('requests.row.effectEstimate', values);
    effectSpoken = effect;
    late =
      item.lateRisk === undefined
        ? undefined
        : t('promise.lateBy', {
            minutes: item.lateRisk.minutes,
            time: beirutTime(item.lateRisk.promiseAt),
          });
  } else {
    asked = to ? t('requests.row.invitesYou.to', ask) : t('requests.row.invitesYou.from', ask);
    const values = {
      from: beirutTime(item.pickupFrom),
      to: beirutTime(item.pickupTo),
      time: beirutTime(item.arrivesBy),
    };
    effect = t('invite.pickupLine', values);
    effectSpoken = t('invite.pickupLine.a11y', values);
  }
  const name = [
    otherMember.name,
    otherMember.verified ? t('common.verified') : undefined,
    asked,
    effectSpoken,
    late,
  ]
    .filter((part) => part !== undefined)
    .join(', ');

  return (
    <Card accessibilityLabel={name} onPress={onOpen} testID={`to-answer-${item.id}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['3'] }}>
        <Avatar name={otherMember.name} />
        <View style={{ flex: 1, gap: theme.space['1'] }}>
          <MemberName member={otherMember} />
          <AppText role="secondary" style={{ color: theme.colors.onSurfaceVariant }}>
            {asked}
          </AppText>
          {/* Times use tabular figures (07 §3.3). */}
          <AppText
            role="secondary"
            style={{ color: theme.colors.onSurface, fontVariant: ['tabular-nums'] }}
          >
            {effect}
          </AppText>
          {late === undefined ? null : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['1'] }}>
              <AppIcon
                name="promise.risk"
                size="sm"
                color="error"
                testID={`to-answer-${item.id}-late-icon`}
              />
              <AppText role="secondary" style={{ color: theme.colors.error, flexShrink: 1 }}>
                {late}
              </AppText>
            </View>
          )}
        </View>
        <AppIcon name="chevron.next" testID={`to-answer-${item.id}-chevron`} />
      </View>
    </Card>
  );
}
