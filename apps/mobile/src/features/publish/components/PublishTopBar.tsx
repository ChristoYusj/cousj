// The publish steps' small top bar (05 M16, S0-100: "the top bar shows 1 of 3"; the S7-Route and S7-Seats
// boards): Back, the title "Offer a ride" (a header) and the step count at the end edge, below the status
// bar. 07's `AppTopBar` is not built yet; this holds only what the publish boards draw.
import { tokens } from '@cousj/design-tokens';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../../theme/theme';
import { AppIconButton, AppText } from '../../../ui';

/** Publishing takes 3 steps: M16, M19, M20 (S0-100). */
export const PUBLISH_STEPS = 3;

export interface PublishTopBarProps {
  step: number;
  onBack: () => void;
}

export function PublishTopBar({ step, onBack }: PublishTopBarProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { top } = useSafeAreaInsets();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space['2'],
        paddingTop: top,
        paddingStart: theme.space['1'],
        paddingEnd: tokens.layout.gutter,
        minHeight: top + theme.size.touchMin,
      }}
    >
      <AppIconButton
        icon="back"
        color="primary"
        accessibilityLabel={t('common.back.a11y')}
        onPress={onBack}
        testID="publish-back"
      />
      <AppText role="screenTitle" style={{ flex: 1, color: theme.colors.primary }}>
        {t('publish.title')}
      </AppText>
      <AppText role="secondary" style={{ color: theme.colors.onSurfaceVariant }}>
        {t('publish.step', { step, total: PUBLISH_STEPS })}
      </AppText>
    </View>
  );
}
