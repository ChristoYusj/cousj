// AppIcon: a semantic name of packages/design-tokens/icons.ts, never a glyph name (07 §4). Sizes 18, 24
// and 32; onSurfaceVariant by default; hidden from the screen reader beside a text label.
import { icons } from '@cousj/design-tokens/icons';
import { tokens } from '@cousj/design-tokens';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { I18nManager } from 'react-native';
import { renderWithI18n } from '../test/render';
import { AppIcon } from './AppIcon';

const ID = 'icon';
const LABEL = 'Offline';

/** The character MaterialCommunityIcons draws for a glyph name. */
function glyph(name: string): string {
  const code = (MaterialCommunityIcons.glyphMap as Record<string, number>)[name];
  if (code === undefined) throw new Error(`no MDI glyph ${name}`);
  return String.fromCodePoint(code);
}

describe('AppIcon (07 §4)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('draws the MDI glyph of a semantic name', async () => {
    await renderWithI18n(<AppIcon name="tab.home" testID={ID} />);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).toHaveTextContent(
      glyph(icons['tab.home'].mdi),
    );
  });

  it('draws the selected glyph when selected (tab bar, stars)', async () => {
    await renderWithI18n(<AppIcon name="tab.home" selected testID={ID} />);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).toHaveTextContent(
      glyph(icons['tab.home'].mdiSelected),
    );
  });

  it('keeps the one glyph when a name has no selected form', async () => {
    await renderWithI18n(<AppIcon name="offline" selected testID={ID} />);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).toHaveTextContent(
      glyph(icons.offline.mdi),
    );
  });

  it('is 24 and onSurfaceVariant by default', async () => {
    await renderWithI18n(<AppIcon name="offline" testID={ID} />);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).toHaveStyle({
      fontSize: tokens.size.iconMd,
      color: tokens.color.sys.onSurfaceVariant,
    });
  });

  it.each([
    ['sm', tokens.size.iconSm],
    ['md', tokens.size.iconMd],
    ['lg', tokens.size.iconLg],
  ] as const)('is %s: %i dp', async (size, dp) => {
    await renderWithI18n(<AppIcon name="offline" size={size} testID={ID} />);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).toHaveStyle({ fontSize: dp });
  });

  it('takes a theme colour by its name, never a literal', async () => {
    await renderWithI18n(<AppIcon name="verified" color="success" testID={ID} />);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).toHaveStyle({
      color: tokens.color.ext.success,
    });
  });

  it('is hidden from the accessibility tree when decorative (beside a text label)', async () => {
    await renderWithI18n(<AppIcon name="offline" testID={ID} />);
    expect(isHiddenFromAccessibility(screen.getByTestId(ID, { includeHiddenElements: true }))).toBe(
      true,
    );
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('is an image with its name when it stands alone with a label', async () => {
    await renderWithI18n(<AppIcon name="offline" accessibilityLabel={LABEL} />);
    expect(screen.getByRole('image', { name: LABEL })).toBeOnTheScreen();
  });

  it('mirrors a direction glyph in a right-to-left layout, and only one marked so', async () => {
    jest.replaceProperty(I18nManager, 'isRTL', true);
    await renderWithI18n(
      <>
        <AppIcon name="back" testID="back" />
        <AppIcon name="offline" testID="offline" />
      </>,
    );
    expect(screen.getByTestId('back', { includeHiddenElements: true })).toHaveStyle({
      transform: [{ scaleX: -1 }],
    });
    expect(screen.getByTestId('offline', { includeHiddenElements: true })).not.toHaveStyle({
      transform: [{ scaleX: -1 }],
    });
  });

  it('does not mirror in a left-to-right layout', async () => {
    await renderWithI18n(<AppIcon name="back" testID={ID} />);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).not.toHaveStyle({
      transform: [{ scaleX: -1 }],
    });
  });
});
