// M58's route (05 §3.2 `(account)/privacy/index`; B43, the small privacy page): the rows open 05 §3.2's paths,
// "What CoUSJ keeps about you" its list, the notice M66 (`/legal/privacy_notice`), and Consents, Download my
// data and Delete my account their pages (M59 to M61, built with the rest of B43; M68 until then, as M09's
// rows do). The contact row opens the mail app at `support.contact_email`, read from get_public_config, and
// shows only once an address is known. The address is fictitious.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { renderWithI18n } from '../../../test/render';
import { PrivacyCentreRoute } from '../screens/PrivacyCentreRoute';

type Answer = { data: unknown; error: unknown };
// Set by beforeEach: get_public_config's answer.
let mockAnswer: () => Promise<Answer>;
jest.mock('../../../lib/supabase', () => ({
  getSupabase: () => ({ rpc: () => ({ abortSignal: () => mockAnswer() }) }),
}));

const mockPush = jest.fn<undefined, [string]>();
const mockBack = jest.fn();
const mockReplace = jest.fn<undefined, [string]>();
let mockCanGoBack = true;
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: mockReplace,
    canGoBack: () => mockCanGoBack,
  }),
}));

// get_public_config's public rows (B03b), the contact among them.
const config = (email: string) => ({
  'auth.provider': 'keycloak',
  'app.min_version': { android: '1.0.0', ios: '1.0.0' },
  'app.maintenance': false,
  'support.contact_email': email,
});
const CONTACT = 'Contact the data-protection contact';

beforeEach(() => {
  mockPush.mockClear();
  mockBack.mockClear();
  mockReplace.mockClear();
  mockCanGoBack = true;
  mockAnswer = () => Promise.resolve({ data: config('privacy@demo.usj.test'), error: null });
});

describe('PrivacyCentreRoute (M58 wired)', () => {
  it.each([
    ['What CoUSJ keeps about you', '/privacy/what-we-keep'],
    ['Consents', '/privacy/consents'],
    ['Download my data', '/privacy/export'],
    ['Privacy notice', '/legal/privacy_notice'],
    ['Delete my account', '/privacy/delete'],
  ])('"%s" opens %s', async (name, path) => {
    await renderWithI18n(<PrivacyCentreRoute />);
    await fireEvent.press(screen.getByRole('button', { name }));
    expect(mockPush).toHaveBeenCalledWith(path);
  });

  it('the contact row opens the mail app at the configured address', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await renderWithI18n(<PrivacyCentreRoute />);
    await fireEvent.press(await screen.findByRole('button', { name: CONTACT }));
    expect(open).toHaveBeenCalledWith('mailto:privacy@demo.usj.test');
    open.mockRestore();
  });

  it('has no contact row while the address is read, nor when the config holds none', async () => {
    let answer: (value: Answer) => void = () => undefined;
    mockAnswer = () =>
      new Promise<Answer>((resolve) => {
        answer = resolve;
      });
    await renderWithI18n(<PrivacyCentreRoute />);
    expect(screen.queryByRole('button', { name: CONTACT })).toBeNull();
    expect(screen.getByRole('button', { name: 'Consents' })).toBeOnTheScreen();
    await act(async () => {
      answer({ data: config(''), error: null });
      await Promise.resolve();
    });
    expect(screen.queryByRole('button', { name: CONTACT })).toBeNull();
  });

  it('a failed read leaves the page without the contact row, the other rows working', async () => {
    mockAnswer = () => Promise.reject(new Error('Network request failed'));
    await renderWithI18n(<PrivacyCentreRoute />);
    await waitFor(() => expect(screen.queryByRole('button', { name: CONTACT })).toBeNull());
    await fireEvent.press(screen.getByRole('button', { name: 'Consents' }));
    expect(mockPush).toHaveBeenCalledWith('/privacy/consents');
  });

  it('Back goes back, or to the index when the page was opened first', async () => {
    await renderWithI18n(<PrivacyCentreRoute />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
    mockCanGoBack = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
});
