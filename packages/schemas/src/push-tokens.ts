// The push token writes' answers (B25; 03 §4.1; 05 §10.2 and Sign-out): what register_push_token and
// unregister_push_token return. Built by 20261113120000_b13a_push_outbox.sql. A registration answer that does
// not confirm it (a false flag) is as malformed as a missing field: null. unregister_push_token answers
// removed false for another member's token or one already gone, which is an answer, not a fault.
import { z } from 'zod';

/** register_push_token's answer: the token is the caller's now (a new row, or a moved or refreshed one). */
export interface PushRegistration {
  registered: true;
}

/** unregister_push_token's answer: whether a row of the caller's held that token. */
export interface PushUnregistration {
  removed: boolean;
}

const registration = z.object({ registered: z.literal(true) });
const unregistration = z.object({ removed: z.boolean() });

export function parsePushRegistration(answer: unknown): PushRegistration | null {
  return registration.safeParse(answer).success ? { registered: true } : null;
}

export function parsePushUnregistration(answer: unknown): PushUnregistration | null {
  const parsed = unregistration.safeParse(answer);
  return parsed.success ? { removed: parsed.data.removed } : null;
}
