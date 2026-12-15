// B93 (X7-4 of docs/design/review-log.md; 05 M65, §4.5): the six push switches get_notification_preferences and
// set_notification_preferences answer with (20261215210000_b93_notification_preferences.sql), and the member
// feature flags the app reads from app_settings after sign-in (02 §6.11.8). A malformed answer is null. A flag is
// on only when its value is exactly `true`, so a missing or odd value keeps the extra hidden (05 S-FLAG).
import { z } from 'zod';

/** The caller's push switches by type (M65). */
export interface NotificationPreferences {
  requests: boolean;
  tripChanges: boolean;
  reminders: boolean;
  messages: boolean;
  savedRides: boolean;
  wallet: boolean;
}

/** The member feature flags by name, without the `features.` prefix: `notification_preferences`, ... */
export type MemberFlags = Readonly<Record<string, boolean>>;

const switches = z.object({
  requests: z.boolean(),
  trip_changes: z.boolean(),
  reminders: z.boolean(),
  messages: z.boolean(),
  saved_rides: z.boolean(),
  wallet: z.boolean(),
});

export function parseNotificationPreferences(answer: unknown): NotificationPreferences | null {
  const parsed = switches.safeParse(answer);
  if (!parsed.success) return null;
  const { requests, trip_changes, reminders, messages, saved_rides, wallet } = parsed.data;
  return {
    requests,
    tripChanges: trip_changes,
    reminders,
    messages,
    savedRides: saved_rides,
    wallet,
  };
}

const FLAG_KEY = /^features\.([a-z][a-z0-9_]{0,63})$/;
const rows = z.array(z.object({ key: z.string(), value: z.unknown() }));

export function parseMemberFlags(answer: unknown): MemberFlags | null {
  const parsed = rows.safeParse(answer);
  if (!parsed.success) return null;
  // No prototype, so a name the answer lacks (`constructor`, `toString`) reads undefined, never a function.
  const flags = Object.create(null) as Record<string, boolean>;
  for (const { key, value } of parsed.data) {
    const name = FLAG_KEY.exec(key)?.[1];
    if (name !== undefined) flags[name] = value === true;
  }
  return flags;
}
