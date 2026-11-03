// M66b, the About stub (05 §3.2, `(app)/settings/about`): version, build, commit and environment. The
// licences and map credits of M66b, and the styles of 07, come with their steps (B05 brings the tokens).
import { ScrollView, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getBuildInfo } from '../../../lib/buildInfo';

export function AboutScreen() {
  const { t } = useTranslation();
  const info = getBuildInfo();
  // Below the status bar, so the title is not drawn under it (B04d; the screen layout comes with B05).
  const { top } = useSafeAreaInsets();
  const rows: [string, string | null][] = [
    [t('settings.about.version'), info.version],
    [t('settings.about.build'), info.build],
    [t('settings.about.commit'), info.commit],
    [t('settings.about.environment'), info.environment],
  ];
  return (
    <ScrollView>
      <View style={{ paddingTop: top }}>
        <Text accessibilityRole="header">{t('settings.about.title')}</Text>
        {rows.map(([label, value]) => (
          <View key={label}>
            <Text>{label}</Text>
            <Text>{value ?? t('settings.about.unknown')}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
