// The push token writes (B25; 03 §4.1; 05 §10.2 and Sign-out): register_push_token(token, platform, app
// version) when notifications are on, at each boot and when Expo hands a new token, and
// unregister_push_token(token) at sign-out. Each answer is parsed with @cousj/schemas and settled as the other
// writes settle theirs (first-run-reads.ts): the parsed answer, the server's parsed error (invalid_input,
// rate_limited, account_inactive; 03 §1.3) or a fault on the way (timeout, network, edge_blocked), never both;
// a malformed answer is `unknown`. The caller owns the time limit and passes its abort signal. A token is a
// credential (08 §20.4): nothing here logs it or keeps it.
import {
  parsePushRegistration,
  parsePushUnregistration,
  type PushRegistration,
  type PushUnregistration,
} from '@cousj/schemas';
import type { Database } from './database.types.ts';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** The phone's platform, as the server's `device_platform` enum names it. */
export type DevicePlatform = Database['public']['Enums']['device_platform'];

/** What registerPushToken sends: the Expo push token, the platform and the app's x.y.z version. */
export interface PushTokenRegistration {
  token: string;
  platform: DevicePlatform;
  appVersion: string;
}

/** The part of a client registerPushToken uses; a SupabaseClient typed with the generated Database has it. */
export interface PushRegistrationClient {
  rpc(
    name: 'register_push_token',
    args: { p_token: string; p_platform: DevicePlatform; p_app_version: string },
  ): {
    abortSignal(signal: AbortSignal): Pending;
  };
}

/** The part of a client unregisterPushToken uses; a SupabaseClient typed with the generated Database has it. */
export interface PushUnregistrationClient {
  rpc(
    name: 'unregister_push_token',
    args: { p_token: string },
  ): {
    abortSignal(signal: AbortSignal): Pending;
  };
}

/** Registers the phone's push token for the caller; a refresh of their own token is not rate limited. */
export async function registerPushToken(
  client: PushRegistrationClient,
  { token, platform, appVersion }: PushTokenRegistration,
  signal: AbortSignal,
): Promise<RpcResult<PushRegistration>> {
  const args = { p_token: token, p_platform: platform, p_app_version: appVersion };
  return settle(
    await client.rpc('register_push_token', args).abortSignal(signal),
    signal,
    parsePushRegistration,
  );
}

/** Removes the caller's own row for this token (removed false if none: another member's or already gone). */
export async function unregisterPushToken(
  client: PushUnregistrationClient,
  token: string,
  signal: AbortSignal,
): Promise<RpcResult<PushUnregistration>> {
  return settle(
    await client.rpc('unregister_push_token', { p_token: token }).abortSignal(signal),
    signal,
    parsePushUnregistration,
  );
}
