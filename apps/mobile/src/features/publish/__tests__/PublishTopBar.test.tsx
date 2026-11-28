// The publish steps' top bar (05 M16, S0-100; 07 §5.12 and S0-62): on Android Material's small bar, the back
// arrow at the start and the navy title after it; on the iPhone a round back button, the title centred in
// the label colour (S0-62: "titles are in Apple's label colour, not navy"), as the iOS publish boards draw
// it; the step count at the end on both.
import { tokens } from '@cousj/design-tokens';
import { icons } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { renderWithI18n } from '../../../test/render';
import { PublishTopBar } from '../components/PublishTopBar';

const { sys } = tokens.color;
const glyph = (name: keyof typeof icons) =>
  String.fromCodePoint(
    (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons[name].mdi ?? ''] ?? 0,
  );
const title = () => screen.getByRole('header', { name: 'Offer a ride' });

describe('PublishTopBar', () => {
  afterEach(() => jest.restoreAllMocks());

  it('goes back and shows the step count on both phones', async () => {
    const onBack = jest.fn();
    await renderWithI18n(<PublishTopBar step={2} onBack={onBack} />);
    expect(screen.getByText('2 of 3')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('on Android: the back arrow and the navy title at the start', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithI18n(<PublishTopBar step={1} onBack={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Back' })).toHaveTextContent(glyph('back'));
    expect(title()).toHaveStyle({ color: sys.primary });
    expect(title()).not.toHaveStyle({ textAlign: 'center' });
  });

  it('on the iPhone: a round back button and the title centred in the label colour', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderWithI18n(<PublishTopBar step={1} onBack={jest.fn()} />);
    expect(screen.getByTestId('publish-back-container')).toHaveStyle({
      backgroundColor: sys.surface,
      borderWidth: 1,
    });
    expect(title()).toHaveStyle({ color: sys.onSurface, textAlign: 'center' });
  });
});
