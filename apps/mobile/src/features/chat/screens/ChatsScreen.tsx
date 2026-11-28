// M14 Chats, the shell (05 §3.3, B25): the large title and the empty line of S0-119.
import { useTranslation } from 'react-i18next';
import { TabShell } from '../../shell';

export function ChatsScreen() {
  const { t } = useTranslation();
  return (
    <TabShell
      title={t('chats.title')}
      screen="chats"
      page="surface"
      empty={{ icon: 'tab.chats', text: t('chats.empty') }}
    />
  );
}
