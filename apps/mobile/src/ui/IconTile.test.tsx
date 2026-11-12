// IconTile: the navy glyph on the white tile of quick actions, list leads and empty states (07 §4, S0-52;
// §5.11): 48 dp, radius 14, lifted by elevation.tile; Paper's Surface at elevation 1 on Android, the two
// drawn shadows on iOS. It sits beside a label, so the screen reader skips it.
import { icons } from '@cousj/design-tokens/icons';
import { tokens } from '@cousj/design-tokens';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { renderWithI18n } from '../test/render';
import { IconTile } from './IconTile';

const ID = 'tile';
const SHADOWS = tokens.elevation.tile.map((shadow) => ({
  offsetX: shadow.offsetX,
  offsetY: shadow.offsetY,
  blurRadius: shadow.blur,
  spreadDistance: shadow.spread,
  color: shadow.color,
}));

describe('IconTile (07 §4)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is a 48 dp white tile with radius 14', async () => {
    await renderWithI18n(<IconTile name="action.find" testID={ID} />);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).toHaveStyle({
      width: tokens.size.iconTile,
      height: tokens.size.iconTile,
      borderRadius: tokens.radius.tile,
      backgroundColor: tokens.color.ext.iconTile,
    });
  });

  it('in a list row is 44 dp, the same radius (07 §3.4, §4; B05b part 4)', async () => {
    await renderWithI18n(<IconTile name="seats" inRow testID={ID} />);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).toHaveStyle({
      width: 44,
      height: 44,
      borderRadius: tokens.radius.tile,
    });
  });

  it('in a list row takes its size from size.iconTileRow (tokens v1.12, B05b decision 4)', async () => {
    await renderWithI18n(<IconTile name="seats" inRow testID={ID} />);
    expect(tokens.size.iconTileRow).toBe(44);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).toHaveStyle({
      width: tokens.size.iconTileRow,
      height: tokens.size.iconTileRow,
    });
  });

  it('holds the 24 dp glyph of its name in the navy onIconTile', async () => {
    await renderWithI18n(<IconTile name="action.find" testID={ID} />);
    const code = (MaterialCommunityIcons.glyphMap as Record<string, number>)[
      icons['action.find'].mdi
    ];
    const glyph = screen.getByText(String.fromCodePoint(code ?? 0), {
      includeHiddenElements: true,
    });
    expect(glyph).toHaveStyle({ fontSize: tokens.size.iconMd, color: tokens.color.ext.onIconTile });
  });

  it('is hidden from the screen reader, with its glyph', async () => {
    await renderWithI18n(<IconTile name="action.find" testID={ID} />);
    expect(isHiddenFromAccessibility(screen.getByTestId(ID, { includeHiddenElements: true }))).toBe(
      true,
    );
  });

  it('on iOS carries the two shadows of elevation.tile', async () => {
    await renderWithI18n(<IconTile name="action.find" testID={ID} />);
    expect(screen.getByTestId(ID, { includeHiddenElements: true })).toHaveStyle({
      boxShadow: SHADOWS,
    });
  });

  it("on Android is Paper's Surface at elevation 1, its fill still the white tile", async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithI18n(<IconTile name="action.find" testID={ID} />);
    const tile = screen.getByTestId(ID, { includeHiddenElements: true });
    // Paper 5.15.3's MD3 Surface maps elevation 1 to Android's elevation 3 (Surface.tsx).
    expect(tile).toHaveStyle({ elevation: 3, backgroundColor: tokens.color.ext.iconTile });
    expect(tile).not.toHaveStyle({ boxShadow: SHADOWS });
  });
});
