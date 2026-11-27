// PermissionState (05 §4.1 S-PERM, §10.1; 07 §5.11 "App-level"): a denied OS permission in the EmptyState
// form: the tile, the kind's line, "Open settings" (filled) and the way out "Close" (outlined). Never a
// dead end: both callbacks are required. One kind, location: denied notifications are M64's and Home's
// (05 §10.2). src/ui stays pure: the caller opens the settings. Queried by role and name; the 48 dp
// target checked on the styles.
import { tokens } from '@cousj/design-tokens';
import { icons, type AppIconName } from '@cousj/design-tokens/icons';
import { pseudoLocalize } from '@cousj/i18n';
import en from '@cousj/i18n/en.json';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { PermissionState, type PermissionKind } from './PermissionState';

const { ext, sys } = tokens.color;
const ID = 'permission-state';
// 05 §10.1's S-PERM line.
const LOCATION = 'Location is off for CoUSJ. You can still tap the map or pick a common spot.';
const OPEN = 'Open settings';
const CLOSE = 'Close';

/** The character MaterialCommunityIcons draws for a semantic name. */
const glyph = (name: AppIconName) =>
  String.fromCodePoint(
    (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons[name].mdi ?? ''] ?? 0,
  );
const icon = (name: AppIconName) => screen.getByText(glyph(name), { includeHiddenElements: true });
/** The words on screen, without the icon font's glyphs (private-use characters). */
const words = () => visibleTexts().filter((text) => !/^\p{Co}+$/u.test(text));
/** The Surface that paints a button: the parent of its pressable. */
const fill = (name: string) => screen.getByRole('button', { name }).parent;

const KINDS: [PermissionKind, string, AppIconName][] = [['location', LOCATION, 'locate']];

describe('PermissionState (05 §4.1 S-PERM, §10.1)', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each(KINDS)(
    '%s: shows its line whole, then "Open settings" and "Close"',
    async (kind, line) => {
      await renderWithI18n(
        <PermissionState kind={kind} onOpenSettings={jest.fn()} onClose={jest.fn()} />,
      );
      expect(screen.getByText(line)).toBeOnTheScreen();
      expect(screen.getByText(line).props.numberOfLines).toBeUndefined();
      expect(words()).toEqual([line, OPEN, CLOSE]);
      expect(screen.queryByRole('header')).toBeNull();
    },
  );

  it.each(KINDS)(
    '%s: is the EmptyState form, its tile in navy and not read',
    async (kind, line, name) => {
      await renderWithI18n(
        <PermissionState kind={kind} onOpenSettings={jest.fn()} onClose={jest.fn()} />,
      );
      expect(screen.getByTestId(ID)).toHaveStyle({ alignItems: 'center', gap: tokens.space['4'] });
      const tile = screen.getByTestId(`${ID}-tile`, { includeHiddenElements: true });
      expect(tile).toHaveStyle({
        width: tokens.size.iconTile,
        height: tokens.size.iconTile,
        backgroundColor: ext.iconTile,
      });
      expect(isHiddenFromAccessibility(tile)).toBe(true);
      expect(icon(name)).toHaveStyle({ color: ext.onIconTile, fontSize: tokens.size.iconMd });
      expect(screen.getByText(line)).toHaveStyle({
        fontSize: tokens.font.role.body.ios.fontSize,
        color: sys.onSurface,
        textAlign: 'center',
        maxWidth: 280,
      });
    },
  );

  it.each(KINDS)(
    '%s: "Open settings" is the filled button, at least 48 dp, and calls onOpenSettings',
    async (kind) => {
      const onOpenSettings = jest.fn();
      const onClose = jest.fn();
      await renderWithI18n(
        <PermissionState kind={kind} onOpenSettings={onOpenSettings} onClose={onClose} />,
      );
      const open = screen.getByRole('button', { name: OPEN });
      expect(fill(OPEN)).toHaveStyle({ backgroundColor: sys.primary, borderWidth: 0 });
      expectTouchTarget(open);
      await fireEvent.press(open);
      expect(onOpenSettings).toHaveBeenCalledTimes(1);
      expect(onClose).not.toHaveBeenCalled();
    },
  );

  it.each(KINDS)(
    '%s: never a dead end: "Close" is the outlined way out, at least 48 dp, and calls onClose',
    async (kind) => {
      const onOpenSettings = jest.fn();
      const onClose = jest.fn();
      await renderWithI18n(
        <PermissionState kind={kind} onOpenSettings={onOpenSettings} onClose={onClose} />,
      );
      const close = screen.getByRole('button', { name: CLOSE });
      expect(fill(CLOSE)).toHaveStyle({
        backgroundColor: sys.surface,
        borderWidth: 1,
        borderColor: sys.outline,
      });
      expectTouchTarget(close);
      await fireEvent.press(close);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onOpenSettings).not.toHaveBeenCalled();
    },
  );

  it('draws "Open settings" before "Close", and no third button', async () => {
    await renderWithI18n(
      <PermissionState kind="location" onOpenSettings={jest.fn()} onClose={jest.fn()} />,
    );
    expect(
      screen.getAllByRole('button').map((button) => button.props.accessibilityLabel as string),
    ).toEqual([OPEN, CLOSE]);
  });

  it('gives each button its own test id, under the state’s (as the ActionBar does)', async () => {
    await renderWithI18n(
      <PermissionState kind="location" onOpenSettings={jest.fn()} onClose={jest.fn()} />,
    );
    expect(screen.getAllByTestId(`${ID}-primary`)).toHaveLength(1);
    expect(screen.getAllByTestId(`${ID}-secondary`)).toHaveLength(1);
    expect(screen.getByTestId(`${ID}-primary`)).toBe(screen.getByRole('button', { name: OPEN }));
    expect(screen.getByTestId(`${ID}-secondary`)).toBe(screen.getByRole('button', { name: CLOSE }));
  });

  it('has no notifications kind and no sentence for one: they are M64’s and Home’s (05 §10.2)', () => {
    // @ts-expect-error -- the one kind is location
    const kind: PermissionKind = 'notifications';
    expect(kind).toBe('notifications');
    // The one key only: the design keeps the notifications.* names for the inbox (copy-notes).
    expect(en).not.toHaveProperty(['notifications.off']);
  });

  it('stays pure: the caller opens the settings, the component does not', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await renderWithI18n(
      <PermissionState kind="location" onOpenSettings={jest.fn()} onClose={jest.fn()} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: OPEN }));
    expect(openSettings).not.toHaveBeenCalled();
    expect(openURL).not.toHaveBeenCalled();
  });

  it.each(KINDS)(
    '%s: shows its line and its two actions in the pseudo-locale in full',
    async (kind, line) => {
      await renderWithI18n(
        <PermissionState kind={kind} onOpenSettings={jest.fn()} onClose={jest.fn()} />,
        { pseudo: true },
      );
      expect(screen.getByText(pseudoLocalize(line)).props.numberOfLines).toBeUndefined();
      for (const label of [pseudoLocalize(OPEN), pseudoLocalize(CLOSE)]) {
        expect(screen.getByRole('button', { name: label })).toBeOnTheScreen();
        expect(screen.getByText(label).props.numberOfLines).toBeUndefined();
      }
    },
  );
});
