// AppSnackbar (07 §5.10, §11.3; 05 §4.6 `Toast`; S0-67): Paper's Snackbar in the inverse colours. The
// message is AppText and wraps; the action is our own 48 dp text button in place of Paper's Button; it stays
// 4 s, or 10 s with an action or while a screen reader is on; it announces itself, once. Queried by role and
// name; the 48 dp target is checked on the styles; the times run on fake timers.
import { tokens } from '@cousj/design-tokens';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Animated, Platform, StyleSheet, type ViewStyle } from 'react-native';
import { Surface } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
// The library's own test metrics: a 320 × 640 window with no insets.
import safeArea from 'react-native-safe-area-context/jest/mock';
import type { TestInstance } from 'test-renderer';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { AppButton } from './AppButton';
import { AppSnackbar } from './AppSnackbar';
import { hiddenFromAccessibility } from './state';

const MESSAGE = 'Request sent';
const CANCELLED = 'Seat cancelled. Karim Haddad was notified.';
const PSEUDO = `[${CANCELLED}~~~~~~~~~~]`;
const UNDO = 'Undo';
const LONG_ACTION = 'Undo the request you have just sent to this driver';
const RENDER = 'Render again';
const CHANGE = 'Change the text';
const HIDE = 'Hide';
const SHOW = 'Show';
const ID = 'app-snackbar';
const LEVEL_3 = 'level-3';
const { sys } = tokens.color;

/** Lets the given time pass on the fake clock. */
const pass = (ms: number) => act(() => void jest.advanceTimersByTime(ms));

/** What the OS answers about the screen reader. RN's mock is spied on as it is, so each test sets it. */
const screenReaderIs = (enabled: boolean) =>
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(enabled);
/** What the OS answers about reduced motion; set for each test, for the same reason. */
const reduceMotionIs = (enabled: boolean) =>
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(enabled);

/** The listener the snackbar gave AccessibilityInfo for screen-reader changes. */
function screenReaderListener(spy: jest.SpyInstance): (enabled: boolean) => void {
  const calls = spy.mock.calls as [string, (enabled: boolean) => void][];
  const call = calls.find(([event]) => event === 'screenReaderChanged');
  if (call === undefined) throw new Error('no screenReaderChanged listener');
  return call[1];
}

/** Spies on the listeners given to AccessibilityInfo, from a clean list. */
function listeners(): jest.SpyInstance {
  const listen: jest.SpyInstance = jest
    .spyOn(AccessibilityInfo, 'addEventListener')
    .mockImplementation(() => ({ remove: jest.fn() }) as never);
  // RN's mock is spied on as it is, so its calls from earlier tests are cleared.
  listen.mockClear();
  return listen;
}

const styleOf = (node: TestInstance): ViewStyle =>
  StyleSheet.flatten(node.props['style'] as ViewStyle | undefined) ?? {};

/** The wrapper Paper pins to the bottom of the view the snackbar is put in. */
function wrapper(): TestInstance {
  let node = screen.getByTestId(ID).parent;
  while (node !== null && styleOf(node).position !== 'absolute') node = node.parent;
  if (node === null) throw new Error('no wrapper pinned to the bottom');
  return node;
}

/** Makes Paper's fades take their time on the fake clock, as they do on a phone. */
function timedFades(): void {
  jest.spyOn(Animated, 'timing').mockImplementation((value, config) => {
    const fade = {
      start: (done?: Animated.EndCallback) => {
        setTimeout(() => {
          (value as Animated.Value).setValue(config.toValue as number);
          done?.({ finished: true });
        }, config.duration);
      },
      stop: () => undefined,
      reset: () => undefined,
    };
    return fade;
  });
}

beforeEach(() => {
  screenReaderIs(false);
  reduceMotionIs(false);
});
// Platform.OS, the spies and the answers above go back after every test.
afterEach(() => jest.restoreAllMocks());

/**
 * A screen around the snackbar: it renders again (a new onDismiss each time), changes the text, hides the
 * snackbar or shows it again.
 */
function Host({ dismissed }: { dismissed: (renders: number) => void }) {
  const [renders, setRenders] = useState(0);
  const [visible, setVisible] = useState(true);
  const [message, setMessage] = useState(MESSAGE);
  return (
    <>
      <AppButton label={RENDER} onPress={() => setRenders((count) => count + 1)} />
      <AppButton label={CHANGE} onPress={() => setMessage(CANCELLED)} />
      <AppButton label={HIDE} onPress={() => setVisible(false)} />
      <AppButton label={SHOW} onPress={() => setVisible(true)} />
      <AppSnackbar visible={visible} message={message} onDismiss={() => dismissed(renders)} />
    </>
  );
}

describe('AppSnackbar: the inverse colours and the message (07 §5.10, S0-67)', () => {
  it('shows nothing while it is not visible', async () => {
    await renderWithI18n(<AppSnackbar visible={false} message={MESSAGE} onDismiss={jest.fn()} />);
    expect(screen.queryByText(MESSAGE)).toBeNull();
    expect(screen.queryByTestId(ID)).toBeNull();
  });

  it('shows the message in inverseOnSurface on inverseSurface', async () => {
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={jest.fn()} />);
    expect(screen.getByText(MESSAGE)).toHaveStyle({ color: sys.inverseOnSurface });
    expect(screen.getByTestId(ID)).toHaveStyle({ backgroundColor: sys.inverseSurface });
  });

  it.each([
    ['android', 14, 20],
    ['ios', 15, 20],
  ] as const)(
    'sets the message in the secondary role on %s: %d/%d',
    async (os, fontSize, lineHeight) => {
      jest.replaceProperty(Platform, 'OS', os);
      await renderWithI18n(<AppSnackbar visible message={CANCELLED} onDismiss={jest.fn()} />);
      expect(screen.getByText(CANCELLED)).toHaveStyle({ fontSize, lineHeight });
    },
  );

  it('never cuts the message: no numberOfLines, the whole text on screen', async () => {
    await renderWithI18n(<AppSnackbar visible message={PSEUDO} onDismiss={jest.fn()} />);
    expect(screen.getByText(PSEUDO).props.numberOfLines).toBeUndefined();
    expect(screen.getByText(PSEUDO)).toHaveStyle({ flex: 1 });
  });

  it('keeps OS font scaling on the message (no maxFontSizeMultiplier, 07 §3.3)', async () => {
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={jest.fn()} />);
    expect(screen.getByText(MESSAGE).props.maxFontSizeMultiplier).toBeUndefined();
    expect(screen.getByText(MESSAGE).props.allowFontScaling).not.toBe(false);
  });

  it('has no button without an action', async () => {
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={jest.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('AppSnackbar: where it sits and its shadow (07 §5.10, §3.6)', () => {
  it('leaves the bottom inset to the screen: no padding of its own under the bar', async () => {
    await renderWithI18n(
      <SafeAreaProvider
        initialMetrics={{
          ...safeArea.initialWindowMetrics,
          insets: { ...safeArea.initialWindowMetrics.insets, bottom: 24 },
        }}
      >
        <AppSnackbar visible message={MESSAGE} onDismiss={jest.fn()} />
      </SafeAreaProvider>,
    );
    expect(wrapper()).toHaveStyle({ bottom: 0, paddingBottom: 0 });
  });

  it("casts 6 dp on Android, the design's level 3 (Paper's level 2 there)", async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={jest.fn()} />);
    expect(screen.getByTestId(ID)).toHaveStyle({ elevation: 6 });
  });

  it("casts the shadow of Paper's level 3 on iOS, the nearer one to the token's", async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderWithI18n(
      <>
        <Surface elevation={3} testID={LEVEL_3}>
          {null}
        </Surface>
        <AppSnackbar visible message={MESSAGE} onDismiss={jest.fn()} />
      </>,
    );
    const { shadowRadius, shadowOffset, shadowOpacity } = styleOf(screen.getByTestId(LEVEL_3));
    expect(shadowRadius).toBeGreaterThan(0);
    expect(screen.getByTestId(ID)).toHaveStyle({ shadowRadius, shadowOffset, shadowOpacity });
  });
});

describe('AppSnackbar: the fade (07 §3.7)', () => {
  it("fades in over 500 ms, and out at Paper's half of it, through Paper's own scale", async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await renderWithI18n(<Host dismissed={jest.fn()} />);
    expect(timing).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ toValue: 1, duration: 500 }),
    );
    await fireEvent.press(screen.getByRole('button', { name: HIDE }));
    expect(timing).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ toValue: 0, duration: 250 }),
    );
  });

  it('does not fade under reduced motion', async () => {
    reduceMotionIs(true);
    const timing = jest.spyOn(Animated, 'timing');
    await renderWithI18n(<Host dismissed={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: HIDE }));
    expect(timing).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ toValue: 0, duration: 0 }),
    );
  });
});

describe('AppSnackbar: the action (07 §5.10, §5.1, §11.4)', () => {
  const withAction = (label = UNDO) => (
    <AppSnackbar
      visible
      message={MESSAGE}
      action={{ label, onPress: jest.fn() }}
      onDismiss={jest.fn()}
    />
  );
  const ring = () => screen.queryByTestId(`${ID}-action-focus`, { includeHiddenElements: true });

  it('is a button named by its label, in inversePrimary', async () => {
    await renderWithI18n(withAction());
    expect(screen.getByRole('button', { name: UNDO })).toBeEnabled();
    expect(screen.getByText(UNDO)).toHaveStyle({ color: sys.inversePrimary });
  });

  it('is at least 48 dp each way, by its own minimum size', async () => {
    await renderWithI18n(withAction());
    const action = screen.getByRole('button', { name: UNDO });
    expect(action).toHaveStyle({
      minHeight: tokens.size.touchMin,
      minWidth: tokens.size.touchMin,
    });
    expectTouchTarget(action);
  });

  it('calls the action, then dismisses, on a press', async () => {
    const calls: string[] = [];
    await renderWithI18n(
      <AppSnackbar
        visible
        message={MESSAGE}
        action={{ label: UNDO, onPress: () => calls.push('action') }}
        onDismiss={() => calls.push('dismiss')}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: UNDO }));
    expect(calls).toEqual(['action', 'dismiss']);
  });

  it('never cuts the action label, set in the buttonText role (14/20 on Android)', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithI18n(withAction(LONG_ACTION));
    expect(screen.getByText(LONG_ACTION).props.numberOfLines).toBeUndefined();
    expect(screen.getByText(LONG_ACTION).props.maxFontSizeMultiplier).toBeUndefined();
    expect(screen.getByText(LONG_ACTION)).toHaveStyle({ fontSize: 14, lineHeight: 20 });
    expect(screen.getByRole('button', { name: LONG_ACTION })).toBeOnTheScreen();
  });

  it('takes at most half the bar, so a long label wraps and the message keeps its place', async () => {
    await renderWithI18n(withAction(LONG_ACTION));
    expect(screen.getByTestId(`${ID}-action-box`)).toHaveStyle({ maxWidth: '50%' });
    expect(screen.getByText(LONG_ACTION)).toHaveStyle({ flexShrink: 1 });
    expect(screen.getByText(MESSAGE)).toHaveStyle({ flex: 1 });
  });

  it('shows a 2 dp inversePrimary focus ring while focused, and none otherwise', async () => {
    await renderWithI18n(withAction());
    expect(ring()).toBeNull();
    await fireEvent(screen.getByRole('button', { name: UNDO }), 'focus');
    expect(ring()).toHaveStyle({
      borderWidth: tokens.size.focusRing,
      borderColor: sys.inversePrimary,
      borderRadius: tokens.radius.full,
    });
    await fireEvent(screen.getByRole('button', { name: UNDO }), 'blur');
    expect(ring()).toBeNull();
  });

  it('hides the focus ring from the screen reader, on both platforms', async () => {
    await renderWithI18n(withAction());
    await fireEvent(screen.getByRole('button', { name: UNDO }), 'focus');
    expect(ring()?.props).toMatchObject(hiddenFromAccessibility);
  });
});

describe('AppSnackbar: how long it stays (07 §5.10; 05 §4.6)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('dismisses itself at 4 s, not before, without an action', async () => {
    const onDismiss = jest.fn();
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={onDismiss} />);
    await pass(3_999);
    expect(onDismiss).not.toHaveBeenCalled();
    await pass(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses itself at 10 s, not before, with an action', async () => {
    const onDismiss = jest.fn();
    await renderWithI18n(
      <AppSnackbar
        visible
        message={MESSAGE}
        action={{ label: UNDO, onPress: jest.fn() }}
        onDismiss={onDismiss}
      />,
    );
    await pass(9_999);
    expect(onDismiss).not.toHaveBeenCalled();
    await pass(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses itself at 10 s, not at 4 s, while a screen reader is on', async () => {
    screenReaderIs(true);
    const onDismiss = jest.fn();
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={onDismiss} />);
    await pass(9_999);
    expect(onDismiss).not.toHaveBeenCalled();
    await pass(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('keeps the 4 s when the OS gives no answer about the screen reader', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isScreenReaderEnabled')
      .mockRejectedValue(new Error('no answer'));
    const onDismiss = jest.fn();
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={onDismiss} />);
    await pass(3_999);
    expect(onDismiss).not.toHaveBeenCalled();
    await pass(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('takes 10 s from the moment a screen reader is turned on', async () => {
    const listen = listeners();
    const onDismiss = jest.fn();
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={onDismiss} />);
    await pass(2_000);
    await act(() => screenReaderListener(listen)(true));
    await pass(9_999);
    expect(onDismiss).not.toHaveBeenCalled();
    await pass(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('keeps a change heard before the first answer, which is older', async () => {
    let answer: (enabled: boolean) => void = () => undefined;
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockReturnValue(
      new Promise<boolean>((resolve) => {
        answer = resolve;
      }),
    );
    const listen = listeners();
    const onDismiss = jest.fn();
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={onDismiss} />);
    await act(() => screenReaderListener(listen)(true));
    await act(async () => {
      answer(false);
      await Promise.resolve();
    });
    await pass(9_999);
    expect(onDismiss).not.toHaveBeenCalled();
    await pass(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses once, even if the screen leaves it visible', async () => {
    const onDismiss = jest.fn();
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={onDismiss} />);
    await pass(30_000);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('never dismisses while it is not visible', async () => {
    const onDismiss = jest.fn();
    await renderWithI18n(<AppSnackbar visible={false} message={MESSAGE} onDismiss={onDismiss} />);
    await pass(30_000);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('calls nothing once its screen is gone', async () => {
    const onDismiss = jest.fn();
    const view = await renderWithI18n(
      <AppSnackbar visible message={MESSAGE} onDismiss={onDismiss} />,
    );
    await pass(3_000);
    await view.unmount();
    await pass(30_000);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('drops its timer when the screen hides it first', async () => {
    const dismissed = jest.fn();
    await renderWithI18n(<Host dismissed={dismissed} />);
    await pass(3_000);
    await fireEvent.press(screen.getByRole('button', { name: HIDE }));
    await pass(30_000);
    expect(dismissed).not.toHaveBeenCalled();
    expect(screen.queryByText(MESSAGE)).toBeNull();
  });

  it('shows again, and counts again, when it comes back while it still fades out', async () => {
    timedFades();
    const dismissed = jest.fn();
    await renderWithI18n(<Host dismissed={dismissed} />);
    await pass(1_000);
    await fireEvent.press(screen.getByRole('button', { name: HIDE }));
    await pass(100);
    await fireEvent.press(screen.getByRole('button', { name: SHOW }));
    await pass(1_000);
    expect(screen.getByText(MESSAGE)).toBeOnTheScreen();
    await pass(2_999);
    expect(dismissed).not.toHaveBeenCalled();
    await pass(1);
    expect(dismissed).toHaveBeenCalledTimes(1);
  });

  it('starts the count again at a new showing', async () => {
    const dismissed = jest.fn();
    await renderWithI18n(<Host dismissed={dismissed} />);
    await pass(3_000);
    await fireEvent.press(screen.getByRole('button', { name: HIDE }));
    await pass(2_000);
    await fireEvent.press(screen.getByRole('button', { name: SHOW }));
    await pass(3_999);
    expect(dismissed).not.toHaveBeenCalled();
    await pass(1);
    expect(dismissed).toHaveBeenCalledTimes(1);
  });

  it('keeps its count when the text changes while it shows', async () => {
    const dismissed = jest.fn();
    await renderWithI18n(<Host dismissed={dismissed} />);
    await pass(3_000);
    await fireEvent.press(screen.getByRole('button', { name: CHANGE }));
    expect(screen.getByText(CANCELLED)).toBeOnTheScreen();
    await pass(999);
    expect(dismissed).not.toHaveBeenCalled();
    await pass(1);
    expect(dismissed).toHaveBeenCalledTimes(1);
  });

  it('keeps its time when the screen renders again, and calls the newest onDismiss', async () => {
    const dismissed = jest.fn();
    await renderWithI18n(<Host dismissed={dismissed} />);
    await pass(3_000);
    await fireEvent.press(screen.getByRole('button', { name: RENDER }));
    await pass(999);
    expect(dismissed).not.toHaveBeenCalled();
    await pass(1);
    expect(dismissed.mock.calls).toEqual([[1]]);
  });
});

describe('AppSnackbar: announced politely, once per showing (07 §5.10; 05 §4.6, §14 4.1.3)', () => {
  let queued: jest.SpyInstance;
  let said: jest.SpyInstance;
  beforeEach(() => {
    // React Native's Jest preset already mocks them: clear the calls of the test before.
    queued = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    queued.mockClear();
    said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    said.mockClear();
  });

  it.each(['android', 'ios'] as const)(
    "switches Paper's live region off on %s: a text that changes would be read each time",
    async (os) => {
      jest.replaceProperty(Platform, 'OS', os);
      await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={jest.fn()} />);
      expect(screen.getByTestId(ID)).toHaveProp('accessibilityLiveRegion', 'none');
    },
  );

  it('announces itself on Android when it shows, once', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithI18n(<Host dismissed={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: RENDER }));
    expect(said.mock.calls).toEqual([[MESSAGE]]);
    expect(queued.mock.calls).toEqual([]);
  });

  it('announces a new showing on Android, never a text that changes while it shows', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithI18n(<Host dismissed={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: CHANGE }));
    expect(screen.getByText(CANCELLED)).toBeOnTheScreen();
    expect(said.mock.calls).toEqual([[MESSAGE]]);
    await fireEvent.press(screen.getByRole('button', { name: HIDE }));
    await fireEvent.press(screen.getByRole('button', { name: SHOW }));
    expect(said.mock.calls).toEqual([[MESSAGE], [CANCELLED]]);
  });

  it('is announced politely on iOS when it shows, once', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderWithI18n(<Host dismissed={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: RENDER }));
    expect(queued.mock.calls).toEqual([[MESSAGE, { queue: true }]]);
    expect(said.mock.calls).toEqual([]);
  });

  it('announces a new showing on iOS, never a text that changes while it shows', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderWithI18n(<Host dismissed={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: CHANGE }));
    expect(screen.getByText(CANCELLED)).toBeOnTheScreen();
    expect(queued.mock.calls).toEqual([[MESSAGE, { queue: true }]]);
    await fireEvent.press(screen.getByRole('button', { name: HIDE }));
    await fireEvent.press(screen.getByRole('button', { name: SHOW }));
    expect(queued.mock.calls).toEqual([
      [MESSAGE, { queue: true }],
      [CANCELLED, { queue: true }],
    ]);
  });

  it.each(['android', 'ios'] as const)(
    'announces nothing on %s while it is not visible',
    async (os) => {
      jest.replaceProperty(Platform, 'OS', os);
      await renderWithI18n(<AppSnackbar visible={false} message={MESSAGE} onDismiss={jest.fn()} />);
      expect(said.mock.calls).toEqual([]);
      expect(queued.mock.calls).toEqual([]);
    },
  );
});
