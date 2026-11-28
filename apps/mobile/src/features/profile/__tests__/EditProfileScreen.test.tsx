// M44, Edit profile (05 M44 as amended by S0-124 and S0-124b; the S11-Profile board; a11y annotations M44):
// "From your USJ account", the full name and the USJ e-mail, read-only with a lock; "Your rides · only you
// see these", the Home row. No role field and no Verified line (S0-19, S0-35).
import { icons } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n, spokenTexts } from '../../../test/render';
import { expectTouchTarget } from '../../../test/touch-target';
import { EditProfileScreen, type EditProfileScreenProps } from '../index';

const MAYA: EditProfileScreenProps = {
  fullName: 'Maya Khoury',
  email: 'maya.khoury@net.demo.usj.test',
  homeLabel: 'Jal el Dib, near Sagesse school',
  onEditHome: jest.fn(),
};

const LOCK = String.fromCodePoint(
  (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons.held.mdi] ?? 0,
);

describe('EditProfileScreen (M44)', () => {
  it('"From your USJ account": the full name and the USJ e-mail under their labels', async () => {
    await renderWithI18n(<EditProfileScreen {...MAYA} />);
    expect(screen.getByRole('header', { name: 'From your USJ account' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Full name, Maya Khoury')).toBeOnTheScreen();
    expect(screen.getByLabelText('USJ e-mail, maya.khoury@net.demo.usj.test')).toBeOnTheScreen();
  });

  it('the name and the e-mail are read-only: no input holds them', async () => {
    await renderWithI18n(<EditProfileScreen {...MAYA} />);
    expect(screen.getByText('Maya Khoury')).toBeOnTheScreen();
    expect(screen.getByText('maya.khoury@net.demo.usj.test')).toBeOnTheScreen();
    expect(screen.queryByDisplayValue('Maya Khoury')).toBeNull();
    expect(screen.queryByDisplayValue('maya.khoury@net.demo.usj.test')).toBeNull();
    expect(screen.queryByRole('button', { name: /Maya Khoury/u })).toBeNull();
  });

  it('draws a lock beside each read-only value, hidden from the screen reader', async () => {
    await renderWithI18n(<EditProfileScreen {...MAYA} />);
    expect(screen.getAllByText(LOCK, { includeHiddenElements: true })).toHaveLength(2);
    expect(screen.queryByText(LOCK)).toBeNull();
  });

  it('the Home row is a 48 dp button named with the place, and opens the pin', async () => {
    const onEditHome = jest.fn();
    await renderWithI18n(<EditProfileScreen {...MAYA} onEditHome={onEditHome} />);
    expect(
      screen.getByRole('header', { name: 'Your rides · only you see these' }),
    ).toBeOnTheScreen();
    const home = screen.getByRole('button', { name: 'Home, Jal el Dib, near Sagesse school' });
    expectTouchTarget(home);
    await fireEvent.press(home);
    expect(onEditHome).toHaveBeenCalledTimes(1);
  });

  it('with no home set, the row is named "Home" alone', async () => {
    await renderWithI18n(<EditProfileScreen {...MAYA} homeLabel={null} />);
    expect(screen.getByRole('button', { name: 'Home' })).toBeOnTheScreen();
  });

  it('reads in the annotated order, with no role field and no Verified line', async () => {
    await renderWithI18n(<EditProfileScreen {...MAYA} />);
    expect(spokenTexts()).toEqual([
      'From your USJ account',
      'Full name',
      'Maya Khoury',
      'USJ e-mail',
      'maya.khoury@net.demo.usj.test',
      'Your rides · only you see these',
      'Home',
      'Jal el Dib, near Sagesse school',
    ]);
  });

  it('shows no hard-coded text under the pseudo-locale (05 §13.2)', async () => {
    await renderWithI18n(<EditProfileScreen {...MAYA} />, { pseudo: true });
    const data = new Set([MAYA.fullName, MAYA.email, MAYA.homeLabel]);
    const texts = spokenTexts();
    expect(texts.length).toBeGreaterThanOrEqual(8);
    for (const text of texts) {
      expect(data.has(text) || /^\[[^A-Za-z]*\]$/u.test(text)).toBe(true);
    }
  });
});
