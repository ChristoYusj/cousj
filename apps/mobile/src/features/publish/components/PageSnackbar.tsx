// A publish page's snackbar (07 §5): drawn over the page, above the bottom inset, as M08's route draws its own.
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../../theme/theme';
import { AppSnackbar, type AppSnackbarProps } from '../../../ui';

export function PageSnackbar(props: AppSnackbarProps) {
  const theme = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: theme.space['0'],
        start: theme.space['0'],
        end: theme.space['0'],
        bottom,
      }}
    >
      <AppSnackbar {...props} />
    </View>
  );
}
