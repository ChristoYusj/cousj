// M68 "Not found / unavailable" (05 §5 M68, §12.2): for a bad deep link, `not_found` and a blocked
// context, which it never names. The EmptyState form: the icon tile, the one sentence, "Go to Home".
// NotFoundScreen is pure; NotFoundRoute is what the `+not-found` route file re-exports: it sends the
// member to the index, where the boot flow picks the first screen.
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { EmptyState } from '../../../ui';

export interface NotFoundScreenProps {
  onGoHome: () => void;
}

export function NotFoundScreen({ onGoHome }: NotFoundScreenProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  return (
    <View
      testID="not-found"
      style={{
        flex: 1,
        backgroundColor: theme.colors.surface,
        padding: theme.space['4'],
        justifyContent: 'center',
      }}
    >
      <EmptyState
        icon="status.info"
        text={t('notFound.text')}
        primary={{ label: t('notFound.goHome'), onPress: onGoHome }}
        testID="not-found-state"
      />
    </View>
  );
}

export function NotFoundRoute() {
  const router = useRouter();
  return <NotFoundScreen onGoHome={() => router.replace('/')} />;
}
