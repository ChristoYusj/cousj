// M22's small top bar (05 M22, S0-90: "the small top bar 'Where to?' with back"): Back and the title, below the
// status bar. On Android, Material's small bar: the back arrow at the start, the navy title after it; on the
// iPhone, a round back button and the title centred in the label colour (07 §5.12, S0-62), as PublishTopBar
// draws them. 07's `AppTopBar` is not built yet.
import { tokens } from '@cousj/design-tokens';
import { Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../../theme/theme';
import { AppIconButton, AppText } from '../../../ui';

export function FindTopBar({ onBack }: { onBack: () => void }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { top } = useSafeAreaInsets();
  const ios = Platform.OS === 'ios';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space['2'],
        paddingTop: top,
        paddingStart: ios ? tokens.layout.gutter : theme.space['1'],
        paddingEnd: tokens.layout.gutter,
        minHeight: top + theme.size.touchMin,
        backgroundColor: theme.colors.surface,
      }}
    >
      <AppIconButton
        icon="back"
        color={ios ? 'onSurface' : 'primary'}
        outlined={ios}
        accessibilityLabel={t('common.back.a11y')}
        onPress={onBack}
        testID="find-back"
      />
      <AppText
        role="screenTitle"
        accessibilityRole="header"
        style={{
          flex: 1,
          color: ios ? theme.colors.onSurface : theme.colors.primary,
          textAlign: ios ? 'center' : 'auto',
        }}
      >
        {t('find.title')}
      </AppText>
      {/* Keeps the iPhone's title centred: as wide as the back button. */}
      {ios ? <View style={{ width: theme.size.touchMin }} /> : null}
    </View>
  );
}
