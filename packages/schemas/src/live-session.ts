// B38a client part 4 (04 §5.2; 08 L-6): what the driver's app takes from start_live_session's answer, as
// 20261219090000_b38a_live_switch_race.sql builds it, and from the live.restart event the server sends on the
// driver's own user: topic after a roster change. Neither holds a position. A parser answers null for a malformed
// answer or one that breaks the server's own rule (the topic is `live:` and the session's own id), and keeps
// nothing of what it refused.
import { z } from 'zod';

/** start_live_session's answer, the three fields the task needs (later parts add the geofence and the stops). */
export interface LiveSessionStarted {
  sessionId: string;
  topic: string;
  expiresAt: string;
}

const started = z.object({
  session_id: z.uuid(),
  topic: z.string(),
  expires_at: z.iso.datetime({ offset: true }),
});

export function parseLiveSessionStarted(answer: unknown): LiveSessionStarted | null {
  const parsed = started.safeParse(answer);
  if (!parsed.success) return null;
  const { session_id: sessionId, topic, expires_at: expiresAt } = parsed.data;
  // the topic is built from the id, so a topic of another session is a fault, never a switch to it
  return topic.toLowerCase() === `live:${sessionId.toLowerCase()}`
    ? { sessionId, topic, expiresAt }
    : null;
}

/** live.restart: the session that just ended with a roster change; the app starts a new one. */
export interface LiveRestart {
  sessionId: string;
}

const restart = z.strictObject({ session_id: z.uuid() });

export function parseLiveRestart(payload: unknown): LiveRestart | null {
  const parsed = restart.safeParse(payload);
  return parsed.success ? { sessionId: parsed.data.session_id } : null;
}
