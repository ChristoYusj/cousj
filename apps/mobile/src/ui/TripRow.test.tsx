// TripRow (07 §5.5, S0-69, S0-71; 05 §4.6): one white card per trip in the Trips list (M12): the 44 dp
// icon tile of the member's side, where it goes, the time over the person or the passengers, a chevron, and
// the state centred in a footer under a 1 dp line. The whole row is one button with one composed name. It
// takes preformatted strings; M12 (B36) wires the data.
import { tokens } from '@cousj/design-tokens';
import { icons, type AppIconName } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget, touchTarget } from '../test/touch-target';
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
    const name = screen.getByText(new RegExp(`^${LONG}`));
    expect(name.props.numberOfLines).toBe(2);
    expect(name).toHaveTextContent(`${LONG}${NBSP}${glyph('verified')}`);
  });
});
