// M44, Edit profile (05 M44 as amended by S0-124 and S0-124b; the S11-Profile board; a11y annotations M44):
// the avatar; "From your USJ account", the full name and the USJ e-mail, read-only, each with a lock the
// screen reader skips and read as one text ("Full name, Maya Khoury"); "Your rides · only you see these",
// the Home row, its label over the place (→ M17). No role field (S0-19) and no Verified line (S0-35: earned, never edited). The title
// and back arrow are the route's top bar; the route reads `get_my_profile` and passes the data in. Faculty
// and Campus, the Car row, Save and Change photo (X1) wait (decisions log, B26).
import { tokens } from '@cousj/design-tokens';
import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { AppIcon, AppText, Avatar, ListRow } from '../../../ui';

export interface EditProfileScreenProps {
  /** From the IdP, read-only (05 M44). */
  fullName: string;
  /** The member's own USJ e-mail, which `get_my_profile` returns to them alone. */
  email: string;
  /** The label of the member's home pin; null when none is set. */
  homeLabel: string | null;
  onEditHome: () => void;
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  const theme = useAppTheme();
  // One name of the visible label and value, joined as ListRow joins its title and line (WCAG 2.5.3).
  const name = `${label}, ${value}`;
  return (
    <View
      accessible
      accessibilityLabel={name}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space['4'],
        minHeight: tokens.layout.listRowTwoLine,
        paddingHorizontal: tokens.layout.gutter,
        paddingVertical: theme.space['2'],
      }}
    >
      <View style={{ flex: 1 }}>
        <AppText role="caption" style={{ color: theme.colors.onSurfaceVariant }}>
          {label}
        </AppText>
        <AppText role="body" style={{ color: theme.colors.onSurface }}>
          {value}
        </AppText>
      </View>
      <AppIcon name="held" />
    </View>
  );
}

function SectionTitle({ title }: { title: string }) {
  const theme = useAppTheme();
  return (
    <AppText
      role="sectionTitle"
      style={{
        color: theme.colors.onSurfaceVariant,
        paddingHorizontal: tokens.layout.gutter,
        paddingTop: theme.space['4'],
        paddingBottom: theme.space['2'],
      }}
    >
      {title}
    </AppText>
  );
}

export function EditProfileScreen({
  fullName,
  email,
  homeLabel,
  onEditHome,
}: EditProfileScreenProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: theme.space['6'] }}>
      <View style={{ alignItems: 'center', paddingTop: theme.space['4'] }}>
        <Avatar name={fullName} size="lg" />
      </View>
      <SectionTitle title={t('profile.edit.fromUsj')} />
      <ReadOnlyField label={t('profile.edit.field.fullName')} value={fullName} />
      <ReadOnlyField label={t('profile.edit.field.email')} value={email} />
      <SectionTitle title={t('profile.edit.ridesSection')} />
      {/* The label small over the place, as the fields above (the board); "Home" alone when none is set. */}
      <ListRow
        overline={homeLabel === null ? undefined : t('profile.edit.field.home')}
        title={homeLabel ?? t('profile.edit.field.home')}
        leading={<AppIcon name="tab.home" />}
        onPress={onEditHome}
        testID="profile-edit-home"
      />
    </ScrollView>
  );
}
