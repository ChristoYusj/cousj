// B38a client part 5 (04 §5.1, §5.2, §5.3; 08 L-1, L-2, L-5): the Start trip tap shares the driver's position. After
// start_trip worked, `beginLiveSharing` checks the OS readiness, calls start_live_session, starts the task on its
// topic and listens for live.restart (live-restart.ts); the task then stops by itself at the session's `expires_at`
// (08 L-5: "Sharing ended (time limit)"), moves that deadline to the new session after a restart, and stops when the
// trip is over (`endLiveSharing`). Only a tap starts it: nothing here runs on a push, a timer or a rejoin, and any
// refusal leaves the trip running without sharing, with no penalty (04 §5.1). Foreground use only: nothing asks for
// a background permission. Nothing here holds, logs or sends a position.
import { startLiveSession, type RpcResult } from '@cousj/api-client';
import type { LiveSessionStarted } from '@cousj/schemas';
import { getSupabase } from '../../lib/supabase';
import { checkLiveReadiness, type LiveReadiness } from './live-readiness';
import { watchLiveRestart, type LiveRestartHooks } from './live-restart';
import { startLiveSharing, stopLiveSharing, type LiveSession } from './live-task';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The longest start_live_session may take before the driver is told sharing did not start. */
const START_TIMEOUT_MS = 15_000;

export type LiveNotShared = Exclude<LiveReadiness, 'ready'> | 'consent_required' | 'unavailable';
/** `ended`: the server ended the session (the check on a join of the restart topic found it over). */
export type LiveStopReason = 'expired' | 'restart_failed' | 'ended';
export type LiveStartOutcome =
  | { kind: 'sharing' }
  | { kind: 'not_shared'; reason: LiveNotShared }
  /** A stop, or another begin, came while this one was starting: whoever came last owns the task. */
  | { kind: 'superseded' };

/** What a start takes from outside, so tests need no phone and no network. */
export interface LiveStartPorts {
  readiness: () => Promise<LiveReadiness>;
  /** The signed-in user's id, or null when there is none. */
  userId: () => Promise<string | null>;
  startSession: (tripId: string, signal: AbortSignal) => Promise<RpcResult<LiveSessionStarted>>;
  startSharing: (session: LiveSession) => Promise<void>;
  stopSharing: () => Promise<void>;
  watch: (userId: string, tripId: string, hooks: LiveRestartHooks) => { stop(): void };
  now: () => number;
}

const defaultPorts: LiveStartPorts = {
  readiness: checkLiveReadiness,
  userId: async () => {
    const { data } = await getSupabase().auth.getSession();
    return data.session?.user.id ?? null;
  },
  startSession: (tripId, signal) => startLiveSession(getSupabase(), { tripId }, signal),
  startSharing: startLiveSharing,
  stopSharing: stopLiveSharing,
  watch: (userId, tripId, hooks) => watchLiveRestart(userId, tripId, undefined, hooks),
  now: () => Date.now(),
};

interface Sharing {
  tripId: string;
  watcher: { stop(): void };
  timer: ReturnType<typeof setTimeout>;
}

let current: Sharing | undefined;
/** The begin that is still starting (before it owns `current`), so an end or a newer begin can reach it. */
let starting: { tripId: string; gen: number } | undefined;
/** Counts ends and begins: a begin that finds it moved while it waited was stopped or replaced meanwhile. */
let generation = 0;

/**
 * The synchronous half of an end: a new generation, and the deadline and the restart listener of what runs let go.
 * It returns whether a sharing ran or a begin was still starting, i.e. whether the task needs stopping. It is
 * synchronous on purpose: a begin takes its generation in the same turn, so no await lies between "the old one
 * ended" and "this one is the newest".
 */
function reset(): boolean {
  generation += 1;
  const sharing = current;
  const wasStarting = starting !== undefined;
  current = undefined;
  starting = undefined;
  if (sharing !== undefined) {
    clearTimeout(sharing.timer);
    sharing.watcher.stop();
  }
  return sharing !== undefined || wasStarting;
}

async function stopTask(ports: LiveStartPorts): Promise<void> {
  await Promise.resolve()
    .then(ports.stopSharing)
    .catch(() => undefined);
}

/** Ends what runs, quietly: the deadline, the restart listener and the task. Safe with nothing running. */
async function end(ports: LiveStartPorts): Promise<void> {
  reset();
  await stopTask(ports);
}

/**
 * Stops sharing for the trip when the trip is over. Quiet, and a no-op when nothing runs for that trip (another
 * trip's sharing is never touched).
 */
export async function endLiveSharing(
  tripId: string,
  ports: LiveStartPorts = defaultPorts,
): Promise<void> {
  if ((current?.tripId ?? starting?.tripId) !== tripId) return;
  await end(ports);
}

/** The deadline: at `expiresAt` the task stops and the driver is told (a past instant stops it at once). */
function deadline(
  expiresAt: string,
  ports: LiveStartPorts,
  mine: number,
  onStopped: (reason: LiveStopReason) => void,
): ReturnType<typeof setTimeout> {
  // A wait past what setTimeout holds (about 24 days) fires at once: the server caps a session at 2 h, so that only
  // ever fails closed.
  const wait = Math.max(0, Date.parse(expiresAt) - ports.now());
  return setTimeout(() => {
    if (generation !== mine) return;
    void end(ports).then(() => onStopped('expired'));
  }, wait);
}

function notShared(error: { code: string }): LiveNotShared {
  return error.code === 'live_consent_required' ? 'consent_required' : 'unavailable';
}

/**
 * The Start trip tap's second half (call it after start_trip answered): returns whether the position is shared
 * and, when it is not, why. It never rejects. `onStopped` is called once if sharing later stops by itself (the
 * time limit, or a restart that failed); a stop through `endLiveSharing` is not reported. It starts nothing again
 * for a trip it already shares: a new begin first ends the old one.
 */
export async function beginLiveSharing(
  tripId: string,
  onStopped: (reason: LiveStopReason) => void,
  ports: LiveStartPorts = defaultPorts,
): Promise<LiveStartOutcome> {
  const unavailable: LiveStartOutcome = { kind: 'not_shared', reason: 'unavailable' };
  // The old sharing, if any, is let go and this begin takes its generation in one turn (no await between).
  const hadTask = reset();
  const mine = generation;
  starting = { tripId, gen: mine };
  try {
    if (hadTask) await stopTask(ports);
    if (generation !== mine) return { kind: 'superseded' };
    const readiness = await ports.readiness();
    if (generation !== mine) return { kind: 'superseded' };
    if (readiness !== 'ready') return { kind: 'not_shared', reason: readiness };
    const userId = await ports.userId();
    if (generation !== mine) return { kind: 'superseded' };
    // no id, no restart listener: sharing would go on for an ended session after a roster change
    if (userId === null || !UUID.test(userId)) return unavailable;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), START_TIMEOUT_MS);
    let answer: RpcResult<LiveSessionStarted>;
    try {
      answer = await ports.startSession(tripId, controller.signal);
    } finally {
      clearTimeout(timer);
    }
    if (generation !== mine) return { kind: 'superseded' };
    if (answer.error !== null) return { kind: 'not_shared', reason: notShared(answer.error) };
    const session = answer.data;
    if (!(Date.parse(session.expiresAt) > ports.now())) return unavailable;

    try {
      await ports.startSharing({ sessionId: session.sessionId, topic: session.topic });
    } catch {
      // Superseded: the end or the newer begin that did it has already stopped the task, and a stop now would
      // stop the newer begin's own. Otherwise a half-started task must not stay.
      if (generation !== mine) return { kind: 'superseded' };
      await stopTask(ports);
      return unavailable;
    }
    if (generation !== mine) return { kind: 'superseded' };

    const watcher = ports.watch(userId, tripId, {
      switched: (next) => {
        const sharing = current;
        if (generation !== mine || sharing === undefined) return;
        clearTimeout(sharing.timer);
        sharing.timer = deadline(next.expiresAt, ports, mine, onStopped);
      },
      stopped: () => {
        if (generation !== mine) return;
        void end(ports).then(() => onStopped('restart_failed'));
      },
      ended: (reason) => {
        if (generation !== mine) return;
        void end(ports).then(() => onStopped(reason));
      },
    });
    current = {
      tripId,
      watcher,
      timer: deadline(session.expiresAt, ports, mine, onStopped),
    };
    return { kind: 'sharing' };
  } catch {
    // no fault of a port reaches the caller, and nothing it threw is kept
    if (generation === mine) await end(ports);
    return unavailable;
  } finally {
    if (starting?.gen === mine) starting = undefined; // an end or a newer begin has cleared it already
  }
}
