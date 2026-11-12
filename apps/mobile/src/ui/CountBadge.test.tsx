// CountBadge (07 §5.7, §11.3, S0-62): Paper's Badge with the number in the chip role, "9+" at most; red
// (error with onError numbers, 16 dp on Android and 18 pt on iOS) or the navy tint of a card.
import { tokens } from '@cousj/design-tokens';
import { isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { Platform, StyleSheet } from 'react-native';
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
      height: 18,
      fontSize: tokens.font.role.chip.ios.fontSize,
      fontWeight: tokens.font.role.chip.ios.fontWeight,
    });
  });

  it('red on Android: 16 dp, the chip role of Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithI18n(<CountBadge count={3} accessibilityLabel={NAME} />);
    expect(screen.getByText('3')).toHaveStyle({
      height: 16,
      fontSize: tokens.font.role.chip.android.fontSize,
      fontWeight: tokens.font.role.chip.android.fontWeight,
    });
  });

  it("keeps Paper's line height, which centres the number, not the chip role's", async () => {
    await renderWithI18n(<CountBadge count={3} accessibilityLabel={NAME} />);
    const { lineHeight } = StyleSheet.flatten(screen.getByText('3').props.style);
    expect(lineHeight).toBeDefined();
    expect(lineHeight).not.toBe(tokens.font.role.chip.ios.lineHeight);
  });

  it('on a card: the navy tint', async () => {
    await renderWithI18n(<CountBadge count={3} variant="card" accessibilityLabel={NAME} />);
    expect(screen.getByText('3')).toHaveStyle({
      backgroundColor: sys.primaryContainer,
      color: sys.onPrimaryContainer,
    });
  });
});
