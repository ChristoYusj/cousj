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
    const current = ports.currentSessionId();
    // nothing shared, or the task is already on a newer session: the event is old
    if (current === undefined || current.toLowerCase() !== restart.sessionId.toLowerCase()) return;
    try {
      const next = await ports.start();
      if (next === null) throw new Error('live_start_failed');
      await ports.switchTopic({ sessionId: next.sessionId, topic: next.topic });
    } catch {
      await ports.stop().catch(() => undefined);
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
 * `stop()` it when sharing ends. The topic is joined once, and each time it is joined again the session is checked
 * (an event sent while it was not joined is never replayed): start_live_session returns the session in use, so a
 * check that finds nothing new changes nothing. Joins nothing for an id that is not a UUID.
 */
export function watchLiveRestart(
  userId: string,
  tripId: string,
  deps: LiveRestartDeps = defaultDeps(tripId),
): { stop(): void } {
  const onRestart = createLiveRestart(deps.ports);
  let listening = true;
  const subscription = deps.subscribe(userId, {
    onRestart: (restart) => {
      if (listening) void onRestart(restart);
    },
    onJoined: () => {
      const current = deps.ports.currentSessionId();
      if (listening && current !== undefined) void onRestart({ sessionId: current });
    },
  });
  return {
    stop() {
      if (!listening) return;
      listening = false;
      subscription?.unsubscribe();
    },
  };
}
