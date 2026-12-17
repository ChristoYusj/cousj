// What M64 reads from and does on the phone (05 M64; §10.1, §10.2): the OS notification permission, the OS
// location permission, opening the phone's settings for the app, and the saved navigation app. Behind one
// interface so the route is tested with fakes. Nothing here prompts, stores a position or sends anything.
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import { expoPushPort } from '../../lib/push-native';
import { getNavApp, setNavApp, type NavApp } from '../trip';

export type NotificationState = 'granted' | 'denied' | 'undetermined';

export interface PhonePorts {
  /** Navigate's "Other app" (the `geo:` intent) is Android's alone. */
  android: boolean;
  notifications: () => Promise<NotificationState>;
  /** true / false when the phone can say without asking; null when it cannot (iOS has no read that never prompts, MapLibre's request prompts). */
  location: () => Promise<boolean | null>;
  openSettings: () => void;
  getNavApp: () => Promise<NavApp | null>;
  setNavApp: (app: NavApp | null) => Promise<void>;
}

const android = Platform.OS === 'android';

/**
 * Android's location permission, read with no prompt: either the fine or the coarse grant counts (the pin
 * picker takes either, B27). Read here rather than through the map's ports so that Settings does not load the
 * map library for one check.
 */
async function androidLocationGranted(): Promise<boolean> {
  const { ACCESS_FINE_LOCATION: FINE, ACCESS_COARSE_LOCATION: COARSE } =
    PermissionsAndroid.PERMISSIONS;
  return (await PermissionsAndroid.check(FINE)) || (await PermissionsAndroid.check(COARSE));
}

export const phonePorts: PhonePorts = {
  android,
  notifications: async () => (await expoPushPort().getPermission()).status,
  location: async () => (android ? androidLocationGranted() : null),
  openSettings: () => void Linking.openSettings(),
  getNavApp: () => getNavApp({ android }),
  setNavApp: (app) => setNavApp(app),
};
