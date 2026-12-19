// The per-device Navigate preference (05 M37 as amended by S0-114; M64's "Navigation app"): which map app
// Navigate opens without asking. Only the app's name is stored, on this phone (AsyncStorage), and it is never
// sent: no place, no person, no coordinate. Nothing stored, a name this build does not know, or a storage
// that fails all mean "Ask each time" (null), so Navigate falls back to its chooser instead of failing.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/** The apps Navigate can hand over to (04 §4.4): Google Maps, Waze, and on Android any map app (`geo:`). */
export type NavApp = 'google_maps' | 'waze' | 'other';

export const NAV_APP_KEY = 'nav_app';

const NAV_APPS: readonly NavApp[] = ['google_maps', 'waze', 'other'];

export interface PreferenceStore {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
}

const phoneStore: PreferenceStore = {
  get: (key) => AsyncStorage.getItem(key),
  set: (key, value) => AsyncStorage.setItem(key, value),
  remove: (key) => AsyncStorage.removeItem(key),
};

function isNavApp(value: unknown): value is NavApp {
  return NAV_APPS.some((app) => app === value);
}

/**
 * The saved app, or null for "Ask each time". "Other app" is Android's alone (the `geo:` intent, M37), so it
 * reads as null anywhere else.
 */
export async function getNavApp(
  options: { store?: PreferenceStore; android?: boolean } = {},
): Promise<NavApp | null> {
  const { store = phoneStore, android = Platform.OS === 'android' } = options;
  try {
    const saved = await store.get(NAV_APP_KEY);
    if (!isNavApp(saved)) return null;
    return saved === 'other' && !android ? null : saved;
  } catch {
    return null;
  }
}

/** Saves the app's name; null clears it ("Ask each time"). A storage failure is the caller's to handle. */
export async function setNavApp(
  app: NavApp | null,
  store: PreferenceStore = phoneStore,
): Promise<void> {
  if (app === null) {
    await store.remove(NAV_APP_KEY);
    return;
  }
  if (!isNavApp(app)) throw new Error('unknown_nav_app');
  await store.set(NAV_APP_KEY, app);
}
