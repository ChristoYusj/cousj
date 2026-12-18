// B38a client part 6 (02 §7.2; 08 L-5): the live.ended event the database sends on `live:<session id>` when the session
// ends, for any reason it writes (a block, a sanction, the kill switch, the cap job, a roster change). It is generic on
// purpose: the reason is always the word `ended`, so a watcher cannot tell a block from the cap. A parser answers null
// for anything else (a different reason, a further field, a malformed id), and keeps nothing of what it refused.
import { z } from 'zod';

/** live.ended: the session that ended. */
export interface LiveEnded {
  sessionId: string;
}

const ended = z.strictObject({ session_id: z.uuid(), reason: z.literal('ended') });

export function parseLiveEnded(payload: unknown): LiveEnded | null {
  const parsed = ended.safeParse(payload);
  return parsed.success ? { sessionId: parsed.data.session_id } : null;
}
