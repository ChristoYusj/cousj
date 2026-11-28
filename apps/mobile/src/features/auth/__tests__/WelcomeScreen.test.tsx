// M02, the sign-in page (05 M02 as amended by S0-73, S0-74, S0-75, S0-76), and M03's "Signing you in…"
// screen (S0-73), as pure screens: each state draws what the boards draw, by role and name; the sign-in
// button is the one way in; every word is the catalogue's; USJ membership is plain text, never a badge.
import { fireEvent, screen } from '@testing-library/react-native';
import { TextInput } from 'react-native';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import { expectTouchTarget } from '../../../test/touch-target';
import { SigningInScreen } from '../screens/SigningInScreen';
import { WelcomeScreen, welcomeStateFor, type WelcomeState } from '../screens/WelcomeScreen';

const BUTTON = 'Sign in with your USJ account';

async function draw(state: WelcomeState) {
  const onSignIn = jest.fn();
  await renderWithI18n(<WelcomeScreen state={state} onSignIn={onSignIn} />);
  return onSignIn;
}

const button = () => screen.getByRole('button', { name: BUTTON });

describe('WelcomeScreen (M02)', () => {
  it('ready: the logo, the headline, the button that opens the browser and the members line, in that order', async () => {
    const onSignIn = await draw({ kind: 'ready' });
    expect(
      screen.getByRole('image', { name: 'Université Saint-Joseph de Beyrouth' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('header', { name: 'Carpool with the USJ community' }),
    ).toBeOnTheScreen();
    expect(button()).toBeEnabled();
    expect(button().props.accessibilityHint).toBe('Opens your browser');
    expectTouchTarget(button());
    expect(visibleTexts()).toEqual([
      'Carpool with the USJ community',
      BUTTON,
      'Only USJ members can see and offer rides.',
    ]);
    fireEvent.press(button());
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('busy: the button is busy and ignores a second tap', async () => {
    const onSignIn = await draw({ kind: 'busy' });
    expect(button()).toBeBusy();
    expect(button()).toBeDisabled();
    fireEvent.press(button());
    expect(onSignIn).not.toHaveBeenCalled();
  });

  it.each([
    ['cancelled', 'Sign-in was cancelled. You can try again.'],
    ['sessionExpired', 'Your session ended. Please sign in again.'],
  ] as const)(
    '%s: a grey line takes the members line’s place, with no error box',
    async (notice, line) => {
      await draw({ kind: 'ready', notice });
      expect(visibleTexts()).toEqual(['Carpool with the USJ community', BUTTON, line]);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(button()).toBeEnabled();
    },
  );

  it('refused: the red box between the headline and the button says only the one generic line', async () => {
    const onSignIn = await draw({ kind: 'refused' });
    expect(visibleTexts()).toEqual([
      'Carpool with the USJ community',
      "This account can't use CoUSJ.",
      BUTTON,
      'Only USJ members can see and offer rides.',
    ]);
    expect(screen.getByTestId('welcome.message')).toHaveStyle({ borderBottomWidth: 0 });
    fireEvent.press(button());
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('offline: the neutral strip, the button greyed, and the reason under it', async () => {
    const onSignIn = await draw({ kind: 'offline' });
    expect(visibleTexts()).toEqual([
      'Carpool with the USJ community',
      "You're offline.",
      BUTTON,
      'Sign-in needs an internet connection.',
    ]);
    expect(button()).toBeDisabled();
    fireEvent.press(button());
    expect(onSignIn).not.toHaveBeenCalled();
  });

  it('error: the error state with its mapped message, and Try again starts the sign-in again', async () => {
    const onSignIn = await draw({
      kind: 'error',
      message: { key: 'errors.network', params: {} },
    });
    expect(screen.getByText('No connection. Check your network and try again.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: BUTTON })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('never shows a badge, a role, a field or the word "students"', async () => {
    for (const state of [{ kind: 'ready' }, { kind: 'refused' }, { kind: 'offline' }] as const) {
      await draw(state);
      expect(screen.queryByRole('text', { name: /verified/i })).toBeNull();
      expect(screen.UNSAFE_queryAllByType(TextInput)).toHaveLength(0);
      expect(visibleTexts().join(' ')).not.toMatch(/student/i);
      screen.unmount();
    }
  });
});

describe('welcomeStateFor (what a failed sign-in shows on M02)', () => {
  it.each([
    ['auth.cancelled', { kind: 'ready', notice: 'cancelled' }],
    ['auth.session_expired', { kind: 'ready', notice: 'sessionExpired' }],
    ['not_eligible', { kind: 'refused' }],
    ['network', { kind: 'error', message: { key: 'errors.network', params: {} } }],
    ['unknown', { kind: 'error', message: { key: 'errors.unknown', params: { ref: 'R-1' } } }],
  ] as const)('%s', (code, state) => {
    expect(welcomeStateFor({ code }, 'R-1')).toEqual(state);
  });
});

describe('SigningInScreen (M03, S0-73)', () => {
  it("shows USJ's logo, the small spinner and the one line, with no button", async () => {
    await renderWithI18n(<SigningInScreen />);
    expect(
      screen.getByRole('image', { name: 'Université Saint-Joseph de Beyrouth' }),
    ).toBeOnTheScreen();
    expect(visibleTexts()).toEqual(['Signing you in…']);
    expect(screen.getByTestId('app-progress')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
