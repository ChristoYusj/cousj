// M10 "Update required / maintenance" (05 §5 M10, S0-82; the S4-Blocked boards): both states keep the
// splash: a white screen, USJ's full logo in the middle, the sentence under it, then Update or Try again,
// a 48 dp button at full width, 32 dp from each side. Emergency (X5) is an extra behind its flag and is not
// drawn here. A pure screen: the actions are props. Test IDs are 05 §4.8's `update.<element>`.
import { tokens } from '@cousj/design-tokens';
import { fireEvent, isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type ImageStyle, StyleSheet, type ViewStyle } from 'react-native';
import { glyphOf } from '../../../test/glyph';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import { expectTouchTarget, touchTarget } from '../../../test/touch-target';
import { UpdateRequiredScreen } from '../screens/UpdateRequiredScreen';

const { sys } = tokens.color;
const UPDATE_LINE = 'Update CoUSJ to continue.';
const UPDATE = 'Update';
const MAINTENANCE_LINE = 'CoUSJ is under maintenance until 06:00.';
const RETRY = 'Try again';

const LOGO_FILE = join(__dirname, '../../../../assets/brand/splash-usj.png');
/** A PNG's own width and height, read from its IHDR header. */
const pngSize = (file: string): [number, number] => {
  const bytes = readFileSync(file);
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
};

const button = (name: string) => screen.getByRole('button', { name });
/** The words on screen, without the icon font's glyphs (private-use characters). */
const words = () => visibleTexts().filter((text) => !/^\p{Co}+$/u.test(text));

/** The button as the boards draw it: filled navy, 48 dp high, across the page's width. */
function expectBoardButton(name: string) {
  expect(button(name).parent).toHaveStyle({ backgroundColor: sys.primary });
  expect(touchTarget(button(name)).height).toBe(tokens.size.buttonMd);
  expectTouchTarget(button(name));
  // The screen's own wrapper stretches the button: AppButton's md size does not.
  expect(screen.getByTestId('update.actionBox')).toHaveStyle({ alignSelf: 'stretch' });
  expect(screen.getAllByRole('button')).toHaveLength(1);
}

describe('UpdateRequiredScreen: M10 keeps the splash (S0-82)', () => {
  it('is a white screen with the USJ logo, 160 wide, not read by the screen reader', async () => {
    await renderWithI18n(<UpdateRequiredScreen kind="update" onUpdate={jest.fn()} />);
    const page = screen.getByTestId('update.page');
    expect(page).toHaveStyle({ flex: 1, backgroundColor: sys.surface });
    // It scrolls when a large text does not fit, and stays centred when it does; 32 dp at the sides.
    expect(page.type).toBe('RCTScrollView');
    expect(StyleSheet.flatten(page.props.contentContainerStyle as ViewStyle)).toMatchObject({
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.space['7'],
    });
    expect(tokens.space['7']).toBe(32);
    const logo = screen.getByTestId('update.logo', { includeHiddenElements: true });
    // React Native's Image puts the picture's own size under the style ([{ width, height } of the source,
    // style]); Yoga then lets an aspectRatio derive the width from that 408 height, which drew the logo
    // 1024 wide on the device. So the drawn box is the merged style, and it must pin both sides.
    const [pictureWidth, pictureHeight] = pngSize(LOGO_FILE);
    expect([pictureWidth, pictureHeight]).toEqual([1024, 408]);
    const drawn = StyleSheet.flatten([
      { width: pictureWidth, height: pictureHeight },
      logo.props.style as ImageStyle,
    ]);
    expect(drawn.aspectRatio).toBeUndefined();
    expect(drawn).toMatchObject({ width: 160, height: (160 * pictureHeight) / pictureWidth });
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
    expectBoardButton(UPDATE);
    expect(screen.getByTestId('update.action-icon')).toHaveTextContent(download);
    await fireEvent.press(button(UPDATE));
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('maintenance: the sentence with its time, then Try again with the refresh icon, which calls onRetry', async () => {
    const onRetry = jest.fn();
    const refresh = await glyphOf('refresh');
    await renderWithI18n(
      <UpdateRequiredScreen kind="maintenance" until="06:00" onRetry={onRetry} />,
    );
    expect(words()).toEqual([MAINTENANCE_LINE, RETRY]);
    expectBoardButton(RETRY);
    expect(screen.getByTestId('update.action-icon')).toHaveTextContent(refresh);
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
