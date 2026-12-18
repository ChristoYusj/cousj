// B38a client part 4 (04 §5.2, §5.3; 08 L-6): the driver's app after a roster change. The server ends the session
// with `roster_changed` and sends live.restart on the driver's own user: topic; the app then calls
// start_live_session (an HTTP call: the location task and its foreground service keep running) and moves the
// running task to the new session's topic with switchLiveTopic. A new topic is the only instant revocation, since
// Realtime keeps a connection's authorisation until the channel is closed. ANY failure stops sharing: a failed
// switch keeps the old channel on an ended session, and the passengers then see "Last position … ago", no penalty
// (04 §5.1). A restart acts only for the session the task is on and never starts sharing by itself. Foreground use
// only (CLAUDE.md, Q8b): nothing here asks for a background permission. Nothing is logged and no position is held.
import {
  startLiveSession,
  subscribeLiveRestart,
  type LiveRestartHandlers,
} from '@cousj/api-client';
import type { LiveRestart, LiveSessionStarted } from '@cousj/schemas';
import { getSupabase } from '../../lib/supabase';
import {
  activeLiveSessionId,
  stopLiveSharing,
  switchLiveTopic,
  type LiveSession,
} from './live-task';

/** The longest start_live_session may take before the restart counts as failed (and sharing stops). */
const START_TIMEOUT_MS = 15_000;

/** What a restart takes from outside, so tests need no phone and no network. */
export interface LiveRestartPorts {
  /** The session the task shares on now, or undefined when it shares on none. */
  currentSessionId: () => string | undefined;
  /** start_live_session for the trip; null when it failed, whatever the reason. */
  start: () => Promise<LiveSessionStarted | null>;
  switchTopic: (session: LiveSession) => Promise<void>;
  stop: () => Promise<void>;
  /** The task moved to the new session (the caller moves its deadline). Never called for a stale restart. */
  switched?: (session: LiveSessionStarted) => void;
  /** The restart stopped the task after a failure (the caller tells the driver). Not called for a stale restart. */
  stopped?: () => void;
}

/** What a caller of watchLiveRestart hears about the restarts it does not run itself. */
export type LiveRestartHooks = Pick<LiveRestartPorts, 'switched' | 'stopped'>;

/** True while the task still shares on the session the restart names (ids are lowercase UUIDs on both sides). */
function isCurrent(ports: LiveRestartPorts, restart: LiveRestart): boolean {
  return ports.currentSessionId()?.toLowerCase() === restart.sessionId.toLowerCase();
}

/**
 * Returns the handler of one live.restart. Restarts run one after the other, each judged when its turn comes: a
 * second event for the session the first one just started (a roster change right after another) is then not taken
 * for a stale one. It never rejects.
 */
export function createLiveRestart(
  ports: LiveRestartPorts,
): (restart: LiveRestart) => Promise<void> {
  let queue: Promise<void> = Promise.resolve();

  async function run(restart: LiveRestart): Promise<void> {
    // nothing shared, or the task is already on a newer session: the event is old
    if (!isCurrent(ports, restart)) return;
    try {
      const next = await ports.start();
      // The start can take seconds. If sharing moved on meanwhile (stopped, or started on another trip), this
      // restart is no longer the task's own: it must neither move the new task nor stop it.
      if (!isCurrent(ports, restart)) return;
      if (next === null) throw new Error('live_start_failed');
      await ports.switchTopic({ sessionId: next.sessionId, topic: next.topic });
      ports.switched?.(next);
    } catch {
      // a failed start or switch leaves the old channel on an ended session: stop it, but only while that is still
      // this restart's task (a switch that was joining while sharing moved to another trip must not end the new one)
      if (!isCurrent(ports, restart)) return;
      await ports.stop().catch(() => undefined);
      ports.stopped?.();
    }
  }

  return (restart) => {
    queue = queue.then(() => run(restart));
    return queue;
  };
}

export interface LiveRestartDeps {
  subscribe: (userId: string, handlers: LiveRestartHandlers) => { unsubscribe(): void } | null;
  ports: LiveRestartPorts;
}

function defaultDeps(tripId: string): LiveRestartDeps {
  return {
    subscribe: (userId, handlers) => subscribeLiveRestart(getSupabase(), userId, handlers),
    ports: {
      currentSessionId: activeLiveSessionId,
      start: async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), START_TIMEOUT_MS);
        try {
          const result = await startLiveSession(getSupabase(), { tripId }, controller.signal);
          return result.data;
        } catch {
          return null;
        } finally {
          clearTimeout(timer);
        }
      },
      switchTopic: switchLiveTopic,
      stop: stopLiveSharing,
    },
  };
}

/**
 * Listens for the driver's live.restart while the app shares on `tripId`: call it after `startLiveSharing`, and
 * `stop()` it when sharing ends. Joins nothing for an id that is not a UUID. A restart that is already running when
 * `stop()` is called finishes (it still moves or stops the task, so no ended session stays open).
 *
 * Not here, on purpose: a check of the session each time the topic is joined again. An event sent while the topic
 * was not joined is never replayed, but start_live_session MAKES a session when the trip's last one has ended
 * (a cap, a last drop-off), so a check through it could begin sharing without the driver's tap (08 L-1, L-5). That
 * check needs a read that never creates one; it is owed with the stop at `expires_at`.
 */
export function watchLiveRestart(
  userId: string,
  tripId: string,
  deps: LiveRestartDeps = defaultDeps(tripId),
  hooks: LiveRestartHooks = {},
): { stop(): void } {
  const onRestart = createLiveRestart({ ...deps.ports, ...hooks });
  let listening = true;
  const subscription = deps.subscribe(userId, {
    onRestart: (restart) => {
      if (listening) void onRestart(restart);
    },
    onJoined: () => undefined,
  });
  return {
    stop() {
      if (!listening) return;
      listening = false;
      subscription?.unsubscribe();
    },
  };
}
