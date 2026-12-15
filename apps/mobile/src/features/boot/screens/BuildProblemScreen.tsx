// M01 when the build's own values are bad (getEnv at boot, B08b): the splash with M01's "We can't reach
// CoUSJ right now." and no button, since nothing the member does can mend a build. Which variable is wrong
// is never shown (lib/build-env.ts keeps nothing of it): apps/mobile/.env.example lists the names.
import { useTranslation } from 'react-i18next';
import { Splash } from '../components/Splash';

export function BuildProblemScreen() {
  const { t } = useTranslation();
  return <Splash text={t('boot.unreachable.message')} testID="boot.problem" />;
}
