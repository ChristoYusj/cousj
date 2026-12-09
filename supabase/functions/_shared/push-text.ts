// The lock-screen texts (design 03 §3.20 "Lock-screen text is always generic"; APP-CONCEPT §2; B13b): the
// generic keys `push.*` of packages/i18n, in English, and nothing else. A push never carries a name, a place,
// an amount or a message text; S0-122's parameters (the kind and the time) are a later refinement. A key the
// catalogue lacks gives no text, so the dispatcher sends nothing rather than something unchecked.
import en from '../../../packages/i18n/en.json' with { type: 'json' };
import { tk } from '../../../packages/i18n/index.ts';

/** 03 §3.20's generic keys, marked so tools/checks/i18n.ts counts them as used. */
export const PUSH_KEYS: readonly string[] = [
  tk('push.request'),
  tk('push.invite'),
  tk('push.trip_update'),
  tk('push.reminder_60'),
  tk('push.reminder_15'),
  tk('push.message'),
  tk('push.action_needed'),
  tk('push.wallet'),
  tk('push.account'),
  tk('push.rating'),
  tk('push.staff'),
];

const catalogue: Record<string, string> = en;

export function pushText(key: string): string | undefined {
  return PUSH_KEYS.includes(key) ? catalogue[key] : undefined;
}

/**
 * The Android channel each generic key is filed in (05 §10.2 step 1; B34): the channels the app makes before it
 * asks (the app part of B34 is not built yet: apps/mobile/src/lib/push.ts, design 05 §11, must create these channels before any token is registered), so the member's sound and importance per kind apply.
 * `wallet` is X6's channel, made with its flag; live_location is never a push's.
 */
const CHANNEL: Readonly<Record<string, string>> = {
  'push.request': 'requests',
  'push.invite': 'requests',
  'push.trip_update': 'trip_updates',
  'push.reminder_60': 'reminders',
  'push.reminder_15': 'reminders',
  'push.message': 'messages',
  'push.action_needed': 'trip_updates',
  'push.wallet': 'wallet',
  'push.account': 'account',
  'push.rating': 'trip_updates',
  'push.staff': 'account',
};

export function pushChannel(key: string): string | undefined {
  return PUSH_KEYS.includes(key) ? CHANNEL[key] : undefined;
}
