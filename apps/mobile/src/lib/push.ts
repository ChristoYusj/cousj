// Push registration (B25; 05 §10.2, §11 and Sign-out; 03 §4.1; 08 §20.4). The native module is reached through
// a PushPort, so this logic is tested without the phone: the adapter over expo-notifications comes with the
// native step. One registrar per signed-in client:
// - createChannels: Android's channels, made before the prompt (Android 13 shows it only once one exists);
// - register: at each boot, only when notifications are already on; it never shows the prompt itself;
// - ask: the just-in-time ask after the member's sheet (05 §10.2 step 2): channels, the phone's prompt, then
//   the registration;
// - watch: when the phone's token changes, Expo's token is fetched afresh and registered in its place (the
//   listener hands over the device's own FCM or APNs token, which the server refuses: never send that one);
// - unregister: sign-out's step 1, best effort under 3 s, never holding sign-out up.
// The token is a credential: it is held in memory only, for sign-out, never logged or stored.
import {
  registerPushToken,
  unregisterPushToken,
  type DevicePlatform,
  type PushRegistrationClient,
  type PushUnregistrationClient,
  type ReadError,
} from '@cousj/api-client';
import { tk } from '@cousj/i18n';

/** The phone's notification permission, as expo-notifications reports it. */
export interface PushPermission {
  status: 'granted' | 'denied' | 'undetermined';
  canAskAgain: boolean;
}

/** One Android notification channel (05 §10.2 step 1). */
export interface PushChannel {
  id: string;
  name: string;
  importance: 'high' | 'default';
}

/** What the registrar needs of the native module; the adapter over expo-notifications implements it. */
export interface PushPort {
  setChannel(channel: PushChannel): Promise<void>;
  getPermission(): Promise<PushPermission>;
  requestPermission(): Promise<PushPermission>;
  /** The Expo push token for this install; rejects where the phone gives none (an iOS simulator). */
  getToken(projectId: string): Promise<string>;
  /** Calls `listener` when the phone's push token changes; what the phone hands over is not Expo's token. */
  onTokenChange(listener: () => void): { remove(): void };
}

/**
 * The core channels (05 §10.2 step 1). `wallet` is X6's, off with its extra; `live_location` is the
 * foreground-service notice of the live-location step (B38a), which adds it.
 */
export const PUSH_CHANNELS = [
  { id: 'trip_updates', nameKey: tk('push.channel.tripUpdates'), importance: 'high' },
  { id: 'requests', nameKey: tk('push.channel.requests'), importance: 'high' },
  { id: 'reminders', nameKey: tk('push.channel.reminders'), importance: 'high' },
  { id: 'messages', nameKey: tk('push.channel.messages'), importance: 'high' },
  { id: 'account', nameKey: tk('push.channel.account'), importance: 'default' },
] as const;

/** 05 §4.4's limit for a call the member does not wait on. */
export const PUSH_TIMEOUT_MS = 10_000;
/** Sign-out's step 1 gives the unregister 3 s (05 Sign-out). */
export const UNREGISTER_TIMEOUT_MS = 3_000;

/** The app version the server accepts: x.y.z (02 §6.6.3, the push_tokens check). */
const APP_VERSION = /^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,4}$/;

export type PushOutcome =
  | { kind: 'registered' }
  | { kind: 'off'; permission: PushPermission }
  | { kind: 'unavailable'; reason: 'no_project' | 'no_version' | 'no_token' }
  | { kind: 'failed'; error: ReadError };

export interface PushSetup {
  port: PushPort;
  client: PushRegistrationClient & PushUnregistrationClient;
  platform: DevicePlatform;
  /** The installed app's version (getBuildInfo().version); null where the phone does not say. */
  appVersion: string | null;
  /** The Expo project id (app.config.ts `extra.eas.projectId`); empty or null until the account exists. */
  projectId: string | null;
}

export interface PushRegistrar {
  createChannels(t: (key: string) => string): Promise<void>;
  register(): Promise<PushOutcome>;
  ask(t: (key: string) => string): Promise<PushOutcome>;
  watch(): { remove(): void };
  unregister(): Promise<void>;
}

export function createPushRegistrar({
  port,
  client,
  platform,
  appVersion,
  projectId,
}: PushSetup): PushRegistrar {
  // The token this registrar last registered, for sign-out; memory only.
  let held: string | null = null;

  async function send(token: string, version: string): Promise<PushOutcome> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, PUSH_TIMEOUT_MS);
    try {
      const args = { token, platform, appVersion: version };
      const result = await registerPushToken(client, args, controller.signal);
      if (result.error !== null) return { kind: 'failed', error: result.error };
      held = token;
      return { kind: 'registered' };
    } finally {
      clearTimeout(timer);
    }
  }

  // Notifications are on: fetch this install's token and register it.
  async function registerGranted(): Promise<PushOutcome> {
    if (projectId === null || projectId === '')
      return { kind: 'unavailable', reason: 'no_project' };
    if (appVersion === null || !APP_VERSION.test(appVersion)) {
      return { kind: 'unavailable', reason: 'no_version' };
    }
    let token: string;
    try {
      token = await port.getToken(projectId);
    } catch {
      // 05 §10.2 step 5: no token (an iOS simulator without an Apple team); the inbox still works.
      return { kind: 'unavailable', reason: 'no_token' };
    }
    return send(token, appVersion);
  }

  async function createChannels(t: (key: string) => string): Promise<void> {
    if (platform !== 'android') return;
    for (const { id, nameKey, importance } of PUSH_CHANNELS) {
      await port.setChannel({ id, name: t(nameKey), importance });
    }
  }

  return {
    createChannels,

    async register() {
      const permission = await port.getPermission();
      if (permission.status !== 'granted') return { kind: 'off', permission };
      return registerGranted();
    },

    async ask(t) {
      await createChannels(t);
      let permission = await port.getPermission();
      if (permission.status !== 'granted' && permission.canAskAgain) {
        permission = await port.requestPermission();
      }
      if (permission.status !== 'granted') return { kind: 'off', permission };
      return registerGranted();
    },

    watch() {
      return port.onTokenChange(() => {
        void (async () => {
          const permission = await port.getPermission();
          if (permission.status !== 'granted') return;
          await registerGranted();
        })().catch(() => undefined);
      });
    },

    async unregister() {
      const token = held;
      held = null;
      if (token === null) return;
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const limit = new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          controller.abort();
          resolve();
        }, UNREGISTER_TIMEOUT_MS);
      });
      const call = unregisterPushToken(client, token, controller.signal).then(
        () => undefined,
        () => undefined,
      );
      try {
        await Promise.race([call, limit]);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
