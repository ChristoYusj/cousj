// M14 Chats (05 §3.3, B25 the shell; B35 part 3b the list): the large title, then what the chat database
// holds: useChats() reads list_conversations and ChatsList draws Active then Past, or the empty line of
// S0-119, or the placeholder and the error. The page is the shell's (TabShell: the scroll view that lets
// iOS's large title collapse, the white `surface`), with the list inside it; TabShell itself takes no
// children, so its few lines are kept here. A tap opens the thread at M42's route (05 §3.2,
// `(app)/chat/[conversationId]`, which part 3c adds).
import { Stack, useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorText } from '../../../lib/errors';
import { useAppTheme } from '../../../theme/theme';
import { chatSections } from '../chat-rows';
import { ChatsList, type ChatsListState } from '../components/ChatsList';
import { useChats } from '../queries';

/** The code errors.unknown shows: the page's ID, the one reference this page has to give help. */
const REF = 'M14';

export function ChatsScreen() {
  const theme = useAppTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { query, retry } = useChats();

  const state = useMemo<ChatsListState>(() => {
    if (query.status === 'loading') return { kind: 'loading' };
    if (query.status === 'error') {
      const { key, params } = errorText(query.error, REF);
      return { kind: 'error', text: t(key, params), onRetry: retry, retrying: query.retrying };
    }
    return { kind: 'ready', sections: chatSections(query.conversations, t) };
  }, [query, retry, t]);

  return (
    <>
      <Stack.Screen options={{ title: t('chats.title') }} />
      <ScrollView
        testID="chats"
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.colors.surface }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: theme.space['9'] + theme.space['3'],
          paddingHorizontal: theme.space['4'],
          paddingBottom: theme.space['4'],
        }}
      >
        <ChatsList
          state={state}
          now={new Date()}
          onOpen={(id) => router.push(`/chat/${id}` as Href)}
        />
      </ScrollView>
    </>
  );
}
