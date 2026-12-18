// B38a client part 4 (04 §5.2; 08 L-6): the driver's end of a session restart. startLiveSession is
// start_live_session as one call under the caller's signal (parsed with @cousj/schemas, settled as the day actions
// are). subscribeLiveRestart joins the driver's own `user:<uid>` topic, which only that user may join (02 §7.2),
// and hands on each live.restart the server sends after a roster change, with the id of the session that ended.
// The event carries no name, topic or position. It follows subscribeTrip (trip-topic.ts): a rejoin waits for the
// old channel's removal, and a client that throws reads as a subscription that does nothing. realtime-js hands back
// the channel it still holds for a topic, so the app's own `user:` channel (MOB-04) must pass live.restart on to
// the handler instead of joining the topic a second time.
import {
  parseLiveRestart,
  parseLiveSessionStarted,
  type LiveRestart,
  type LiveSessionStarted,
} from '@cousj/schemas';
import type { Database } from './database.types.ts';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

type Functions = Database['public']['Functions'];

/** The part of a client startLiveSession uses; a SupabaseClient typed with the generated Database has it. */
export interface LiveSessionClient {
  rpc(
    name: 'start_live_session',
    args: Functions['start_live_session']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
}

/**
 * The trip's driver starts a session (an older one of the trip is ended). Asked again for the session in use it
 * returns that one. An answer that is not a session of its own topic is a fault, never taken for one.
 */
export async function startLiveSession(
  client: LiveSessionClient,
  input: { tripId: string },
  signal: AbortSignal,
): Promise<RpcResult<LiveSessionStarted>> {
  const answer = await client
    .rpc('start_live_session', { p_trip_id: input.tripId })
    .abortSignal(signal);
  return settle(answer, signal, parseLiveSessionStarted);
}

/** The part of a realtime-js channel subscribeLiveRestart uses. */
export interface LiveRestartChannel {
  on(
    type: 'broadcast',
    filter: { event: string },
    callback: (message: { event: string; payload: unknown }) => void,
  ): LiveRestartChannel;
  subscribe(callback?: (status: string, error?: Error) => void): unknown;
}

/** The part of a client subscribeLiveRestart uses; a SupabaseClient has it. */
export interface LiveRestartClient {
  channel(topic: string, options: { config: { private: true } }): LiveRestartChannel;
  removeChannel(channel: LiveRestartChannel): Promise<unknown>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The removals still running, per client and topic (trip-topic.ts: the closing channel must not be handed back).
const removing = new WeakMap<LiveRestartClient, Map<string, Promise<unknown>>>();

export interface LiveRestartHandlers {
  /** A live.restart arrived: the session that ended with a roster change. */
  onRestart(restart: LiveRestart): void;
  /**
   * The topic is joined, the first time and after each loss. An event sent while it was not joined is never
   * replayed, so the caller checks its session again then (start_live_session returns the one in use).
   */
  onJoined(): void;
}

/** Joins `user:<userId>` and hands on each well-formed live.restart; null, joining nothing, for a bad id. */
export function subscribeLiveRestart(
  client: LiveRestartClient,
  userId: string,
  handlers: LiveRestartHandlers,
): { unsubscribe(): void } | null {
  if (!UUID.test(userId)) return null;
  const topic = `user:${userId}`;
  let pending = removing.get(client);
  if (pending === undefined) {
    pending = new Map();
    removing.set(client, pending);
  }
  const removals = pending;
  let live = true;
  let channel: LiveRestartChannel | undefined;

  const join = () => {
    if (!live) return;
    try {
      channel = client.channel(topic, { config: { private: true } });
      channel.on('broadcast', { event: 'live.restart' }, ({ event, payload }) => {
        if (!live || event !== 'live.restart') return;
        const restart = parseLiveRestart(payload);
        if (restart !== null) handlers.onRestart(restart);
      });
      channel.subscribe((status) => {
        if (live && status === 'SUBSCRIBED') handlers.onJoined();
      });
    } catch {
      channel = undefined; // no socket: nothing is joined, and nothing is logged
    }
  };

  const before = removals.get(topic);
  if (before === undefined) join();
  else void before.then(join);

  return {
    unsubscribe() {
      if (!live) return;
      live = false;
      const held = channel;
      if (held === undefined) return;
      const removal = Promise.resolve()
        .then(() => client.removeChannel(held))
        .catch(() => undefined);
      removals.set(topic, removal);
      void removal.then(() => {
        if (removals.get(topic) === removal) removals.delete(topic);
      });
    },
  };
}
