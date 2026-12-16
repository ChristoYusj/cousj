// M29, a request or an invite to answer (05 M29 as amended by S0-108, S0-109; the S8-Accept board; 03 §4.5):
// the initials, the full name with the check when earned and what is asked ("asks for a seat" / "invites
// you"; the header reads one sentence), the day and the campus; then, for a request on my trip, the
// requester's stop and what it changes, and when it breaks the promise a red line with the clock (no strip); for an invite
// to me, the pickup range; the note as a quote. The bar holds Decline (outlined) beside Accept (filled, a
// little wider); declining asks no reason; a late risk asks "Accept anyway?" in a ConfirmSheet first, and
// only that sends the late risk acknowledged. While the sheet is open the screen behind is hidden from the
// reader (a11y-annotations P9). A pure screen fed by typed props; the map, the back button, the X3 price and
// the stale and closed states come later (decisions log, B33).
import type { AppIconName } from '@cousj/design-tokens/icons';
import { tokens } from '@cousj/design-tokens';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useAppTheme } from '../../../theme/theme';
import { ActionBar, AppIcon, AppText, Avatar, ConfirmSheet } from '../../../ui';
import { formatDate, formatTime } from '../../../lib/time';
import { MemberName } from '../components/parts';
import type { RequestDetail } from '../types';

export interface RequestDetailScreenProps {
  detail: RequestDetail;
  /** The answer being sent: its button is busy and the other disabled. */
  busy?: 'accept' | 'decline';
  /** `ackLateRisk` is true only after "Accept anyway" (03 §4.5 `p_ack_late_risk`). */
  onAccept: (ackLateRisk: boolean) => void;
  onDecline: () => void;
}

const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

function Line(props: {
  icon: AppIconName;
  text: string;
  label?: string;
  late?: boolean;
  testID?: string;
}) {
  const theme = useAppTheme();
  const ink = props.late === true ? theme.colors.error : theme.colors.onSurface;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['3'] }}>
      <AppIcon
        name={props.icon}
        size="sm"
        color={props.late === true ? 'error' : 'onSurfaceVariant'}
        testID={props.testID}
      />
      {/* Times use tabular figures (07 §3.3). */}
      <AppText
        role="secondary"
        accessibilityLabel={props.label}
        style={{ color: ink, flexShrink: 1, fontVariant: ['tabular-nums'] }}
      >
        {props.text}
      </AppText>
    </View>
  );
}

export function RequestDetailScreen({
  detail,
  busy,
  onAccept,
  onDecline,
}: RequestDetailScreenProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  // The sheet closes when the accept it sent has its answer (busy goes from 'accept' to nothing).
  const [sent, setSent] = useState(busy);
  if (sent !== busy) {
    setSent(busy);
    if (sent === 'accept' && busy === undefined) setConfirming(false);
  }

  const { otherMember, trip } = detail;
  const toCampus = trip.direction === 'to_campus';
  const day = { date: formatDate(new Date(trip.departureAt)), campusCode: trip.campusCode };
  // One t() per key, so the i18n check sees each key used.
  const asked =
    detail.kind === 'request' ? t('request.detail.asksForSeat') : t('request.detail.invitesYou');
  // The header is one whole sentence per variant, the name interpolated (05 §13.2; a11y-annotations §0):
  // "Verified" is read right after the name when earned (07 §9.2). The `_verified` keys are i18next's
  // context form, each called by its full name so the i18n check sees it used.
  const name = { name: otherMember.name };
  const heading =
    detail.kind === 'request'
      ? otherMember.verified
        ? t('request.detail.title_verified', name)
        : t('request.detail.title', name)
      : otherMember.verified
        ? t('request.detail.title.invite.a11y_verified', name)
        : t('request.detail.title.invite.a11y', name);
  const lateMinutes = detail.kind === 'request' && toCampus ? detail.lateMinutes : undefined;

  const lines: { icon: AppIconName; text: string; label?: string; late?: boolean }[] = [];
  if (detail.kind === 'request') {
    lines.push({ icon: 'pickup', text: detail.stopLabel });
    if (toCampus) {
      const values = {
        minutes: detail.extraMinutes,
        campusCode: trip.campusCode,
        time: formatTime(new Date(detail.campusEtaAt)),
        promise: formatTime(new Date(detail.promiseAt)),
      };
      // As drawn: the late frame writes the arrival as an estimate and no promise on this line.
      lines.push({
        icon: 'detour',
        text:
          lateMinutes === undefined
            ? t('request.detail.effect', values)
            : t('requests.row.effectEstimate', values),
      });
      if (lateMinutes !== undefined)
        lines.push({
          icon: 'promise.risk',
          late: true,
          text: t('request.detail.lateRisk', { minutes: lateMinutes, time: values.promise }),
        });
    }
  } else if (toCampus) {
    const values = {
      from: formatTime(new Date(detail.pickupFrom)),
      to: formatTime(new Date(detail.pickupTo)),
      time: formatTime(new Date(detail.arrivesBy)),
    };
    lines.push({
      icon: 'time',
      text: t('invite.pickupLine', values),
      label: t('invite.pickupLine.a11y', values),
    });
  } else {
    const time = formatTime(new Date(trip.departureAt));
    lines.push({
      icon: 'time',
      text: t('trip.leavesCampus', { campusCode: trip.campusCode, time }),
      label: t('trip.leavesCampus.a11y', { campus: trip.campus, time }),
    });
  }

  const accept = () => {
    if (lateMinutes === undefined) onAccept(false);
    else setConfirming(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface }}>
      <View style={{ flex: 1 }} {...(confirming ? HIDDEN : {})}>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: tokens.layout.gutter,
            paddingVertical: theme.space['4'],
            gap: theme.space['3'],
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['3'] }}>
            <Avatar name={otherMember.name} />
            <View style={{ flex: 1, gap: theme.space['1'] }}>
              <View
                accessible
                accessibilityRole="header"
                accessibilityLabel={heading}
                style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.space['1'] }}
              >
                <MemberName member={otherMember} />
                <AppText role="body" style={{ color: theme.colors.onSurface }}>
                  {asked}
                </AppText>
              </View>
              <AppText role="secondary" style={{ color: theme.colors.onSurfaceVariant }}>
                {toCampus ? t('trip.line.short.to', day) : t('trip.line.short.from', day)}
              </AppText>
            </View>
          </View>
          {lines.map((line) => (
            <Line
              key={line.icon}
              {...line}
              testID={line.late === true ? 'request-detail-late-icon' : undefined}
            />
          ))}
          {detail.note === undefined ? null : (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.space['3'],
                padding: theme.space['3'],
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.elevation.level2,
              }}
            >
              <AppIcon name="note" size="sm" color="onSurfaceVariant" />
              <AppText role="secondary" style={{ color: theme.colors.onSurface, flexShrink: 1 }}>
                {t('request.detail.note', { note: detail.note })}
              </AppText>
            </View>
          )}
        </ScrollView>
        <ActionBar
          start={{
            label: t('request.actions.decline'),
            onPress: onDecline,
            loading: busy === 'decline',
            disabled: busy === 'accept',
          }}
          primary={{
            label: t('request.actions.accept'),
            icon: 'accept',
            onPress: accept,
            loading: busy === 'accept',
            disabled: busy === 'decline',
          }}
        />
      </View>
      <ConfirmSheet
        visible={confirming}
        title={t('request.acceptLate.title')}
        body={
          detail.kind === 'request' && lateMinutes !== undefined
            ? t('request.acceptLate.body', {
                name: otherMember.name,
                campus: trip.campus,
                time: formatTime(new Date(detail.campusEtaAt)),
                minutes: lateMinutes,
                promise: formatTime(new Date(detail.promiseAt)),
              })
            : undefined
        }
        confirm={{
          label: t('request.acceptLate.confirm'),
          icon: 'accept',
          busy: busy === 'accept',
          onPress: () => onAccept(true),
        }}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirming(false)}
        testID="accept-anyway"
      />
    </View>
  );
}
