// M66b, the About stub (05 §3.2, `(app)/settings/about`): version, build, commit and environment. The
// licences and map credits of M66b, and the styles of 07, come with their steps (B05 brings the tokens).
import { ScrollView, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getBuildInfo } from '../../../lib/buildInfo';

export function AboutScreen() {
  const { t } = useTranslation();
  const info = getBuildInfo();
  const rows: [string, string | null][] = [
    [t('settings.about.version'), info.version],
    [t('settings.about.build'), info.build],
    [t('settings.about.commit'), info.commit],
    [t('settings.about.environment'), info.environment],
  ];
  return (
    <ScrollView>
      <Text accessibilityRole="header">{t('settings.about.title')}</Text>
      {rows.map(([label, value]) => (
        <View key={label}>
          <Text>{label}</Text>
          <Text>{value ?? t('settings.about.unknown')}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
