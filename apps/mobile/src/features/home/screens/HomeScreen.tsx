// M11 Home, the shell (05 §3.3, B25): no top bar and no title. The map, the "Where to?" card and the bell
// with its header row come in B30 (layout A, S0-31) and with the inbox.
import { View } from 'react-native';
import { useAppTheme } from '../../../theme/theme';

export function HomeScreen() {
  const theme = useAppTheme();
  return (
    <View testID="home-screen" style={{ flex: 1, backgroundColor: theme.colors.background }} />
  );
}
