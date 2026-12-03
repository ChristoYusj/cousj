// PersonRow (07 §5.13; S0-19, S0-20, S0-34 to S0-36, S0-38; B31): the avatar, the full name in the
// cardTitle role (titleMedium on Android), never shortened, and the Verified check right after it only when
// earned, nothing in its place when not. With onPress it is one button that opens the person card (M35),
// at least 48 dp, with a chevron. No role and no faculty. Fictitious personas; queried by role and name.
import { tokens } from '@cousj/design-tokens';
import { icons, type AppIconName } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, screen } from '@testing-library/react-native';
import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { textStyle } from './AppText';
import { PersonRow, type PersonRowProps } from './PersonRow';

const glyph = (name: AppIconName) =>
  String.fromCodePoint(
    (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons[name].mdi ?? ''] ?? 0,
  );
const NBSP = String.fromCharCode(0xa0);
const ZWSP = String.fromCharCode(0x200b);
const KARIM = 'Karim Haddad';
const JAD = 'Jad Tannous';
const LONG = 'Marie-Joëlle Abou Jaoudé El Khoury Sfeir';
// The name as drawn: a zero-width space after each hyphen, so a line may end there on Android (TripCard's
// device proof, Wed 2 Dec); the spoken name stays LONG.
const LONG_SHOWN = `Marie-${ZWSP}Joëlle Abou Jaoudé El Khoury Sfeir`;
const HINT = 'Opens the person card';

describe('PersonRow, verified (07 §5.13, S0-38)', () => {
  it('is one button named "{name}, Verified" that opens the person card, at least 48 dp', async () => {
    const onPress = jest.fn();
    await renderWithI18n(<PersonRow name={KARIM} verified onPress={onPress} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    const row = screen.getByRole('button', { name: `${KARIM}, Verified` });
    expect(row).toHaveProp('accessibilityHint', HINT);
    expectTouchTarget(row);
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws the check right after the full name, kept with its last word, not read twice', async () => {
    await renderWithI18n(<PersonRow name={KARIM} verified onPress={jest.fn()} />);
    expect(screen.getByText(/^Karim Haddad/)).toHaveTextContent(
      `${KARIM}${NBSP}${glyph('verified')}`,
      { exact: true },
    );
    // The row's name says "Verified": the check itself is not a second element.
    expect(screen.queryByLabelText('Verified')).toBeNull();
  });

  it('draws the name in the cardTitle role (titleMedium on Android), on onSurface', async () => {
    await renderWithI18n(<PersonRow name={KARIM} verified onPress={jest.fn()} />);
    const os = Platform.OS === 'ios' ? 'ios' : 'android';
    expect(screen.getByText(/^Karim Haddad/)).toHaveStyle({
      ...textStyle('cardTitle', os),
      color: tokens.color.sys.onSurface,
    });
  });

  it('ends with a chevron the screen reader skips', async () => {
    await renderWithI18n(<PersonRow name={KARIM} verified onPress={jest.fn()} />);
    expect(screen.getByText(glyph('chevron.next'), { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText(glyph('chevron.next'))).toBeNull();
  });
});

describe('PersonRow, not verified (07 §5.7, S0-35)', () => {
  it('is named by the name alone: no check, no "Verified", no "New" and no space kept', async () => {
    await renderWithI18n(<PersonRow name={JAD} verified={false} onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: JAD })).toHaveProp('accessibilityHint', HINT);
    expect(screen.getByText(JAD)).toHaveTextContent(JAD, { exact: true });
    expect(screen.queryByText(glyph('verified'), { includeHiddenElements: true })).toBeNull();
    expect(screen.queryAllByText(/New|Verified/, { includeHiddenElements: true })).toEqual([]);
  });
});

describe('PersonRow, a long name (07 §5.13, S0-34)', () => {
  it('keeps the full name: no line limit, it wraps, and the label reads it whole', async () => {
    await renderWithI18n(<PersonRow name={LONG} verified onPress={jest.fn()} />);
    const drawn = screen.getByText(new RegExp(`^${LONG_SHOWN}`));
    expect(drawn).toHaveTextContent(`${LONG_SHOWN}${NBSP}${glyph('verified')}`, { exact: true });
    expect(drawn.props.numberOfLines).toBeUndefined();
    expect(screen.getByRole('button', { name: `${LONG}, Verified` })).toBeOnTheScreen();
  });

  it('lets the drawn name break after a hyphen, read as typed, when not verified', async () => {
    await renderWithI18n(<PersonRow name={LONG} verified={false} onPress={jest.fn()} />);
    expect(screen.getByText(LONG_SHOWN)).toHaveTextContent(LONG_SHOWN, { exact: true });
    expect(screen.getByRole('button', { name: LONG })).toBeOnTheScreen();
  });
});

describe('PersonRow, no role and no faculty (07 §5.13, S0-19, S0-20, S0-36)', () => {
  // A compile-time rail: the row's props have no `role` and no `faculty` key, so no caller can pass one.
  type Has<K extends string> = K extends keyof PersonRowProps ? true : false;
  const hasRole: Has<'role'> = false;
  const hasFaculty: Has<'faculty'> = false;

  it('takes neither prop, and shows neither when one is forced past the type', async () => {
    expect([hasRole, hasFaculty]).toEqual([false, false]);
    const forced = {
      name: KARIM,
      verified: true,
      role: 'teacher',
      faculty: 'Faculty of Engineering',
    } as unknown as PersonRowProps;
    await renderWithI18n(<PersonRow {...forced} onPress={jest.fn()} />);
    expect(visibleTexts().join('|')).not.toMatch(/teacher|staff|student|faculty|engineering/i);
    expect(screen.getByRole('button', { name: `${KARIM}, Verified` })).toBeOnTheScreen();
  });
});

describe('PersonRow, without onPress (a row that is not a link)', () => {
  it('is one text element read as the row, with no button, no hint and no chevron', async () => {
    await renderWithI18n(<PersonRow name={KARIM} verified />);
    expect(screen.queryAllByRole('button')).toEqual([]);
    const row = screen.getByRole('text', { name: `${KARIM}, Verified` });
    expect(row.props.accessibilityHint).toBeUndefined();
    expect(screen.queryByText(glyph('chevron.next'), { includeHiddenElements: true })).toBeNull();
  });
});

describe('PersonRow, layout (07 §5.13, 09 §2.6)', () => {
  it('pads with logical start and end values from the space tokens, never left or right', async () => {
    await renderWithI18n(<PersonRow name={KARIM} verified onPress={jest.fn()} testID="person" />);
    const row = screen.getByTestId('person');
    expect(row).toHaveStyle({
      paddingStart: tokens.space['4'],
      paddingEnd: tokens.space['4'],
      minHeight: tokens.size.touchMin,
    });
    // The keys are read as strings: the lint refuses a physical key in an object literal (09 §2.6).
    const keys = Object.keys(StyleSheet.flatten(row.props.style as ViewStyle) ?? {});
    expect(keys).not.toContain('paddingLeft');
    expect(keys).not.toContain('paddingRight');
  });

  it('draws the 40 dp avatar, hidden from the screen reader', async () => {
    await renderWithI18n(<PersonRow name={KARIM} verified onPress={jest.fn()} testID="person" />);
    expect(screen.queryByTestId('person-avatar')).toBeNull();
    expect(screen.getByTestId('person-avatar', { includeHiddenElements: true })).toHaveStyle({
      width: tokens.size.avatarMd,
      height: tokens.size.avatarMd,
    });
  });
});
