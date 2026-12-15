// B93 (X7-4 of docs/design/review-log.md; 05 M65, §4.5): the M65 calls, get_notification_preferences and
// set_notification_preferences, and the member feature flags: the `features.*` rows of app_settings, which a
// member may read (02 §6.11.8, the app_settings row of security/rls-matrix.yaml), key and value only. Each is one
// call under the caller's abort signal, settled as the first run's reads are (first-run-reads.ts): the parsed
// answer, the server's parsed error or a fault on the way, never both; a malformed answer is `unknown`.
import {
  parseMemberFlags,
  parseNotificationPreferences,
  type MemberFlags,
  type NotificationPreferences,
} from '@cousj/schemas';
import type { Database } from './database.types.ts';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** The part of a client getNotificationPreferences uses; a SupabaseClient typed with the generated Database has it. */
export interface NotificationPreferencesClient {
  rpc(name: 'get_notification_preferences'): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client setNotificationPreferences uses; a SupabaseClient typed with the generated Database has it. */
export interface SetNotificationPreferencesClient {
  rpc(
    name: 'set_notification_preferences',
    args: Database['public']['Functions']['set_notification_preferences']['Args'],
  ): { abortSignal(signal: AbortSignal): Pending };
}

/** The part of a client getMemberFlags uses; a SupabaseClient typed with the generated Database has it. */
export interface MemberFlagsClient {
  from(table: 'app_settings'): {
    select(columns: 'key, value'): {
      like(column: 'key', pattern: 'features.%'): { abortSignal(signal: AbortSignal): Pending };
    };
  };
}

/** The caller's six switches; every switch is on until the member turns it off. */
export async function getNotificationPreferences(
  client: NotificationPreferencesClient,
  signal: AbortSignal,
): Promise<RpcResult<NotificationPreferences>> {
  return settle(
    await client.rpc('get_notification_preferences').abortSignal(signal),
    signal,
    parseNotificationPreferences,
  );
}

/**
 * Sets the switches given (only those are sent: the server leaves the others as they are) and answers with all
 * six. An active member only; while features.notification_preferences is off the server refuses a switch with
 * invalid_input `{ field: 'notification_preferences', rule: 'not_available' }`.
 */
export async function setNotificationPreferences(
  client: SetNotificationPreferencesClient,
  update: Partial<NotificationPreferences>,
  signal: AbortSignal,
): Promise<RpcResult<NotificationPreferences>> {
  const args = {
    ...(update.requests === undefined ? {} : { p_requests: update.requests }),
    ...(update.tripChanges === undefined ? {} : { p_trip_changes: update.tripChanges }),
    ...(update.reminders === undefined ? {} : { p_reminders: update.reminders }),
    ...(update.messages === undefined ? {} : { p_messages: update.messages }),
    ...(update.savedRides === undefined ? {} : { p_saved_rides: update.savedRides }),
    ...(update.wallet === undefined ? {} : { p_wallet: update.wallet }),
  };
  return settle(
    await client.rpc('set_notification_preferences', args).abortSignal(signal),
    signal,
    parseNotificationPreferences,
  );
}

/** The member feature flags (05 §4.5): an extra's entry point renders only while its flag is on. */
export async function getMemberFlags(
  client: MemberFlagsClient,
  signal: AbortSignal,
): Promise<RpcResult<MemberFlags>> {
  return settle(
    await client
      .from('app_settings')
      .select('key, value')
      .like('key', 'features.%')
      .abortSignal(signal),
    signal,
    parseMemberFlags,
  );
}
