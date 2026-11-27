// M10 "Update required / maintenance" (05 §5 M10, S0-82): both states keep the splash: a white screen,
// USJ's full logo in the middle, the sentence under it, then Update or Try again at full width. Emergency
// (X5) is an extra behind its flag and is not drawn here. A pure screen: the actions are props.
import { tokens } from '@cousj/design-tokens';
import { fireEvent, isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import { glyphOf } from '../../../test/glyph';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import { expectTouchTarget } from '../../../test/touch-target';
import { UpdateRequiredScreen } from '../screens/UpdateRequiredScreen';

const { sys } = tokens.color;
const UPDATE_LINE = 'Update CoUSJ to continue.';
const UPDATE = 'Update';
const MAINTENANCE_LINE = 'CoUSJ is under maintenance until 06:00.';
const RETRY = 'Try again';

const button = (name: string) => screen.getByRole('button', { name });
/** The words on screen, without the icon font's glyphs (private-use characters). */
const words = () => visibleTexts().filter((text) => !/^\p{Co}+$/u.test(text));

describe('UpdateRequiredScreen: M10 keeps the splash (S0-82)', () => {
  it('is a white screen with the USJ logo, 160 wide, not read by the screen reader', async () => {
    await renderWithI18n(<UpdateRequiredScreen kind="update" onUpdate={jest.fn()} />);
    const page = screen.getByTestId('update-required');
    expect(page).toHaveStyle({ flex: 1, backgroundColor: sys.surface });
    // It scrolls when a large text does not fit, and stays centred when it does.
    expect(page.type).toBe('RCTScrollView');
    expect(StyleSheet.flatten(page.props.contentContainerStyle as ViewStyle)).toMatchObject({
      flexGrow: 1,
      justifyContent: 'center',
    });
    const logo = screen.getByTestId('update-required-logo', { includeHiddenElements: true });
    expect(logo).toHaveStyle({ width: 160, aspectRatio: 1024 / 408 });
    expect(logo.props.resizeMode).toBe('contain');
    expect(isHiddenFromAccessibility(logo)).toBe(true);
  });

  it('update: the sentence in ink, then a filled Update with its icon, which calls onUpdate', async () => {
    const onUpdate = jest.fn();
    const download = await glyphOf('export');
    await renderWithI18n(<UpdateRequiredScreen kind="update" onUpdate={onUpdate} />);
    expect(words()).toEqual([UPDATE_LINE, UPDATE]);
    expect(screen.getByText(UPDATE_LINE)).toHaveStyle({
      fontSize: tokens.font.role.body.ios.fontSize,
      color: sys.onSurface,
      textAlign: 'center',
    });
    expect(button(UPDATE).parent).toHaveStyle({ backgroundColor: sys.primary });
    expect(screen.getByTestId('update-required-action-box')).toHaveStyle({ alignSelf: 'stretch' });
    expect(screen.getByTestId('update-required-action-icon')).toHaveTextContent(download);
    expectTouchTarget(button(UPDATE));
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await fireEvent.press(button(UPDATE));
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('maintenance: the sentence with its time, then a filled Try again, which calls onRetry', async () => {
    const onRetry = jest.fn();
    await renderWithI18n(
      <UpdateRequiredScreen kind="maintenance" until="06:00" onRetry={onRetry} />,
    );
    expect(words()).toEqual([MAINTENANCE_LINE, RETRY]);
    expect(button(RETRY).parent).toHaveStyle({ backgroundColor: sys.primary });
    expect(screen.getByTestId('update-required-action-box')).toHaveStyle({ alignSelf: 'stretch' });
    expectTouchTarget(button(RETRY));
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await fireEvent.press(button(RETRY));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('maintenance, while retrying: Try again is busy and disabled and ignores a press', async () => {
    const onRetry = jest.fn();
    await renderWithI18n(
      <UpdateRequiredScreen kind="maintenance" until="06:00" onRetry={onRetry} retrying />,
    );
    expect(button(RETRY)).toBeBusy();
    expect(button(RETRY)).toBeDisabled();
    await fireEvent.press(button(RETRY));
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('shows no hard-coded text under the pseudo-locale (05 §13.2)', async () => {
    await renderWithI18n(
      <UpdateRequiredScreen kind="maintenance" until="06:00" onRetry={jest.fn()} />,
      { pseudo: true },
    );
    expect(words()).toHaveLength(2);
    for (const text of words()) expect(text).toMatch(/^\[[^A-Za-z]*\]$/);
  });
});
