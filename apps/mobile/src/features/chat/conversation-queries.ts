// M42's data hook (B35 part 3c; 05 M42, §8 `conversation:<id>`; 05 §2: a screen calls hooks from here, never
// `supabase`). useConversation(id, focused):
// - reads the newest 30 messages (list_messages) under 05 §4.4's 10 s and holds them oldest first, under the
//   thread's header (the other member, the trip, open or read-only);
// - joins the thread's topic; each message.created, and each rejoin after the topic was lost, reads what is
//   newer than the newest id a read brought (`after`, page after page; my own stored sends never move it), never the event's text, which it has none of
//   (02 §7.2); an event during a read reads once more after it, one during the first read once that is in;
//   every page's header replaces the one held, so a thread that turned read-only shows it;
// - says `reconnecting` (05 M42 S-OFF: the subtle "Reconnecting…" line) once the topic has been away 5 s;
// - sends a body or a quick reply at once as a pending message under a client_msg_id made once for it, so a
//   retry, or a copy the live read brings first, is one message (02 §6.5.2); a send that failed stays, failed,
//   for Retry; the server's refusal (anything but no network or no answer in time) is `refusal`, which the
//   screen words (03 §4.8: "never blocks silently");
// - while focused, moves the read marker up to the newest id each time a message of theirs is newer than the
//   last mark (mark_conversation_read never moves it back).
// Everything still running when the screen goes is aborted and its answer dropped; the topic is left.
// 05 M42's queue of sends while offline (§9) is not built: a send without network fails and keeps Retry.
import {
  listMessages,
  markConversationRead,
  sendMessage,
  subscribeConversation,
  type MessageContent,
  type MessagePageQuery,
  type RpcResult,
} from '@cousj/api-client';
import type { Conversation, Message, MessagePage } from '@cousj/schemas';
import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppError } from '../../lib/errors';
import { getSupabase } from '../../lib/supabase';

export const CONVERSATION_READ_TIMEOUT_MS = 10_000;
export const RECONNECTING_AFTER_MS = 5_000;
const FIRST_PAGE = 30;
const NEWER_PAGE = 100;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A message of mine the server has not stored yet (sending), or did not (failed). */
export interface PendingSend {
  clientMsgId: string;
  content: MessageContent;
  /** When it was written, ISO 8601: the time its bubble shows. */
  at: string;
  failed: boolean;
}

interface Thread {
  conversation: Conversation;
  /** Oldest first, one per id. */
  messages: readonly Message[];
  /** In the order they were written. */
  pending: readonly PendingSend[];
  /** Why the server refused the last send, for the screen to say; null once another send starts. */
  refusal: AppError | null;
}

export type ConversationQuery =
  | { status: 'loading' }
  | { status: 'notFound' }
  | { status: 'error'; error: AppError; retrying: boolean }
  | ({ status: 'ready'; reconnecting: boolean } & Thread);

type Held = Exclude<ConversationQuery, { status: 'ready' }> | ({ status: 'ready' } & Thread);

const FAILED: AppError = { code: 'unknown', params: {} };

/** A call's answer, or the `unknown` error of a client that threw. */
type Settled<T> = { data: T; error: null } | { data: null; error: AppError };

/** What one screen's thread holds outside React's state: the source of every update (see `update`). */
interface Session {
  id: string;
  alive: boolean;
  thread: Thread | null;
  /** A message.created came before the first read was in. */
  missed: boolean;
  lost: boolean;
  fetching: boolean;
  again: boolean;
  /**
   * The newest id a read brought: the next `after`. A send's stored message never moves it, or a message of
   * theirs with a lower id, not read yet, would be skipped (review round 1, F1).
   */
  cursor: number | undefined;
  /** The id the read marker was last moved to. */
  marked: number;
  controllers: Set<AbortController>;
}

/** Runs one call under the time limit, aborted with the session; a call that throws reads as `unknown`. */
async function timed<T>(
  session: Session,
  call: (signal: AbortSignal) => Promise<RpcResult<T>>,
): Promise<Settled<T>> {
  const controller = new AbortController();
  session.controllers.add(controller);
  const timer = setTimeout(() => controller.abort(), CONVERSATION_READ_TIMEOUT_MS);
  try {
    return await call(controller.signal);
  } catch {
    return { data: null, error: FAILED };
  } finally {
    clearTimeout(timer);
    session.controllers.delete(controller);
  }
}

/** The messages held and those read, one per id, oldest first; the pending sends they answer leave. */
function merged(thread: Thread, page: MessagePage): Thread {
  const byId = new Map(thread.messages.map((message) => [message.id, message]));
  for (const message of page.messages) byId.set(message.id, message);
  const stored = new Set(
    page.messages.flatMap((m) => (m.mine && m.clientMsgId ? [m.clientMsgId] : [])),
  );
  return {
    ...thread,
    conversation: page.conversation,
    messages: [...byId.values()].sort((a, b) => a.id - b.id),
    pending: thread.pending.filter((send) => !stored.has(send.clientMsgId)),
  };
}

const newestId = (messages: readonly Message[]) => messages.at(-1)?.id;

/** Not a refusal: no network or no answer in time, which the failed bubble and its Retry already say. */
const NO_ANSWER = new Set<string>(['network', 'timeout']);

export function useConversation(
  conversationId: string,
  focused: boolean,
): {
  query: ConversationQuery;
  retry: () => void;
  send: (content: MessageContent) => void;
  resend: (clientMsgId: string) => void;
} {
  const valid = UUID.test(conversationId);
  const [held, setHeld] = useState<{ id: string; query: Held } | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The thread whose topic is joined, and the one whose topic has been away 5 s.
  const [joinedTo, setJoinedTo] = useState<string | null>(null);
  const [slowFor, setSlowFor] = useState<string | null>(null);
  const sessionRef = useRef<Session | null>(null);

  const update = useCallback((session: Session, change: (thread: Thread) => Thread) => {
    if (!session.alive || session.thread === null) return;
    session.thread = change(session.thread);
    setHeld({ id: session.id, query: { status: 'ready', ...session.thread } });
  }, []);

  const readNewer = useCallback(
    async (session: Session) => {
      if (session.fetching) {
        session.again = true;
        return;
      }
      session.fetching = true;
      try {
        do {
          session.again = false;
          let more = true;
          while (more && session.alive && session.thread !== null) {
            const after = session.cursor;
            const query: MessagePageQuery =
              after === undefined ? { limit: NEWER_PAGE } : { after, limit: NEWER_PAGE };
            const result = await timed(session, (signal) =>
              listMessages(getSupabase(), session.id, query, signal),
            );
            if (result.error !== null) break;
            session.cursor =
              Math.max(session.cursor ?? 0, ...result.data.messages.map((m) => m.id)) || undefined;
            update(session, (thread) => merged(thread, result.data));
            more = after !== undefined && result.data.hasMore;
          }
        } while (session.again && session.alive);
      } finally {
        session.fetching = false;
      }
    },
    [update],
  );

  useEffect(() => {
    if (!valid) return undefined;
    const session: Session = {
      id: conversationId,
      alive: true,
      thread: null,
      missed: false,
      lost: false,
      fetching: false,
      again: false,
      cursor: undefined,
      marked: 0,
      controllers: new Set(),
    };
    sessionRef.current = session;
    const topic = subscribeConversation(getSupabase(), conversationId, {
      onMessageCreated: () => {
        if (session.thread === null) session.missed = true;
        else void readNewer(session);
      },
      onStatus: (status) => {
        if (!session.alive) return;
        if (status === 'lost') {
          session.lost = true;
          setJoinedTo(null);
          return;
        }
        setJoinedTo(conversationId);
        setSlowFor(null);
        if (session.lost && session.thread !== null) void readNewer(session);
      },
    });
    void timed(session, (signal) =>
      listMessages(getSupabase(), conversationId, { limit: FIRST_PAGE }, signal),
    ).then((result) => {
      if (!session.alive) return;
      if (result.error !== null) {
        const query: Held =
          result.error.code === 'not_found'
            ? { status: 'notFound' }
            : { status: 'error', error: result.error, retrying: false };
        setHeld({ id: conversationId, query });
        return;
      }
      session.cursor = result.data.messages[0]?.id;
      session.thread = {
        conversation: result.data.conversation,
        messages: [...result.data.messages].reverse(),
        pending: [],
        refusal: null,
      };
      update(session, (thread) => thread);
      if (session.missed) void readNewer(session);
    });
    return () => {
      session.alive = false;
      topic?.unsubscribe();
      for (const controller of session.controllers) controller.abort();
    };
  }, [conversationId, valid, attempt, readNewer, update]);

  // "Reconnecting…" once the topic has been away 5 s (05 M42 S-OFF).
  const joined = joinedTo === conversationId;
  useEffect(() => {
    if (joined || !valid) return undefined;
    const timer = setTimeout(() => setSlowFor(conversationId), RECONNECTING_AFTER_MS);
    return () => clearTimeout(timer);
  }, [joined, valid, conversationId]);

  // The read marker, while focused, when a message of theirs is newer than the last mark.
  const query = held?.id === conversationId ? held.query : null;
  const messages = query?.status === 'ready' ? query.messages : null;
  useEffect(() => {
    const session = sessionRef.current;
    if (!focused || messages === null || session === null || !session.alive) return;
    const theirs = messages.findLast((message) => !message.mine)?.id ?? 0;
    const newest = newestId(messages) ?? 0;
    if (theirs <= session.marked) return;
    const before = session.marked;
    session.marked = newest;
    void timed(session, (signal) =>
      markConversationRead(getSupabase(), session.id, newest, signal),
    ).then((result) => {
      // A mark that failed is tried again on the next render that sees the thread focused.
      if (result.error !== null && session.marked === newest) session.marked = before;
    });
  }, [focused, messages]);

  const deliver = useCallback(
    (session: Session, send: PendingSend) => {
      void timed(session, (signal) =>
        sendMessage(getSupabase(), session.id, send.content, send.clientMsgId, signal),
      ).then((result) => {
        update(session, (thread) => {
          if (result.error !== null) {
            return {
              ...thread,
              pending: thread.pending.map((p) =>
                p.clientMsgId === send.clientMsgId ? { ...p, failed: true } : p,
              ),
              refusal: NO_ANSWER.has(result.error.code) ? thread.refusal : result.error,
            };
          }
          const stored: Message = {
            id: result.data.messageId,
            kind: send.content.quickReply === undefined ? 'text' : 'quick_reply',
            body: send.content.body ?? null,
            quickReplyCode: send.content.quickReply ?? null,
            removed: false,
            createdAt: result.data.createdAt,
            mine: true,
            clientMsgId: send.clientMsgId,
          };
          return merged(thread, {
            conversation: thread.conversation,
            messages: [stored],
            hasMore: false,
          });
        });
      });
    },
    [update],
  );

  const send = useCallback(
    (content: MessageContent) => {
      const session = sessionRef.current;
      if (session?.thread?.conversation.state !== 'open') return;
      const pending: PendingSend = {
        clientMsgId: randomUUID(),
        content,
        at: new Date().toISOString(),
        failed: false,
      };
      update(session, (thread) => ({
        ...thread,
        pending: [...thread.pending, pending],
        refusal: null,
      }));
      deliver(session, pending);
    },
    [deliver, update],
  );

  const resend = useCallback(
    (clientMsgId: string) => {
      const session = sessionRef.current;
      const failed = session?.thread?.pending.find(
        (p) => p.clientMsgId === clientMsgId && p.failed,
      );
      if (session === null || failed === undefined) return;
      const again = { ...failed, failed: false };
      update(session, (thread) => ({
        ...thread,
        pending: thread.pending.map((p) => (p.clientMsgId === clientMsgId ? again : p)),
        refusal: null,
      }));
      deliver(session, again);
    },
    [deliver, update],
  );

  const retry = useCallback(() => {
    setHeld((last) =>
      last?.query.status === 'error' ? { ...last, query: { ...last.query, retrying: true } } : last,
    );
    setAttempt((count) => count + 1);
  }, []);

  let shown: ConversationQuery;
  if (!valid) shown = { status: 'notFound' };
  else if (query === null) shown = { status: 'loading' };
  else if (query.status === 'ready') {
    shown = { ...query, reconnecting: !joined && slowFor === conversationId };
  } else shown = query;
  return { query: shown, retry, send, resend };
}
