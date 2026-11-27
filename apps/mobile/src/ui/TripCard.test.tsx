// TripCard (07 §5.5, 05 §4.6; S0-58, S0-63, S0-64, S0-65, S0-94; B30 "Done when" 9, 10, 12, 14, 16): the
// passenger's search result. To a campus: "Pickup" over the range and "Arrives by" over the promise; from
// a campus: "Leaves CST 17:30". Two buttons: the card (the times and the campus) and the driver row (the
// full name, Verified when earned, the seats). Fictitious personas; every instant is given in UTC and read
// in Beirut time.
import { tokens } from '@cousj/design-tokens';
import { icons, type AppIconName } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { TripCard, type TripCardProps, type TripCardStatus } from './TripCard';

const { sys, ext } = tokens.color;
const glyph = (name: AppIconName) =>
  String.fromCodePoint(
    (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons[name].mdi ?? ''] ?? 0,
  );
const NBSP = String.fromCharCode(0xa0);
const RANGE = '07:39\u2009\u2060\u2013\u2009\u206007:43';
const LONG = 'Marie-Joëlle Abou Jaoudé El Khoury Sfeir';
const CST = { shortName: 'CST Mar Roukoz', code: 'CST' };
const at = (iso: string) => new Date(iso);
const CARD = 'Pickup between 07:39 and 07:43, arrives by 07:55 at CST Mar Roukoz';

type Overrides = Partial<Pick<TripCardProps, 'onPress' | 'onDriverPress' | 'seatsLeft'>> & {
  driver?: TripCardProps['driver'];
  status?: TripCardStatus;
};
const toCampus = (over: Overrides = {}) => (
  <TripCard
    direction="to_campus"
    campus={CST}
    pickupEtaAt={at('2026-10-05T04:41:00Z')}
    promisedPickupAt={at('2026-10-05T04:40:00Z')}
    latestArrivalAt={at('2026-10-05T04:55:00Z')}
    driver={{ name: 'Karim Haddad', verified: true }}
    seatsLeft={2}
    onPress={jest.fn()}
    onDriverPress={jest.fn()}
    {...over}
  />
);
const fromCampus = (over: Overrides = {}) => (
  <TripCard
    direction="from_campus"
    campus={CST}
    departsAt={at('2026-10-05T14:30:00Z')}
    driver={{ name: 'Karim Haddad', verified: true }}
    seatsLeft={2}
    onPress={jest.fn()}
    onDriverPress={jest.fn()}
    {...over}
  />
);

describe('TripCard, to a campus (07 §5.5, S0-65)', () => {
  it('shows four texts: "Pickup", the range, "Arrives by" and the time, each label first', async () => {
    await renderWithI18n(toCampus());
    expect(screen.getByText('Pickup')).toBeOnTheScreen();
    expect(screen.getByText(RANGE)).toBeOnTheScreen();
    expect(screen.getByText('Arrives by')).toBeOnTheScreen();
    expect(screen.getByText('07:55')).toBeOnTheScreen();
    const texts = visibleTexts();
    expect(texts.indexOf('Pickup')).toBeLessThan(texts.indexOf(RANGE));
    expect(texts.indexOf('Arrives by')).toBeLessThan(texts.indexOf('07:55'));
  });

  it('writes the range with thin spaces, never closed, with no word after it and no "≈"', async () => {
    await renderWithI18n(toCampus());
    expect(RANGE.replaceAll('\u2060', '')).toBe('07:39\u2009\u2013\u200907:43');
    const shown = visibleTexts().join('|');
    expect(shown).not.toContain('07:39\u201307:43');
    expect(shown).not.toContain('≈');
    expect(shown).not.toMatch(/07:43.?pickup/);
    expect(screen.queryByText(/by 07:55/)).toBeNull();
    expect(screen.queryByText(/→|CST/)).toBeNull();
  });

  it('draws the range in tripTime, the labels in caption grey and the promise in navy', async () => {
    await renderWithI18n(toCampus());
    expect(screen.getByText(RANGE)).toHaveStyle({ fontSize: 22, lineHeight: 28 });
    expect(screen.getByText('Pickup')).toHaveStyle({ fontSize: 12, color: sys.onSurfaceVariant });
    expect(screen.getByText('Arrives by')).toHaveStyle({ color: sys.onSurfaceVariant });
    expect(screen.getByText('07:55')).toHaveStyle({
      color: sys.primary,
      fontVariant: ['tabular-nums'],
    });
  });

  it('is two buttons: the card reads the range, "arrives by 07:55" and the campus', async () => {
    const onPress = jest.fn();
    const onDriverPress = jest.fn();
    await renderWithI18n(toCampus({ onPress, onDriverPress }));
    expect(screen.getAllByRole('button')).toHaveLength(2);
    const card = screen.getByRole('button', { name: `${CARD}.` });
    expect(card.props.accessibilityLabel).toContain('between 07:39 and 07:43');
    expect(card.props.accessibilityLabel).toContain('arrives by 07:55');
    expect(card).toHaveProp('accessibilityHint', 'Opens trip details');
    expectTouchTarget(card);
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onDriverPress).not.toHaveBeenCalled();
  });

  it('draws the outlined box of the results: 1 dp outlineVariant, white, radius 16 (S0-94)', async () => {
    await renderWithI18n(toCampus());
    expect(screen.getByTestId('trip-card')).toHaveStyle({
      borderWidth: 1,
      borderColor: sys.outlineVariant,
      backgroundColor: sys.surface,
      borderRadius: tokens.radius.md,
    });
  });
});

describe('TripCard, the driver row (07 §5.5, S0-58, S0-63)', () => {
  it('is its own button: the full name, Verified, the seats; it opens the person card', async () => {
    const onPress = jest.fn();
    const onDriverPress = jest.fn();
    await renderWithI18n(toCampus({ onPress, onDriverPress }));
    const row = screen.getByRole('button', { name: 'Karim Haddad, Verified, 2 seats left' });
    expect(row).toHaveProp('accessibilityHint', 'Opens the person card');
    expectTouchTarget(row);
    await fireEvent.press(row);
    expect(onDriverPress).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('verified: a check after the name, kept with its last word', async () => {
    await renderWithI18n(toCampus());
    expect(screen.getByText(/^Karim Haddad/)).toHaveTextContent(
      `Karim Haddad${NBSP}${glyph('verified')}`,
    );
  });

  it('not verified: nothing in its place, no check, no "Verified", no "New"', async () => {
    await renderWithI18n(
      toCampus({ driver: { name: 'Jad Tannous', verified: false }, seatsLeft: 1 }),
    );
    expect(screen.getByRole('button', { name: 'Jad Tannous, 1 seat left' })).toBeOnTheScreen();
    expect(screen.getByText('Jad Tannous')).toHaveTextContent('Jad Tannous', { exact: true });
    expect(screen.queryByText(glyph('verified'), { includeHiddenElements: true })).toBeNull();
    expect(screen.queryAllByText(/New|Verified/, { includeHiddenElements: true })).toEqual([]);
  });

  it('draws the seats chip: "2 left" in teal ink on the teal wash, 24 dp, before the chevron', async () => {
    await renderWithI18n(toCampus());
    expect(screen.getByTestId('trip-card-seats')).toHaveStyle({
      backgroundColor: ext.tealWash,
      minHeight: tokens.size.badgeHeight,
      marginStart: 8,
      marginEnd: 12,
    });
    expect(screen.getByText('2 left')).toHaveStyle({ color: ext.success });
    const texts = visibleTexts();
    expect(texts.indexOf('2 left')).toBeLessThan(texts.lastIndexOf(glyph('chevron.next')));
  });

  it('keeps the chip in place with a long name: two lines at most, the full name read', async () => {
    await renderWithI18n(toCampus({ driver: { name: LONG, verified: true } }));
    expect(
      screen.getByRole('button', { name: `${LONG}, Verified, 2 seats left` }),
    ).toBeOnTheScreen();
    const name = screen.getByText(new RegExp(`^${LONG}`));
    expect(name.props.numberOfLines).toBe(2);
    expect(name).toHaveTextContent(`${LONG}${NBSP}${glyph('verified')}`);
    expect(screen.getByTestId('trip-card-name')).toHaveStyle({ flex: 1 });
    expect(screen.getByTestId('trip-card-seats')).toHaveStyle({ flexShrink: 0 });
  });

  it('shows no role, no car and no weekly days', async () => {
    await renderWithI18n(toCampus());
    expect(visibleTexts().join('|')).not.toMatch(/teacher|staff|faculty|drives a|every /i);
  });
});

describe('TripCard, from a campus (05 M23, 07 §5.5)', () => {
  it('shows "Leaves CST 17:30" in place of the two rows, and reads the campus in full', async () => {
    const onPress = jest.fn();
    await renderWithI18n(fromCampus({ onPress }));
    expect(screen.getByText('Leaves CST 17:30')).toHaveStyle({ fontSize: 22, lineHeight: 28 });
    expect(screen.queryByText('Pickup')).toBeNull();
    expect(screen.queryByText('Arrives by')).toBeNull();
    const card = screen.getByRole('button', { name: 'Leaves CST Mar Roukoz at 17:30.' });
    expect(card).toHaveProp('accessibilityHint', 'Opens trip details');
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Karim Haddad, Verified, 2 seats left' }),
    ).toBeOnTheScreen();
  });
});

describe('TripCard, the ride status line (07 §5.5, S0-58)', () => {
  it('shows none while the trip is planned', async () => {
    await renderWithI18n(toCampus());
    expect(screen.queryByTestId('trip-card-status')).toBeNull();
  });

  it('not started: the sand timer and the line, read after the times', async () => {
    await renderWithI18n(toCampus({ status: { kind: 'notStarted' } }));
    expect(screen.getByText("Ride hasn't started yet")).toHaveStyle({
      color: sys.onSurfaceVariant,
    });
    expect(screen.getByText(glyph('status.pending'), { includeHiddenElements: true })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: `${CARD}. Ride hasn't started yet.` }),
    ).toBeOnTheScreen();
  });

  it('running late: the amber line with the campus code and the estimate, with no "≈"', async () => {
    await renderWithI18n(
      toCampus({ status: { kind: 'late', estimatedArrivalAt: at('2026-10-05T05:01:00Z') } }),
    );
    expect(screen.getByText('Running late · at CST about 08:01')).toHaveStyle({
      color: ext.warning,
    });
    expect(screen.getByText(glyph('promise.risk'), { includeHiddenElements: true })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: `${CARD}. Running late, at CST about 08:01.` }),
    ).toBeOnTheScreen();
  });

  it('not shared: the info mark and the line, read after the time', async () => {
    await renderWithI18n(fromCampus({ status: { kind: 'notShared' } }));
    expect(screen.getByText('Live location not shared for this trip')).toBeOnTheScreen();
    expect(screen.getByText(glyph('status.info'), { includeHiddenElements: true })).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'Leaves CST Mar Roukoz at 17:30. Live location not shared for this trip.',
      }),
    ).toBeOnTheScreen();
  });

  it('ended by the time limit: the line', async () => {
    await renderWithI18n(fromCampus({ status: { kind: 'ended' } }));
    expect(screen.getByText('Sharing ended (time limit)')).toBeOnTheScreen();
  });
});
