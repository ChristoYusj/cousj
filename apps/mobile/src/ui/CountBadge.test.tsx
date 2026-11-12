// CountBadge (07 §5.7, §11.3, S0-62): Paper's Badge with the number in the chip role, "9+" at most; red
// (error with onError numbers, 16 dp on Android and 18 pt on iOS) or the navy tint of a card.
import { tokens } from '@cousj/design-tokens';
import { isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import * as ReactNative from 'react-native';
import { Platform, StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { renderWithI18n } from '../test/render';
import { CountBadge } from './CountBadge';

const { sys } = tokens.color;
const NAME = '3 new requests';

describe('CountBadge (07 §5.7)', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    [1, '1'],
    [3, '3'],
    [9, '9'],
    [10, '9+'],
    [12, '9+'],
  ])('shows %d as %p', async (count, shown) => {
    await renderWithI18n(<CountBadge count={count} accessibilityLabel={NAME} />);
    expect(screen.getByText(shown)).toBeOnTheScreen();
  });

  it('shows nothing at 0', async () => {
    await renderWithI18n(<CountBadge count={0} accessibilityLabel={NAME} testID="badge" />);
    expect(screen.queryByTestId('badge', { includeHiddenElements: true })).toBeNull();
  });

  it('is read by its name when it has one', async () => {
    await renderWithI18n(<CountBadge count={3} accessibilityLabel={NAME} />);
    expect(screen.getByLabelText(NAME)).toHaveTextContent('3');
  });

  it('without a name it is hidden: the tab or the bell reads the count', async () => {
    await renderWithI18n(<CountBadge count={3} testID="badge" />);
    expect(
      isHiddenFromAccessibility(screen.getByTestId('badge', { includeHiddenElements: true })),
    ).toBe(true);
  });

  it('red: error with onError numbers in the chip role, 18 pt on iOS', async () => {
    await renderWithI18n(<CountBadge count={3} accessibilityLabel={NAME} />);
    expect(screen.getByText('3')).toHaveStyle({
      backgroundColor: sys.error,
      color: sys.onError,
      minHeight: 18,
      fontSize: tokens.font.role.chip.ios.fontSize,
      fontWeight: tokens.font.role.chip.ios.fontWeight,
    });
  });

  it('red on Android: 16 dp, the chip role of Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithI18n(<CountBadge count={3} accessibilityLabel={NAME} />);
    expect(screen.getByText('3')).toHaveStyle({
      minHeight: 16,
      fontSize: tokens.font.role.chip.android.fontSize,
      fontWeight: tokens.font.role.chip.android.fontWeight,
    });
  });

  // Pass 2 (Thu 12 Nov 2026): was "keeps Paper's line height, which centres the number, not the chip
  // role's"; Paper's line height (size / fontScale) clips the number above 100 % text, so the chip role's
  // line height is centred by padding instead.
  it("centres the number: the chip role's line height, padded to the badge's size", async () => {
    await renderWithI18n(<CountBadge count={3} accessibilityLabel={NAME} />);
    const style = screen.getByText('3').props.style as StyleProp<TextStyle>;
    const { lineHeight, paddingVertical } = StyleSheet.flatten(style);
    const line = tokens.font.role.chip.ios.lineHeight;
    expect(lineHeight).toBe(line);
    expect(paddingVertical).toBe((tokens.size.countBadge.ios - line) / 2);
  });

  it.each(['ios', 'android'] as const)(
    'red on %s: its min-height is the size.countBadge token (tokens v1.12, B05b decision 4)',
    async (os) => {
      jest.replaceProperty(Platform, 'OS', os);
      expect(tokens.size.countBadge).toEqual({ android: 16, ios: 18 });
      await renderWithI18n(<CountBadge count={3} accessibilityLabel={NAME} />);
      expect(screen.getByText('3')).toHaveStyle({ minHeight: tokens.size.countBadge[os] });
    },
  );

  it('on a card: the count with its words in the navy tint (07 §5.5, §5.7)', async () => {
    await renderWithI18n(<CountBadge count={3} variant="card" accessibilityLabel={NAME} />);
    expect(screen.getByText('3 requests')).toHaveStyle({
      backgroundColor: sys.primaryContainer,
      color: sys.onPrimaryContainer,
    });
  });

  it('on a card: the chip role, at the badges’ height (size.badgeHeight)', async () => {
    await renderWithI18n(<CountBadge count={3} variant="card" />);
    expect(screen.getByText('3 requests')).toHaveStyle({
      minHeight: tokens.size.badgeHeight,
      fontSize: tokens.font.role.chip.ios.fontSize,
      fontWeight: tokens.font.role.chip.ios.fontWeight,
    });
  });

  it.each([
    [1, '1 request'],
    [9, '9 requests'],
    [12, '12 requests'],
  ])('on a card shows %d as %p: plural words, no "9+"', async (count, shown) => {
    await renderWithI18n(<CountBadge count={count} variant="card" />);
    expect(screen.getByText(shown)).toBeOnTheScreen();
    expect(screen.queryByText('9+')).toBeNull();
  });

  it('on a card without a name it is read by its words, not hidden', async () => {
    await renderWithI18n(<CountBadge count={3} variant="card" testID="badge" />);
    const badge = screen.getByTestId('badge');
    expect(isHiddenFromAccessibility(badge)).toBe(false);
    expect(screen.getByLabelText('3 requests')).toBeOnTheScreen();
  });

  it('on a card shows nothing at 0', async () => {
    await renderWithI18n(<CountBadge count={0} variant="card" testID="badge" />);
    expect(screen.queryByTestId('badge', { includeHiddenElements: true })).toBeNull();
  });

  describe('at 200 % text (07 §3.3: scaling on; §5.7: min-height that grows with the text)', () => {
    const atScale = (fontScale: number) => {
      const window = { width: 320, height: 640, scale: 2, fontScale };
      jest.spyOn(ReactNative, 'useWindowDimensions').mockReturnValue(window);
    };
    const flat = (text: string) =>
      StyleSheet.flatten(screen.getByText(text).props.style as StyleProp<TextStyle>);

    it.each(['ios', 'android'] as const)(
      'red on %s: no fixed height, a min-height of size.countBadge, the chip role line height',
      async (os) => {
        jest.replaceProperty(Platform, 'OS', os);
        atScale(2);
        await renderWithI18n(<CountBadge count={3} accessibilityLabel={NAME} />);
        const style = flat('3');
        expect(style.height).toBeUndefined();
        expect(style.minHeight).toBe(tokens.size.countBadge[os]);
        expect(style.lineHeight).toBe(tokens.font.role.chip[os].lineHeight);
        expect(screen.getByText('3').props.numberOfLines).not.toBe(1);
      },
    );

    it.each(['ios', 'android'] as const)(
      'on a card on %s: no fixed height, a min-height of size.badgeHeight, the chip role line height',
      async (os) => {
        jest.replaceProperty(Platform, 'OS', os);
        atScale(2);
        await renderWithI18n(<CountBadge count={3} variant="card" />);
        const style = flat('3 requests');
        expect(style.height).toBeUndefined();
        expect(style.minHeight).toBe(tokens.size.badgeHeight);
        expect(style.lineHeight).toBe(tokens.font.role.chip[os].lineHeight);
        expect(screen.getByText('3 requests').props.numberOfLines).not.toBe(1);
      },
    );

    it('on iOS both variants grow with Dynamic Type: the chip role’s ramp', async () => {
      await renderWithI18n(
        <>
          <CountBadge count={3} accessibilityLabel={NAME} />
          <CountBadge count={4} variant="card" />
        </>,
      );
      const ramp = tokens.font.role.chip.ios.dynamicTypeRamp;
      expect(screen.getByText('3').props.dynamicTypeRamp).toBe(ramp);
      expect(screen.getByText('4 requests').props.dynamicTypeRamp).toBe(ramp);
    });
  });
});
