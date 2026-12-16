// Push registration (B25; 05 §10.2, §11 and Sign-out; 03 §4.1; 08 §20.4). The native module is reached through
// a PushPort, so this logic is tested without the phone: the adapter over expo-notifications comes with the
// native step. One registrar per signed-in client:
// - createChannels: Android's channels, made before the prompt (Android 13 shows it only once one exists);
// - register: at each boot, only when notifications are already on; it never shows the prompt itself;
// - ask: the just-in-time ask after the member's sheet (05 §10.2 step 2): channels, the phone's prompt, then
//   the registration;
// - watch: when the phone's token changes, Expo's token is fetched afresh and registered in its place (the
//   listener hands over the device's own FCM or APNs token, which the server refuses: never send that one);
// - unregister: sign-out's step 1, best effort under 3 s, never holding sign-out up; it first lets a
//   registration on its way land, so that token goes too, and holds none that comes later.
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

/** A tap on a delivered push (05 §11 Tap): the delivery's own id, so one tap opens once, and the push's data. */
export interface PushTap {
  key: string;
  data: unknown;
}

/** The taps on delivered pushes, over expo-notifications in lib/push-native.ts. */
export interface PushTapPort {
  /** Each later tap on one of the app's pushes; never a dismissal or an action button. */
  onTap(listener: (tap: PushTap) => void): { remove(): void };
  /** The tap that opened the app, once: it is cleared as it is read. Null when none; never throws. */
  takeLaunchTap(): Promise<PushTap | null>;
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
  | { kind: 'failed'; error: ReadError }
  /** Sign-out began before the token came, so nothing was sent. */
  | { kind: 'cancelled' };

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

/**
 * The codes of a registration whose answer never said what the server did, so it may have saved the token:
 * every fault on the way (a gateway's page after the commit is `edge_blocked`) and an unreadable answer.
 * Only the server's own refusals (invalid_input, rate_limited, account_inactive) mean it holds no token.
 */
const MAY_HAVE_LANDED: ReadonlySet<string> = new Set([
  'timeout',
  'network',
  'edge_blocked',
  'unknown',
]);

export function createPushRegistrar({
  port,
  client,
  platform,
  appVersion,
  projectId,
}: PushSetup): PushRegistrar {
  // The newest token this registrar registered, for sign-out; memory only. `order` is when its token was
  // fetched, so an older token whose answer comes last never replaces it (review round 1, finding 2).
  let held: { token: string; order: number } | null = null;
  // Tokens whose registration may have landed though no answer said so (MAY_HAVE_LANDED): the server may
  // hold them for this member, so sign-out removes them too (Sonnet critique). A token the server refused is
  // held by no one and is not kept.
  const unsure = new Set<string>();
  let fetched = 0;
  // Each sign-out starts a new session of the registrar: a registration from an earlier one is held only
  // while that sign-out still waits for it (`draining`), and none is sent while a sign-out runs (review
  // rounds 1 and 2). A second sign-out while one runs joins it (`signingOut`), so their waits never overlap.
  let session = 0;
  let draining = false;
  let signingOut: Promise<void> | null = null;
  const onTheirWay = new Set<Promise<void>>();
  // The abort of each registration on its way: sign-out aborts them at once, so a slow one settles as a fault
  // on the way (it may have landed, so its token is unregistered) instead of landing after the unregister
  // (lane review, 15 Dec 2026).
  const aborts = new Set<AbortController>();

  async function send(token: string, version: string, mine: number): Promise<PushOutcome> {
    fetched += 1;
    const order = fetched;
    const controller = new AbortController();
    aborts.add(controller);
    const timer = setTimeout(() => {
      controller.abort();
    }, PUSH_TIMEOUT_MS);
    const args = { token, platform, appVersion: version };
    const call = registerPushToken(client, args, controller.signal);
    const tracked = call.then(
      () => undefined,
      () => undefined,
    );
    onTheirWay.add(tracked);
    try {
      const result = await call;
      const current = mine === session;
      if (result.error !== null) {
        if ((current || draining) && MAY_HAVE_LANDED.has(result.error.code)) unsure.add(token);
        return { kind: 'failed', error: result.error };
      }
      if ((current || draining) && (held === null || order > held.order)) held = { token, order };
      return { kind: 'registered' };
    } finally {
      clearTimeout(timer);
      aborts.delete(controller);
      onTheirWay.delete(tracked);
    }
  }

  // Notifications are on: fetch this install's token and register it.
  async function registerGranted(): Promise<PushOutcome> {
    const mine = session;
    if (signingOut !== null) return { kind: 'cancelled' };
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
    if (mine !== session || signingOut !== null) return { kind: 'cancelled' };
    return send(token, appVersion, mine);
  }

  // This install's token when notifications are on, or null; never a prompt, never a throw.
  async function installToken(): Promise<string | null> {
    if (projectId === null || projectId === '') return null;
    try {
      const permission = await port.getPermission();
      if (permission.status !== 'granted') return null;
      return await port.getToken(projectId);
    } catch {
      return null;
    }
  }

  // Sign-out's step 1, once however many sign-outs ask for it at the same time.
  async function signOut(): Promise<void> {
    session += 1;
    draining = true;
    for (const registration of aborts) registration.abort();
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve();
      }, UNREGISTER_TIMEOUT_MS);
    });
    try {
      // A registration on its way may land on the server: wait for it, inside the same 3 s. No new one
      // starts meanwhile (registerGranted), so this is every registration that can land.
      await Promise.race([Promise.all([...onTheirWay]), limit]);
      const kept = new Set(unsure);
      if (held !== null) kept.add(held.token);
      held = null;
      unsure.clear();
      draining = false;
      // None held or unsure (a cold start that signs out from /restricted or /charter, or a boot registration
      // the server refused): the server may still hold this install's token from an earlier run, so fetch it
      // again, never with a prompt, inside the same 3 s (part 3 review round 1, finding 3).
      if (kept.size === 0) {
        const token = await Promise.race([installToken(), limit.then(() => null)]);
        if (token === null) return;
        kept.add(token);
      }
      const calls = [...kept].map((token) =>
        unregisterPushToken(client, token, controller.signal).then(
          () => undefined,
          () => undefined,
        ),
      );
      await Promise.race([Promise.all(calls), limit]);
    } finally {
      draining = false;
      clearTimeout(timer);
    }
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

    unregister() {
      signingOut ??= signOut().finally(() => {
        signingOut = null;
      });
      return signingOut;
    },
  };
}
