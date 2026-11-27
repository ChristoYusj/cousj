// AppSnackbar (07 §5.10, §11.3; 05 §4.6 `Toast`; S0-67): Paper's Snackbar in the inverse colours. The
// message is AppText and wraps; the action is our own 48 dp text button in place of Paper's Button; it stays
// 4 s, or 10 s with an action or while a screen reader is on; it is announced politely. Queried by role and
// name; the 48 dp target is checked on the styles; the times run on fake timers.
import { tokens } from '@cousj/design-tokens';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { AppButton } from './AppButton';
import { AppSnackbar } from './AppSnackbar';

const MESSAGE = 'Request sent';
const CANCELLED = 'Seat cancelled. Karim Haddad was notified.';
const PSEUDO = `[${CANCELLED}~~~~~~~~~~]`;
const UNDO = 'Undo';
const LONG_ACTION = 'Undo the request you have just sent to this driver';
const RENDER = 'Render again';
const HIDE = 'Hide';
const ID = 'app-snackbar';
const { sys } = tokens.color;

/** Lets the given time pass on the fake clock. */
const pass = (ms: number) => act(() => void jest.advanceTimersByTime(ms));

/** What the OS answers about the screen reader. RN's mock is spied on as it is, so each test sets it. */
const screenReaderIs = (enabled: boolean) =>
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(enabled);

beforeEach(() => screenReaderIs(false));

/** A screen around the snackbar: it renders again (a new onDismiss each time) or hides the snackbar. */
function Host({ dismissed }: { dismissed: (renders: number) => void }) {
  const [renders, setRenders] = useState(0);
  const [visible, setVisible] = useState(true);
  return (
    <>
      <AppButton label={RENDER} onPress={() => setRenders((count) => count + 1)} />
      <AppButton label={HIDE} onPress={() => setVisible(false)} />
      <AppSnackbar visible={visible} message={MESSAGE} onDismiss={() => dismissed(renders)} />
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

  it('is at least 48 dp high, as drawn', async () => {
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={jest.fn()} />);
    expect(screen.getByTestId(ID)).toHaveStyle({ minHeight: tokens.size.touchMin });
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
      jest.restoreAllMocks();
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

describe('AppSnackbar: the action (07 §5.10, §11.4)', () => {
  it('is a button named by its label, in inversePrimary', async () => {
    await renderWithI18n(
      <AppSnackbar
        visible
        message={MESSAGE}
        action={{ label: UNDO, onPress: jest.fn() }}
        onDismiss={jest.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: UNDO })).toBeEnabled();
    expect(screen.getByText(UNDO)).toHaveStyle({ color: sys.inversePrimary });
  });

  it('is at least 48 dp each way', async () => {
    await renderWithI18n(
      <AppSnackbar
        visible
        message={MESSAGE}
        action={{ label: UNDO, onPress: jest.fn() }}
        onDismiss={jest.fn()}
      />,
    );
    expectTouchTarget(screen.getByRole('button', { name: UNDO }));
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
    await renderWithI18n(
      <AppSnackbar
        visible
        message={MESSAGE}
        action={{ label: LONG_ACTION, onPress: jest.fn() }}
        onDismiss={jest.fn()}
      />,
    );
    expect(screen.getByText(LONG_ACTION).props.numberOfLines).toBeUndefined();
    expect(screen.getByText(LONG_ACTION).props.maxFontSizeMultiplier).toBeUndefined();
    expect(screen.getByText(LONG_ACTION)).toHaveStyle({ fontSize: 14, lineHeight: 20 });
    expect(screen.getByRole('button', { name: LONG_ACTION })).toBeOnTheScreen();
    jest.restoreAllMocks();
  });
});

describe('AppSnackbar: how long it stays (07 §5.10; 05 §4.6)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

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

  it('takes 10 s from the moment a screen reader is turned on', async () => {
    const listen: jest.SpyInstance = jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockImplementation(() => ({ remove: jest.fn() }) as never);
    // RN's mock is spied on as it is, so its calls from earlier tests are cleared.
    listen.mockClear();
    const onDismiss = jest.fn();
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={onDismiss} />);
    await pass(2_000);
    const calls = listen.mock.calls as [string, (enabled: boolean) => void][];
    const heard = calls.find(([event]) => event === 'screenReaderChanged');
    await act(() => heard?.[1](true));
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

  it('drops its timer when the screen hides it first', async () => {
    const dismissed = jest.fn();
    await renderWithI18n(<Host dismissed={dismissed} />);
    await pass(3_000);
    await fireEvent.press(screen.getByRole('button', { name: HIDE }));
    await pass(30_000);
    expect(dismissed).not.toHaveBeenCalled();
    expect(screen.queryByText(MESSAGE)).toBeNull();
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

describe('AppSnackbar: announced politely (07 §5.10; 05 §4.6, §14 4.1.3)', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    // React Native's Jest preset already mocks it: clear the calls of the test before.
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    announce.mockClear();
  });
  afterEach(() => jest.restoreAllMocks());

  it('is a polite live region on Android, not announced twice', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithI18n(<AppSnackbar visible message={MESSAGE} onDismiss={jest.fn()} />);
    expect(screen.getByTestId(ID)).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(announce.mock.calls).toEqual([]);
  });

  it('is announced politely on iOS when it shows, once', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderWithI18n(<Host dismissed={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: RENDER }));
    expect(announce.mock.calls).toEqual([[MESSAGE, { queue: true }]]);
  });

  it('announces nothing on iOS while it is not visible', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderWithI18n(<AppSnackbar visible={false} message={MESSAGE} onDismiss={jest.fn()} />);
    expect(announce.mock.calls).toEqual([]);
  });
});
