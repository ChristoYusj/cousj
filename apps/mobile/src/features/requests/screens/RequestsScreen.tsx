// M13 Requests & invites, the shell (05 §3.3, B25): the large title and 07 §5.11's empty line.
import { useTranslation } from 'react-i18next';
import { TabShell } from '../../shell';

export function RequestsScreen() {
  const { t } = useTranslation();
  return (
    <TabShell
      title={t('requests.title')}
      screen="requests"
      page="background"
      empty={{ icon: 'tab.requests', text: t('requests.empty') }}
    />
  );
}
