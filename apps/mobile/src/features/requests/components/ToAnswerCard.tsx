// A To answer card (05 M13, S0-107, S0-109; the S8-Requests board): one white card that is one button and
// opens the request (M29), with no inline Accept or Decline. The initials, the full name with the check
// when earned, what is asked and the day, then what the stop adds (a request on my trip) or the pickup (an
// invite to me), and, when the stop breaks the promise, the red line with the clock (no strip, no pill).
// The effect, the pickup range and the promise are to-campus lines (copy notes; 03: breaks_promise is
// to_campus only): from a campus an invite says when the trip leaves the campus (`trip.leavesCampus`), and a
// request shows no effect line, whose from-campus sentence waits for the student (decisions log, B33). The
// button's name holds every visible text, an estimate read "about" and the range "between" (05 §4.3).
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { AppIcon, AppText, Avatar, Card } from '../../../ui';
import { beirutDay, beirutTime } from '../beirut';
import type { ToAnswerItem } from '../types';
import { MemberName } from './parts';

interface Lines {
  asked: string;
  effect?: string;
  effectSpoken?: string;
  late?: string;
}

function useLines(item: ToAnswerItem): Lines {
  const { t } = useTranslation();
  const { trip } = item;
  const ask = { date: beirutDay(trip.departureAt), campusCode: trip.campusCode };
  if (trip.direction === 'from_campus') {
    if (item.kind === 'request') return { asked: t('requests.row.asksForSeat.from', ask) };
    const time = beirutTime(trip.departureAt);
    return {
      asked: t('requests.row.invitesYou.from', ask),
      effect: t('trip.leavesCampus', { campusCode: trip.campusCode, time }),
      effectSpoken: t('trip.leavesCampus.a11y', { campus: trip.campus, time }),
    };
  }
  if (item.kind === 'invite') {
    const values = {
      from: beirutTime(item.pickupFrom),
      to: beirutTime(item.pickupTo),
      time: beirutTime(item.arrivesBy),
    };
    return {
      asked: t('requests.row.invitesYou.to', ask),
      effect: t('invite.pickupLine', values),
      effectSpoken: t('invite.pickupLine.a11y', values),
    };
  }
  const values = {
    minutes: item.extraMinutes,
    campusCode: trip.campusCode,
    time: beirutTime(item.campusEtaAt),
  };
  // Drawn "at CST about 07:58" only on the card that breaks the promise (the S8-Requests board); read
  // "about" on every card, since the arrival is one estimate (05 §4.3 Estimates).
  const estimate = t('requests.row.effectEstimate', values);
  const { lateRisk } = item;
  return {
    asked: t('requests.row.asksForSeat.to', ask),
    effect: lateRisk === undefined ? t('requests.row.effect', values) : estimate,
    effectSpoken: estimate,
    late:
      lateRisk === undefined
        ? undefined
        : t('promise.lateBy', { minutes: lateRisk.minutes, time: beirutTime(lateRisk.promiseAt) }),
  };
}

export function ToAnswerCard({ item, onOpen }: { item: ToAnswerItem; onOpen: () => void }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { otherMember } = item;
  const { asked, effect, effectSpoken, late } = useLines(item);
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
          {/* The card's name says "Verified", so the check is not read again. */}
          <MemberName member={otherMember} decorative />
          <AppText role="secondary" style={{ color: theme.colors.onSurfaceVariant }}>
            {asked}
          </AppText>
          {effect === undefined ? null : (
            // Times use tabular figures (07 §3.3).
            <AppText
              role="secondary"
              style={{ color: theme.colors.onSurface, fontVariant: ['tabular-nums'] }}
            >
              {effect}
            </AppText>
          )}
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
