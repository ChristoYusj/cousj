// The per-device Navigate preference (05 M37 as amended by S0-114; M64's "Navigation app"): the app's name only,
// kept on the phone, never sent. Nothing stored (or a value this build does not know) means "Ask each time".
import { NAV_APP_KEY, getNavApp, setNavApp, type PreferenceStore } from '../nav-preference';

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const store: PreferenceStore = {
    get: jest.fn((key: string) => Promise.resolve(data.get(key) ?? null)),
    set: jest.fn((key: string, value: string) => {
      data.set(key, value);
      return Promise.resolve();
    }),
    remove: jest.fn((key: string) => {
      data.delete(key);
      return Promise.resolve();
    }),
  };
  return { store, data };
}

describe('nav-preference', () => {
  it('reads nothing as "ask each time" (null)', async () => {
    const { store } = memoryStore();
    expect(await getNavApp({ store, android: true })).toBeNull();
  });

  it('saves and reads back each app, storing only its name', async () => {
    const { store, data } = memoryStore();
    for (const app of ['google_maps', 'waze', 'other'] as const) {
      await setNavApp(app, store);
      expect(data.get(NAV_APP_KEY)).toBe(app);
      expect(await getNavApp({ store, android: true })).toBe(app);
    }
  });

  it('clears the saved app when set to null ("Ask each time")', async () => {
    const { store, data } = memoryStore({ [NAV_APP_KEY]: 'waze' });
    await setNavApp(null, store);
    expect(data.has(NAV_APP_KEY)).toBe(false);
    expect(await getNavApp({ store, android: true })).toBeNull();
  });

  it('reads a value this build does not know as "ask each time"', async () => {
    const { store } = memoryStore({ [NAV_APP_KEY]: 'apple_maps' });
    expect(await getNavApp({ store, android: true })).toBeNull();
  });

  it('offers "other" on Android only: elsewhere it reads as "ask each time"', async () => {
    const { store } = memoryStore({ [NAV_APP_KEY]: 'other' });
    expect(await getNavApp({ store, android: false })).toBeNull();
    expect(await getNavApp({ store, android: true })).toBe('other');
  });

  it('reads a failing storage as "ask each time" and never throws', async () => {
    const { store } = memoryStore();
    (store.get as jest.Mock).mockRejectedValueOnce(new Error('storage'));
    expect(await getNavApp({ store, android: true })).toBeNull();
  });

  it('refuses to save a name that is not an app', async () => {
    const { store, data } = memoryStore();
    await expect(setNavApp('apple_maps' as never, store)).rejects.toThrow('unknown_nav_app');
    expect(data.size).toBe(0);
  });
});
