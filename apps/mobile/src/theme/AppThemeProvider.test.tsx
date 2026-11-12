// The theme at the app's root (07 §11.1): Paper's theme, with its animations off under the OS's reduced
// motion, and the navigation theme Expo Router's screens read, both from cousjTheme.
import { act, render, waitFor } from '@testing-library/react-native';
import { useTheme as useNavigationTheme } from 'expo-router';
import { AccessibilityInfo } from 'react-native';
import { AppThemeProvider } from './AppThemeProvider';
import { cousjTheme, useAppTheme, type AppTheme } from './theme';

interface Seen {
  paper?: AppTheme;
  navigation?: ReturnType<typeof useNavigationTheme>;
}

/** Renders the provider around a probe and returns what the probe read, updated on each render. */
async function renderProbe(): Promise<Seen> {
  const seen: Seen = {};
  function Probe() {
    seen.paper = useAppTheme();
    seen.navigation = useNavigationTheme();
    return null;
  }
  await render(
    <AppThemeProvider>
      <Probe />
    </AppThemeProvider>,
  );
  return seen;
}

/** The listener the provider gave AccessibilityInfo for reduce-motion changes. */
function reduceMotionListener(spy: jest.SpyInstance): (enabled: boolean) => void {
  const calls = spy.mock.calls as [string, (enabled: boolean) => void][];
  const call = calls.find(([event]) => event === 'reduceMotionChanged');
  if (call === undefined) throw new Error('no reduceMotionChanged listener');
  return call[1];
}

describe('AppThemeProvider (07 §11.1)', () => {
  let reduceMotion: jest.SpyInstance;
  let listen: jest.SpyInstance;

  function reduceMotionIs(enabled: boolean): void {
    reduceMotion = jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(enabled);
    listen = jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockImplementation(() => ({ remove: jest.fn() }) as never);
    // RN's mock is spied on as it is, so its calls from earlier tests are cleared.
    listen.mockClear();
  }

  afterEach(() => jest.restoreAllMocks());

  it("gives Paper's components cousjTheme, animations on by default", async () => {
    reduceMotionIs(false);
    const seen = await renderProbe();
    await waitFor(() => expect(reduceMotion).toHaveBeenCalled());
    expect(seen.paper?.colors).toEqual(cousjTheme.colors);
    expect(seen.paper?.fonts).toEqual(cousjTheme.fonts);
    expect(seen.paper?.animation.scale).toBe(1);
  });

  it('sets animation.scale to 0 when reduce motion is on', async () => {
    reduceMotionIs(true);
    const seen = await renderProbe();
    await waitFor(() => expect(seen.paper?.animation.scale).toBe(0));
  });

  it('follows the setting when it changes while the app runs', async () => {
    reduceMotionIs(false);
    const seen = await renderProbe();
    await waitFor(() => expect(reduceMotion).toHaveBeenCalled());
    await act(() => reduceMotionListener(listen)(true));
    expect(seen.paper?.animation.scale).toBe(0);
    await act(() => reduceMotionListener(listen)(false));
    expect(seen.paper?.animation.scale).toBe(1);
  });

  // Review round 2 of B05b: no test held the "a change heard first wins" guard of useReduceMotion.
  it('keeps a change heard before the first answer, which is older', async () => {
    let answer: (enabled: boolean) => void = () => undefined;
    reduceMotion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockReturnValue(
      new Promise<boolean>((resolve) => {
        answer = resolve;
      }),
    );
    listen = jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockImplementation(() => ({ remove: jest.fn() }) as never);
    listen.mockClear();
    const seen = await renderProbe();
    await act(() => reduceMotionListener(listen)(true));
    expect(seen.paper?.animation.scale).toBe(0);
    await act(async () => {
      answer(false);
      await Promise.resolve();
    });
    expect(reduceMotion).toHaveBeenCalled();
    expect(seen.paper?.animation.scale).toBe(0);
  });

  it("feeds Expo Router's navigation theme from cousjTheme (adaptNavigationTheme)", async () => {
    reduceMotionIs(false);
    const seen = await renderProbe();
    expect(seen.navigation?.dark).toBe(false);
    expect(seen.navigation?.colors).toMatchObject({
      primary: cousjTheme.colors.primary,
      background: cousjTheme.colors.background,
      card: cousjTheme.colors.elevation.level2,
      text: cousjTheme.colors.onSurface,
      border: cousjTheme.colors.outline,
      notification: cousjTheme.colors.error,
    });
  });
});
