// M42, a conversation (05 M42, S0-120, S0-126; the M42 a11y annotations; B35), with typed props: it calls no
// server, reads no clock and holds no draft (the route part, with list_messages, send_message and the
// conversation: topic, comes with the chat database). Top to bottom: the top bar (ChatHeader); when the chat
// is read-only, the banner first after it ("This chat is read-only. It will be deleted on Wed 4 Nov.", or
// "Kept for a report." under a report, 05 M42) and nothing to write with; the thread, oldest first, scrolled
// to the newest; on trip day the quick replies of the member's side (the caller decides with
// quickRepliesOpen, T−60 until arrival); the composer. A new message from the other member is announced,
// politely and queued, while the screen is focused (05 M42 A11y): the messages already there when it opens
// and my own sends are not. The list is a plain ScrollView, not inverted, so a screen reader reads it in
// order (05 M42 A11y; paging older messages comes with list_messages). Above the composer: a refusal of
// the server, worded by the route, and the "Reconnecting…" line (B35 part 3c).
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { formatDate, formatTime } from '../../../lib/time';
import { useAppTheme } from '../../../theme/theme';
import { AppText, ChatComposer, QuickReplies, StatusStrip } from '../../../ui';
import { ChatHeader, type ChatTrip } from '../components/ChatHeader';
import { MessageThread, type ChatMessage } from '../components/MessageThread';
import { quickReplyKey, quickReplySet, type QuickReplyCode, type RideSide } from '../quick-replies';

/** Why the chat is read-only (03 §3.15): the deletion date, or a hold for an open report. */
export type ChatReadOnly = { kept: false; deletesOn: Date } | { kept: true };

export interface ConversationScreenProps {
  other: { name: string; verified: boolean };
  trip: ChatTrip;
  /** The viewer's side of the ride: it picks the quick replies (05 §13.4). */
  side: RideSide;
  /** Oldest first. */
  messages: readonly ChatMessage[];
  now: Date;
  /** Show the quick replies: trip day, from T−60 until arrival (quickRepliesOpen). */
  quickReplies: boolean;
  readOnly: ChatReadOnly | null;
  draft: string;
  onChangeDraft: (text: string) => void;
  onSend: () => void;
  /** True while a send runs. */
  sending?: boolean;
  onQuickReply: (code: QuickReplyCode) => void;
  onRetry: (id: string) => void;
  onBack: () => void;
  onOpenPerson: () => void;
  onOpenTrip: () => void;
  onMore: () => void;
  /** False while another screen covers this one: nothing is announced then. */
  focused?: boolean;
  /** Why the server refused the last send, already worded (B35 part 3c): an error strip above the composer. */
  refusal?: string;
  /** The topic has been away 5 s: the subtle "Reconnecting…" line (05 M42 S-OFF). */
  reconnecting?: boolean;
}

export function ConversationScreen({
  other,
  trip,
  side,
  messages,
  now,
  quickReplies,
  readOnly,
  draft,
  onChangeDraft,
  onSend,
  sending = false,
  onQuickReply,
  onRetry,
  onBack,
  onOpenPerson,
  onOpenTrip,
  onMore,
  focused = true,
  refusal,
  reconnecting = false,
}: ConversationScreenProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  useAnnounceIncoming(messages, other.name, focused);

  const codes = quickReplySet(side);
  const replies = codes.map((code) => ({ code, label: t(quickReplyKey(code, side)) }));
  const banner =
    readOnly === null
      ? undefined
      : readOnly.kept
        ? t('chat.readOnly.kept')
        : t('chat.readOnly.deletesOn', { date: formatDate(readOnly.deletesOn) });

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: theme.colors.surface }}
      testID="conversation-screen"
    >
      <ChatHeader
        name={other.name}
        verified={other.verified}
        trip={trip}
        now={now}
        onBack={onBack}
        onOpenPerson={onOpenPerson}
        onOpenTrip={onOpenTrip}
        onMore={onMore}
      />
      {banner === undefined ? null : (
        <View style={{ paddingHorizontal: theme.space['4'], paddingTop: theme.space['3'] }}>
          <StatusStrip
            kind="neutral"
            icon="status.info"
            text={banner}
            announce={false}
            testID="chat-read-only"
          />
        </View>
      )}
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        testID="conversation-thread"
      >
        <MessageThread
          messages={messages}
          otherName={other.name}
          now={now}
          onRetry={readOnly === null ? onRetry : undefined}
        />
      </ScrollView>
      {reconnecting ? (
        <AppText
          role="caption"
          accessibilityLiveRegion="polite"
          style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}
          testID="chat-reconnecting"
        >
          {t('chat.reconnecting')}
        </AppText>
      ) : null}
      {readOnly === null ? (
        <View style={{ paddingBottom: bottom }}>
          {refusal === undefined ? null : (
            <View style={{ paddingHorizontal: theme.space['4'], paddingTop: theme.space['2'] }}>
              <StatusStrip kind="error" text={refusal} testID="chat-refusal" />
            </View>
          )}
          {quickReplies ? (
            <QuickReplies
              replies={replies}
              onSend={(code) => {
                const known = codes.find((item) => item === code);
                if (known !== undefined) onQuickReply(known);
              }}
              disabled={sending}
            />
          ) : null}
          <ChatComposer
            value={draft}
            onChangeText={onChangeDraft}
            onSend={onSend}
            sending={sending}
          />
        </View>
      ) : (
        <View style={{ height: bottom }} />
      )}
    </KeyboardAvoidingView>
  );
}

/**
 * Says each new message from the other member, as its bubble reads ("Karim Haddad, 07:10: Leaving now."),
 * queued, while `focused`. Every id ever shown is remembered (review of B35: a send's temporary id that
 * becomes the server's, or a message that leaves the list, must neither hide their next message nor say an
 * older one again), so the messages of the first render, my own, and those that came while unfocused are
 * never said.
 */
function useAnnounceIncoming(messages: readonly ChatMessage[], name: string, focused: boolean) {
  const { t } = useTranslation();
  // Every id seen so far; undefined until the first render is seen.
  const seen = useRef<Set<string> | undefined>(undefined);
  useEffect(() => {
    const known = seen.current;
    seen.current = new Set([...(known ?? []), ...messages.map((message) => message.id)]);
    if (known === undefined || !focused) return;
    for (const message of messages) {
      if (message.mine || known.has(message.id)) continue;
      const text =
        message.quickReplyCode === null
          ? (message.body ?? '')
          : t(quickReplyKey(message.quickReplyCode, message.side));
      AccessibilityInfo.announceForAccessibilityWithOptions(
        t('chat.message.a11y', { name, time: formatTime(new Date(message.at)), message: text }),
        { queue: true },
      );
    }
  }, [messages, name, focused, t]);
}
