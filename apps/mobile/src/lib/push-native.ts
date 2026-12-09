// The phone's side of push (B25; 05 §10.2; ADR 0012): the PushPort over expo-notifications and expo-device,
// the EAS project id the build was made for, and the app's one registrar, shared by the shell's registration
// at each boot and sign-out's step 1, so sign-out unregisters the token boot registered.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getBuildInfo } from './buildInfo';
import {
  createPushRegistrar,
  type PushPermission,
  type PushPort,
  type PushRegistrar,
} from './push';
import { getSupabase } from './supabase';

function toPermission(answer: { status: string; canAskAgain: boolean }): PushPermission {
  const status =
    answer.status === 'granted' || answer.status === 'denied' ? answer.status : 'undetermined';
  return { status, canAskAgain: answer.canAskAgain };
}

export function expoPushPort(): PushPort {
  return {
    async setChannel({ id, name, importance }) {
      await Notifications.setNotificationChannelAsync(id, {
        name,
        importance:
          importance === 'high'
            ? Notifications.AndroidImportance.HIGH
            : Notifications.AndroidImportance.DEFAULT,
      });
    },
    async getPermission() {
      return toPermission(await Notifications.getPermissionsAsync());
    },
    async requestPermission() {
      // CoUSJ shows no badge count, so iOS is not asked for one.
      return toPermission(
        await Notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowSound: true, allowBadge: false },
        }),
      );
    },
    async getToken(projectId) {
      // A simulator gets no push token (05 §10.2 step 5): Expo is not asked.
      if (!Device.isDevice) throw new Error('no push token on a simulator');
      const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
      return data;
    },
    onTokenChange(listener) {
      // The listener is handed the phone's own FCM or APNs token, which the server refuses: it is not passed
      // on; the registrar fetches Expo's token afresh.
      const subscription = Notifications.addPushTokenListener(() => {
        listener();
      });
      return {
        remove: () => {
          subscription.remove();
        },
      };
    },
  };
}

/** The EAS project of the build (app.config.ts `extra.eas.projectId`), or null where it has none. */
export function readProjectId(): string | null {
  const extra: Record<string, unknown> = Constants.expoConfig?.extra ?? {};
  const eas = extra['eas'];
  if (typeof eas !== 'object' || eas === null) return null;
  const projectId: unknown = (eas as Record<string, unknown>)['projectId'];
  return typeof projectId === 'string' && projectId !== '' ? projectId : null;
}

let shared: PushRegistrar | null = null;

/** The app's registrar, made on first use; one for the whole run, across sign-ins. */
export function appPushRegistrar(): PushRegistrar {
  shared ??= createPushRegistrar({
    port: expoPushPort(),
    client: getSupabase(),
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    appVersion: getBuildInfo().version,
    projectId: readProjectId(),
  });
  return shared;
}

/** Sign-out's step 1 (05 §6.1): best effort under 3 s; never throws, never holds sign-out up. */
export async function unregisterPush(): Promise<void> {
  try {
    await shared?.unregister();
  } catch {
    // Best effort: sign-out goes on.
  }
}
