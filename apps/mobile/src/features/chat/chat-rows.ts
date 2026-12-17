// The Chats tab's rows from list_conversations' threads (B35 part 3b; 05 M14, S0-119). Pure: the screen gives
// its `t`, nothing here reads a clock or the server. A thread is Active while its state is `open` and Past
// once it is `read_only`; each section keeps the server's order (newest first) and a section with no row is
// not drawn. The row shows the other member's full name (05 §4.3 Names), the last message in the sender's
// words (a quick reply is written for the side that sent it: mine is my side of the ride, theirs the other),
// a removed message as the app's own line (never its text), and a thread nobody has written in as its own
// line, timed at its opening. A thread whose other member is hidden by a block, a sanction or a deletion
// (`other_member` null, 02 §7.1) has no name to show and is left out.
import type { Conversation } from '@cousj/schemas';
import { quickReplyKey, type RideSide } from './quick-replies';

export interface ChatRow {
  id: string;
  name: string;
  verified: boolean;
  /** The time of the last message; of the opening when there is none. */
  at: Date;
  message: string;
  mine: boolean;
  unreadCount: number;
  readOnly: boolean;
}

export interface ChatSection {
  kind: 'active' | 'past';
  rows: readonly ChatRow[];
}

type Translate = (key: string, params?: Record<string, unknown>) => string;

const OTHER_SIDE: Record<RideSide, RideSide> = { driver: 'passenger', passenger: 'driver' };

function messageText(thread: Conversation, t: Translate): string {
  const last = thread.lastMessage;
  if (last === null) return t('chats.row.noMessages');
  if (last.removed) return t('chats.row.removed');
  if (last.quickReplyCode !== null) {
    return t(quickReplyKey(last.quickReplyCode, last.mine ? thread.role : OTHER_SIDE[thread.role]));
  }
  return last.excerpt ?? '';
}

function toRow(thread: Conversation, t: Translate): ChatRow | null {
  const other = thread.otherMember;
  if (other === null) return null;
  return {
    id: thread.id,
    name: `${other.firstName} ${other.lastName}`,
    verified: other.verified,
    at: new Date(thread.lastMessage?.at ?? thread.openedAt),
    message: messageText(thread, t),
    // A removed message is the app's own line, not mine to own: no "You: ".
    mine: !(thread.lastMessage?.removed ?? true) && thread.lastMessage?.mine === true,
    unreadCount: thread.unreadCount,
    readOnly: thread.state === 'read_only',
  };
}

/** Active then Past, each in the order given; a section with no row is left out. */
export function chatSections(threads: readonly Conversation[], t: Translate): ChatSection[] {
  const rows = threads.flatMap((thread) => toRow(thread, t) ?? []);
  const active = rows.filter((row) => !row.readOnly);
  const past = rows.filter((row) => row.readOnly);
  return [
    ...(active.length > 0 ? [{ kind: 'active' as const, rows: active }] : []),
    ...(past.length > 0 ? [{ kind: 'past' as const, rows: past }] : []),
  ];
}

/** The Chats tab's badge (05 §3.3): the threads with something unread, as many as the list has rows for. */
export function unreadChatCount(conversations: readonly Conversation[]): number {
  return conversations.filter((c) => c.otherMember !== null && c.unreadCount > 0).length;
}
