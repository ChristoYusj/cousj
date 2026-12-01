// TripRow (07 §5.5, S0-69, S0-71; 05 §4.6): one white card per trip in the Trips list (M12): the 44 dp
// icon tile of the member's side, where it goes, the time over the person or the passengers, a chevron, and
// the state centred in a footer under a 1 dp line. The whole row is one button with one composed name. It
// takes preformatted strings; M12 (B36) wires the data.
import { tokens } from '@cousj/design-tokens';
import { icons, type AppIconName } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget, touchTarget } from '../test/touch-target';
import { textStyle } from './AppText';
import { TripRow } from './TripRow';

const { sys } = tokens.color;
const glyph = (name: AppIconName) =>
  String.fromCodePoint(
    (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons[name].mdi ?? ''] ?? 0,
  );
const CONFIRMED = { ink: 'success', icon: 'status.ok', label: 'Confirmed' } as const;
const OPEN = { ink: 'neutral', icon: 'seats', label: 'Open' } as const;
const LONG = 'Marie-Joëlle Abou Jaoudé El Khoury Sfeir';
const NBSP = String.fromCharCode(0xa0); // the no-break space before the check
// The name as drawn: a zero-width space after each hyphen, so Android may end a line there (TripCard, B30).
const drawn = (name: string) => name.replace(/-/g, `-${String.fromCharCode(0x200b)}`);
const LONG_DRAWN = drawn(LONG);
const BUTTON = `To CST Mar Roukoz, pickup 07:39 to 07:43, ${LONG}, Verified, Confirmed`;

// The person's measuring text reports its lines, as the phone lays them out with no line limit.
const layoutPerson = (lines: string[]) =>
  fireEvent(
    screen.getByTestId('trip-row-person-measure', { includeHiddenElements: true }),
    'textLayout',
    {
      nativeEvent: {
        lines: lines.map((text, i) => ({ text, x: 0, y: i * 20, width: 200, height: 20 })),
      },
    },
  );
// The Text that draws an element: its nearest Text ancestor, whose size the element's glyph takes.
interface Host {
  type: unknown;
  parent: Host | null;
}
const textAround = (element: Host) => {
  let host = element.parent;
  while (host !== null && host.type !== 'Text') host = host.parent;
  return host;
};

const riding = (person: string, verified: boolean, onPress = jest.fn()) => (
  <TripRow
    side="riding"
    place="To CST Mar Roukoz"
    time="Pickup 07:39 – 07:43"
    timeSpoken="pickup 07:39 to 07:43"
    person={person}
    verified={verified}
    status={CONFIRMED}
    onPress={onPress}
  />
);

describe('TripRow (07 §5.5)', () => {
  it('riding, Verified: one button with the composed name, at least 72 dp', async () => {
    const onPress = jest.fn();
    await renderWithI18n(riding('Karim Haddad', true, onPress));
    const row = screen.getByRole('button', {
      name: 'To CST Mar Roukoz, pickup 07:39 to 07:43, Karim Haddad, Verified, Confirmed',
    });
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expectTouchTarget(row);
    expect(touchTarget(row).height).toBeGreaterThanOrEqual(72);
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('riding: the seat tile, the place, the time over the person with the check', async () => {
    await renderWithI18n(riding('Karim Haddad', true));
    expect(screen.getByText('To CST Mar Roukoz')).toBeOnTheScreen();
    expect(screen.getByText('Pickup 07:39 – 07:43')).toBeOnTheScreen();
    expect(screen.getByText(/^Karim Haddad/)).toHaveTextContent(
      `Karim Haddad${NBSP}${glyph('verified')}`,
    );
    expect(screen.getByText(glyph('seats'), { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Confirmed')).toBeOnTheScreen();
  });

  it('the time line uses tabular figures (07 §3.3: numbers that align)', async () => {
    await renderWithI18n(riding('Karim Haddad', true));
    expect(screen.getByText('Pickup 07:39 – 07:43')).toHaveStyle({
      fontVariant: ['tabular-nums'],
    });
  });

  it('riding, not Verified: no check, no "Verified" and no "New" anywhere', async () => {
    await renderWithI18n(riding('Jad Tannous', false));
    expect(
      screen.getByRole('button', {
        name: 'To CST Mar Roukoz, pickup 07:39 to 07:43, Jad Tannous, Confirmed',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Jad Tannous')).toHaveTextContent('Jad Tannous', { exact: true });
    expect(screen.queryByText(glyph('verified'), { includeHiddenElements: true })).toBeNull();
    expect(screen.queryAllByText(/New/, { includeHiddenElements: true })).toEqual([]);
  });

  it('driving: the car tile and the passengers, no person and no check', async () => {
    await renderWithI18n(
      <TripRow
        side="driving"
        place="From CST Mar Roukoz"
        time="Leaves 17:30"
        passengers="2 passengers, 1 seat left"
        status={OPEN}
        onPress={jest.fn()}
      />,
    );
    expect(
      screen.getByRole('button', {
        name: 'From CST Mar Roukoz, Leaves 17:30, 2 passengers, 1 seat left, Open',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText(glyph('pin.driver'), { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText(glyph('verified'), { includeHiddenElements: true })).toBeNull();
  });

  it('draws the 44 dp tile, the chevron and the state centred under a 1 dp line', async () => {
    await renderWithI18n(riding('Karim Haddad', true));
    expect(screen.getByTestId('trip-row-tile', { includeHiddenElements: true })).toHaveStyle({
      width: 44,
      height: 44,
    });
    expect(screen.getByText(glyph('chevron.next'), { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('trip-row-footer')).toHaveStyle({
      borderTopWidth: 1,
      borderTopColor: sys.outlineVariant,
      alignItems: 'center',
    });
    expect(screen.getByTestId('trip-row-container')).toHaveStyle({
      backgroundColor: sys.surface,
      borderRadius: tokens.radius.md,
    });
  });

  it('keeps a long place in full in the name, on two lines at most on screen (07 §3.3)', async () => {
    const place = `To ${LONG}`;
    await renderWithI18n(
      <TripRow
        side="driving"
        place={place}
        time="Leaves 17:30"
        passengers="2 passengers, 1 seat left"
        status={OPEN}
        onPress={jest.fn()}
      />,
    );
    expect(
      screen.getByRole('button', {
        name: `${place}, Leaves 17:30, 2 passengers, 1 seat left, Open`,
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText(place).props.numberOfLines).toBe(2);
  });

  // S0-106: a weekly trip or seat is its next day's row with one more muted line, the repeat icon and
  // "Every Monday" (the M12 weekly-repeat-line board); a one-off trip has no such line.
  it('a weekly trip adds the muted repeat line under the person, read before the state', async () => {
    await renderWithI18n(
      <TripRow
        side="driving"
        place="From CST Mar Roukoz"
        time="Leaves 17:30"
        passengers="2 passengers, 1 seat left"
        repeat="Every Monday"
        status={OPEN}
        onPress={jest.fn()}
      />,
    );
    expect(
      screen.getByRole('button', {
        name: 'From CST Mar Roukoz, Leaves 17:30, 2 passengers, 1 seat left, Every Monday, Open',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Every Monday')).toHaveStyle({ color: sys.onSurfaceVariant });
    expect(screen.getByText(glyph('repeat'), { includeHiddenElements: true })).toBeTruthy();
    // On screen: the passengers' line, then "Every Monday", then the state in the footer.
    const texts = visibleTexts();
    const order = ['2 passengers, 1 seat left', 'Every Monday', 'Open'].map((text) =>
      texts.indexOf(text),
    );
    expect(order.every((index) => index >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('a one-off trip has no repeat line and no repeat icon', async () => {
    await renderWithI18n(riding('Karim Haddad', true));
    expect(screen.queryByText(/^Every /)).toBeNull();
    expect(screen.queryByText(glyph('repeat'), { includeHiddenElements: true })).toBeNull();
  });

  it('keeps a 40-character name in full in the name, on two lines at most on screen', async () => {
    await renderWithI18n(riding(LONG, true));
    expect(
      screen.getByRole('button', {
        name: `To CST Mar Roukoz, pickup 07:39 to 07:43, ${LONG}, Verified, Confirmed`,
      }),
    ).toBeOnTheScreen();
    const name = screen.getByText(new RegExp(`^${LONG_DRAWN}`));
    expect(name.props.numberOfLines).toBe(2);
    expect(name).toHaveTextContent(`${LONG_DRAWN}${NBSP}${glyph('verified')}`);
  });

  // Device proof (B36, list-411dp-font20-b, list-320dp-font20-zoom-verified-cut): a long verified name cut
  // to two lines ended in "…" and the check, drawn inside the same text, was cut with it ("Abou Jaoud…"),
  // while the row still said "Verified". The check is earned, so it is always seen (07 §5.7, S0-38), as in
  // TripCard (B30): inline after the last word while the name fits, outside the cut text once it does not.
  it('keeps the check with the last word of an uncut two-line name', async () => {
    await renderWithI18n(riding(LONG, true));
    const inline = `${LONG_DRAWN}${NBSP}${glyph('verified')}`;
    await layoutPerson([
      `${drawn('Marie-Joëlle')} Abou Jaoudé El `,
      `Khoury Sfeir${NBSP}${glyph('verified')}`,
    ]);
    const person = screen.getByText(new RegExp(`^${LONG_DRAWN}`));
    expect(person.props.numberOfLines).toBe(2);
    expect(person).toHaveTextContent(inline);
    expect(screen.queryByTestId('trip-row-verified')).toBeNull();
    expect(screen.getByRole('button', { name: BUTTON })).toBeOnTheScreen();
  });

  it('keeps the Verified check whole after a cut name: outside the cut text', async () => {
    await renderWithI18n(riding(LONG, true));
    await layoutPerson([
      `${drawn('Marie-Joëlle')} Abou `,
      'Jaoudé El Khoury ',
      `Sfeir${NBSP}${glyph('verified')}`,
    ]);
    const person = screen.getByText(new RegExp(`^${LONG_DRAWN}`));
    expect(person.props.numberOfLines).toBe(2);
    expect(person).toHaveTextContent(LONG_DRAWN, { exact: true });
    expect(person).toHaveStyle({ flexShrink: 1 });
    expect(screen.getByTestId('trip-row-person')).toHaveStyle({ flexDirection: 'row' });
    const check = screen.getByTestId('trip-row-verified');
    expect(check).toHaveStyle({ flexShrink: 0 });
    expect(
      within(check).getByText(glyph('verified'), { includeHiddenElements: true }),
    ).toBeTruthy();
    // The check's own text shows no words of its own, so the empty strings are left out.
    const texts = visibleTexts().filter(Boolean);
    expect(texts.indexOf(glyph('verified'))).toBe(texts.indexOf(LONG_DRAWN) + 1);
    expect(screen.getByRole('button', { name: BUTTON })).toBeOnTheScreen();
  });

  it("draws the check after a cut name in the person line's text, so it grows with the text", async () => {
    await renderWithI18n(riding(LONG, true));
    await layoutPerson([
      `${drawn('Marie-Joëlle')} Abou `,
      'Jaoudé El Khoury ',
      `Sfeir${NBSP}${glyph('verified')}`,
    ]);
    const { fontSize, lineHeight } = textStyle(
      'secondary',
      Platform.OS === 'ios' ? 'ios' : 'android',
    );
    const check = within(screen.getByTestId('trip-row-verified')).getByText(glyph('verified'), {
      includeHiddenElements: true,
    });
    const around = textAround(check);
    expect(around).not.toBeNull();
    expect(around).toHaveStyle({ fontSize, lineHeight });
    expect(around).not.toHaveProp('allowFontScaling', false);
  });

  // Device (B30, Wed 2 Dec): Android never ends a line after a hyphen (React Native turns hyphenation off),
  // so "Christophe-Antoine" broke inside the word; next to the cut name's check (320 dp, text at 200 %) the
  // name's box is narrower still (review B36). Every drawn copy of the name, the measuring one included,
  // gets a zero-width space after each hyphen; the row's spoken name keeps the name as typed.
  it('lets a drawn name break after its hyphens, and reads it as typed', async () => {
    const person = 'Christophe-Antoine Haddad';
    const shown = drawn(person);
    await renderWithI18n(riding(person, true));
    expect(screen.getByText(new RegExp(`^${shown}`))).toHaveTextContent(
      `${shown}${NBSP}${glyph('verified')}`,
    );
    expect(
      screen.getByTestId('trip-row-person-measure', { includeHiddenElements: true }),
    ).toHaveTextContent(`${shown}${NBSP}${glyph('verified')}`);
    await layoutPerson([
      `${drawn('Christophe-')}`,
      'Antoine ',
      `Haddad${NBSP}${glyph('verified')}`,
    ]);
    expect(screen.getByText(shown)).toHaveTextContent(shown, { exact: true });
    expect(
      screen.getByRole('button', {
        name: `To CST Mar Roukoz, pickup 07:39 to 07:43, ${person}, Verified, Confirmed`,
      }),
    ).toBeOnTheScreen();
  });

  it('draws a name that is not Verified with the same breaks after its hyphens', async () => {
    const person = 'Christophe-Antoine Haddad';
    await renderWithI18n(riding(person, false));
    expect(screen.getByText(drawn(person))).toHaveTextContent(drawn(person), { exact: true });
    expect(
      screen.getByRole('button', {
        name: `To CST Mar Roukoz, pickup 07:39 to 07:43, ${person}, Confirmed`,
      }),
    ).toBeOnTheScreen();
  });

  it('measures only a verified name: no measuring copy and no check when not earned', async () => {
    await renderWithI18n(riding(LONG, false));
    expect(
      screen.queryByTestId('trip-row-person-measure', { includeHiddenElements: true }),
    ).toBeNull();
    expect(screen.queryByTestId('trip-row-verified', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText(glyph('verified'), { includeHiddenElements: true })).toBeNull();
  });
});
