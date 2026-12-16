// M11 Home at rest (05 M11, S0-84, S0-85; B30): the Where to? card opens M22 ('/find') and Offer a ride opens
// the publish flow ('/publish', which sends a member who has not attested to M08 itself). The map, the next ride
// and what needs attention come later (B14b; get_home).
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n } from '../../../test/render';
import { HomeScreen } from '../screens/HomeScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

describe('HomeScreen (M11)', () => {
  beforeEach(() => mockPush.mockReset());

  it('opens Where to? (M22)', async () => {
    await renderWithI18n(<HomeScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Where to?' }));
    expect(mockPush.mock.calls).toEqual([['/find']]);
  });

  it('opens the publish flow from Offer a ride', async () => {
    await renderWithI18n(<HomeScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Offer a ride' }));
    expect(mockPush.mock.calls).toEqual([['/publish']]);
  });

  it('does not group the card into one screen-reader element when the sheet is closed', async () => {
    await renderWithI18n(<HomeScreen />);
    expect(screen.getByTestId('home').props.accessible).not.toBe(true);
  });

  it('shows no member role and no other member', async () => {
    await renderWithI18n(<HomeScreen />);
    expect(screen.queryByText(/student|teacher|staff/i)).toBeNull();
  });
});
