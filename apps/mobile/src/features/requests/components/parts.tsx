// The pieces the Requests cards share (05 M13, the S8-Requests boards): the other member's full name with
// the Verified check kept with its last word (as TripRow, 07 §5.5), the Sent state pill (S0-97's
// `primaryContainer` pill with the clock, as the board draws "Waiting for invites" and "Pending"), and a
// Sent card's foot: a 1 dp line, then the action in red text, centred (S0-99, S0-107).
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { AppButton, AppIcon, AppText, breakAfterHyphens, VerifiedBadge } from '../../../ui';
import type { OtherMember } from '../types';

const NBSP = String.fromCharCode(0xa0);

/**
 * The name, read with "Verified" after it when earned, as the cards' names are joined. On a phone a Text
 * nested in another is a span of it, so the check inside the name cannot be read on its own: the name's
 * label says the word, and the check is always decorative. The drawn name may end a line after a hyphen
 * (TripCard's breakAfterHyphens; device, 320 dp at 2.0); the label keeps the name as typed.
 */
export function MemberName({ member }: { member: OtherMember }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const label = member.verified ? `${member.name}, ${t('common.verified')}` : member.name;
  return (
    <AppText role="cardTitle" accessibilityLabel={label} style={{ color: theme.colors.onSurface }}>
      {breakAfterHyphens(member.name)}
      {member.verified ? (
        <>
          {NBSP}
          <VerifiedBadge verified variant="inline" decorative />
        </>
      ) : null}
    </AppText>
  );
}

export function StatePill({ label }: { label: string }) {
  const theme = useAppTheme();
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space['1'],
        backgroundColor: theme.colors.primaryContainer,
        borderRadius: theme.radius.full,
        paddingHorizontal: theme.space['2'],
        paddingVertical: theme.space['1'],
      }}
    >
      <AppIcon name="time" size="sm" color="onPrimaryContainer" />
      <AppText role="chip" style={{ color: theme.colors.onPrimaryContainer }}>
        {label}
      </AppText>
    </View>
  );
}

export function CardFoot(props: { label: string; onPress: () => void; busy: boolean }) {
  const theme = useAppTheme();
  return (
    <View
      style={{
        marginTop: theme.space['3'],
        borderTopWidth: 1,
        borderTopColor: theme.colors.outlineVariant,
        alignItems: 'center',
      }}
    >
      <AppButton
        variant="destructiveText"
        label={props.label}
        onPress={props.onPress}
        loading={props.busy}
      />
    </View>
  );
}
