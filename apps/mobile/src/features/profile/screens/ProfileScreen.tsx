// M15 Profile, the shell (05 §3.3, B25): the large title only; the header and the rows come with B26.
import { useTranslation } from 'react-i18next';
import { TabShell } from '../../shell';

export function ProfileScreen() {
  const { t } = useTranslation();
  return <TabShell title={t('profile.title')} screen="profile" page="surface" />;
}
