// TripCard (07 §5.5, 05 §4.6; S0-58, S0-63, S0-64, S0-65, S0-94; B30 "Done when" 9, 10, 12, 14, 16): the
// passenger's search result. To a campus: "Pickup" over the range and "Arrives by" over the promise; from
// a campus: "Leaves CST 17:30". Two buttons: the card (the times and the campus) and the driver row (the
// full name, Verified when earned, the seats). Fictitious personas; every instant is given in UTC and read
// in Beirut time.
import { tokens } from '@cousj/design-tokens';
import { icons, type AppIconName } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { Dimensions, Platform } from 'react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { textStyle } from './AppText';
import { TripCard, type TripCardProps } from './TripCard';

const { sys, ext } = tokens.color;
const glyph = (name: AppIconName) =>
  String.fromCodePoint(
    (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons[name].mdi ?? ''] ?? 0,
  );
const NBSP = String.fromCharCode(0xa0);
const RANGE = '07:39\u2009\u2060\u2013\u2009\u206007:43';
const LONG = 'Marie-Joëlle Abou Jaoudé El Khoury Sfeir';
// The name as drawn: a zero-width space after each hyphen, so a line may end there on Android (device, Wed 2
// Dec); the spoken name stays LONG.
const ZWSP = String.fromCharCode(0x200b);
const SHOWN = `Marie-${ZWSP}Joëlle Abou Jaoudé El Khoury Sfeir`;
const CST = { shortName: 'CST Mar Roukoz', code: 'CST' };
const at = (iso: string) => new Date(iso);
const CARD = 'Pickup between 07:39 and 07:43, arrives by 07:55 at CST Mar Roukoz.';
// The name's measuring text reports its lines, as the phone lays them out with no line limit.
const layoutName = (lines: string[]) =>
  fireEvent(
    screen.getByTestId('trip-card-name-measure', { includeHiddenElements: true }),
    'textLayout',
    {
      nativeEvent: {
        lines: lines.map((text, i) => ({ text, x: 0, y: i * 24, width: 220, height: 24 })),
      },
    },
  );

// The card's own width, as the phone lays it out: on M23 the screen less the two 16 dp gutters.
const layoutCard = (width: number) =>
  fireEvent(screen.getByTestId('trip-card'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height: 160 } },
  });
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

// The phone's text size: useWindowDimensions reads Dimensions.get('window'), and Jest's own window has
// fontScale 2, so the default-size tests set 1 (the CountBadge tests' way). The window is Jest's own 750 dp
// width unless a test names a phone's, so only the text size decides there; the card seeds its width from it.
const atScale = (fontScale: number, width = 750) => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height: 640, scale: 2, fontScale });
};

type Overrides = Partial<Pick<TripCardProps, 'onPress' | 'onDriverPress' | 'seatsLeft'>> & {
  driver?: TripCardProps['driver'];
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
  it('with no seats count draws no chip, and the driver row reads the name and the mark only (S0-86)', async () => {
    await renderWithI18n(toCampus({ seatsLeft: null }));
    expect(screen.queryByTestId('trip-card-seats')).toBeNull();
    expect(screen.getByRole('button', { name: 'Karim Haddad, Verified' })).toBeOnTheScreen();
  });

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

  it('draws the range in tripTime and navy, the labels in caption grey, the promise in navy', async () => {
    await renderWithI18n(toCampus());
    expect(screen.getByText(RANGE)).toHaveStyle({
      fontSize: 22,
      lineHeight: 28,
      color: sys.primary,
    });
    expect(screen.getByText('Pickup')).toHaveStyle({ fontSize: 12, color: sys.onSurfaceVariant });
    expect(screen.getByText('Arrives by')).toHaveStyle({ color: sys.onSurfaceVariant });
    expect(screen.getByText('07:55')).toHaveStyle({
      color: sys.primary,
      fontVariant: ['tabular-nums'],
    });
  });

  it('ends the promise on the end edge on the shared line, and starts it once the columns wrap', async () => {
    await renderWithI18n(toCampus());
    const at = (y: number) => ({ nativeEvent: { layout: { x: 0, y, width: 120, height: 44 } } });
    const arrival = () => screen.getByTestId('trip-card-arrival');
    expect(screen.getByTestId('trip-card-first-line')).toHaveStyle({ flexWrap: 'wrap' });
    expect(screen.getByTestId('trip-card-pickup')).toHaveStyle({ alignItems: 'flex-start' });
    // Before any layout event, and on one line: end-aligned (S0-64, S0-65; the M23 board).
    expect(arrival()).toHaveStyle({ alignItems: 'flex-end' });
    await fireEvent(screen.getByTestId('trip-card-pickup'), 'layout', at(0));
    await fireEvent(arrival(), 'layout', at(0));
    expect(arrival()).toHaveStyle({ alignItems: 'flex-end' });
    // Wrapped under the pickup column: each label over its own value, start-aligned (S0-65).
    await fireEvent(arrival(), 'layout', at(52));
    expect(arrival()).toHaveStyle({ alignItems: 'flex-start' });
    await fireEvent(arrival(), 'layout', at(0));
    expect(arrival()).toHaveStyle({ alignItems: 'flex-end' });
  });

  it('shows no ride status line, even handed one: a search result is not booked (05 M23)', async () => {
    await renderWithI18n(toCampus({ ...({ status: { kind: 'notStarted' } } as object) }));
    expect(screen.queryByTestId('trip-card-status')).toBeNull();
    expect(screen.queryByText(/started|late|shared|ended/i)).toBeNull();
    expect(screen.getByRole('button', { name: CARD })).toBeOnTheScreen();
  });

  it('is two buttons: the card reads the range, "arrives by 07:55" and the campus', async () => {
    const onPress = jest.fn();
    const onDriverPress = jest.fn();
    await renderWithI18n(toCampus({ onPress, onDriverPress }));
    expect(screen.getAllByRole('button')).toHaveLength(2);
    const card = screen.getByRole('button', { name: CARD });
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

  it('insets the line above the driver row by the card padding on both sides', async () => {
    await renderWithI18n(toCampus());
    expect(screen.getByTestId('trip-card-divider')).toHaveStyle({
      height: 1,
      backgroundColor: sys.outlineVariant,
      marginHorizontal: tokens.layout.cardPadding,
    });
  });
});

describe('TripCard, the driver row (07 §5.5, S0-58, S0-63)', () => {
  afterEach(() => jest.restoreAllMocks());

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
    expect(screen.queryByTestId('trip-card-verified')).toBeNull();
  });

  it('not verified: nothing in its place, no check, no "Verified", no "New"', async () => {
    await renderWithI18n(
      toCampus({ driver: { name: 'Jad Tannous', verified: false }, seatsLeft: 1 }),
    );
    expect(screen.getByRole('button', { name: 'Jad Tannous, 1 seat left' })).toBeOnTheScreen();
    expect(screen.getByText('Jad Tannous')).toHaveTextContent('Jad Tannous', { exact: true });
    expect(screen.queryByText(glyph('verified'), { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('trip-card-verified')).toBeNull();
    expect(screen.queryAllByText(/New|Verified/, { includeHiddenElements: true })).toEqual([]);
  });

  // Device proof (Wed 2 Dec, final-zoom-midword-breaks): Android never ended a line after a hyphen, so
  // "Christophe-Antoine" was one unbreakable word, wider than the threshold's LONG_WORD ("Christophe-"), and
  // broke inside it ("Christophe-A / ntoine") at 411 dp 130 %, 360 dp 100 % and in the stacked cut layouts.
  // The drawn name has a zero-width space after each hyphen, so a line may end there; the spoken name, the
  // avatar and every label keep the name as typed.
  const HYPHENED = 'Christophe-Antoine Abou-Jaoudé El Haddadine';
  const HYPHENED_SHOWN = `Christophe-${ZWSP}Antoine Abou-${ZWSP}Jaoudé El Haddadine`;
  it.each([
    [true, 1.3, 411],
    [false, 1, 360],
  ])(
    'lets the drawn name break after each hyphen, read as typed (verified: %s, %s× on %s dp)',
    async (verified, scale, window) => {
      atScale(scale, window);
      await renderWithI18n(toCampus({ driver: { name: HYPHENED, verified } }));
      const drawn = screen.getByText(new RegExp(`^${HYPHENED_SHOWN}`));
      expect(drawn).toHaveTextContent(
        verified ? `${HYPHENED_SHOWN}${NBSP}${glyph('verified')}` : HYPHENED_SHOWN,
        { exact: true },
      );
      if (verified) {
        expect(
          screen.getByTestId('trip-card-name-measure', { includeHiddenElements: true }),
        ).toHaveTextContent(`${HYPHENED_SHOWN}${NBSP}${glyph('verified')}`, { exact: true });
      }
      expect(
        screen.getByRole('button', {
          name: `${HYPHENED}, ${verified ? 'Verified, ' : ''}2 seats left`,
        }),
      ).toBeOnTheScreen();
    },
  );

  it('lets a cut name break after each hyphen too, the check still after it', async () => {
    atScale(2);
    await renderWithI18n(toCampus({ driver: { name: HYPHENED, verified: true } }));
    await layoutName([
      'Christophe-',
      'Antoine Abou-',
      `Jaoudé El Haddadine${NBSP}${glyph('verified')}`,
    ]);
    expect(screen.getByText(new RegExp(`^${HYPHENED_SHOWN}`))).toHaveTextContent(HYPHENED_SHOWN, {
      exact: true,
    });
    expect(screen.getByTestId('trip-card-verified')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: `${HYPHENED}, Verified, 2 seats left` }),
    ).toBeOnTheScreen();
  });

  // U+2010 (HYPHEN), the typographic hyphen a pasted or autocorrected name may carry, breaks the same way.
  it('lets the drawn name break after a U+2010 hyphen too, read as typed', async () => {
    atScale(1);
    const HYPHEN = String.fromCharCode(0x2010);
    const typed = `Jean${HYPHEN}Paul Abi Nader`;
    await renderWithI18n(toCampus({ driver: { name: typed, verified: false } }));
    expect(screen.getByText(/^Jean/)).toHaveTextContent(`Jean${HYPHEN}${ZWSP}Paul Abi Nader`, {
      exact: true,
    });
    expect(screen.getByRole('button', { name: `${typed}, 2 seats left` })).toBeOnTheScreen();
  });

  it('draws the seats chip: "2 left" in teal ink on the teal wash, 24 dp, before the chevron', async () => {
    atScale(1);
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
    atScale(1);
    await renderWithI18n(toCampus({ driver: { name: LONG, verified: true } }));
    expect(
      screen.getByRole('button', { name: `${LONG}, Verified, 2 seats left` }),
    ).toBeOnTheScreen();
    const name = screen.getByText(new RegExp(`^${SHOWN}`));
    expect(name.props.numberOfLines).toBe(2);
    expect(screen.getByTestId('trip-card-name')).toHaveStyle({ flex: 1 });
    expect(screen.getByTestId('trip-card-seats')).toHaveStyle({ flexShrink: 0 });
  });

  // Review (B30, 07 §5.5): a name that fits in its two lines keeps the check with its last word, inside
  // its text behind a no-break space, not at the end of the widest line.
  it.each([1, 2])(
    'keeps the check with the last word of an uncut two-line name at %s× text',
    async (scale) => {
      atScale(scale);
      await renderWithI18n(toCampus({ driver: { name: LONG, verified: true } }));
      const inline = `${SHOWN}${NBSP}${glyph('verified')}`;
      expect(screen.getByText(new RegExp(`^${SHOWN}`))).toHaveTextContent(inline);
      await layoutName(['Marie-Joëlle Abou Jaoudé El ', `Khoury Sfeir${NBSP}${glyph('verified')}`]);
      const name = screen.getByText(new RegExp(`^${SHOWN}`));
      expect(name.props.numberOfLines).toBe(2);
      expect(name).toHaveTextContent(inline);
      expect(screen.queryByTestId('trip-card-verified')).toBeNull();
      expect(
        screen.getByRole('button', { name: `${LONG}, Verified, 2 seats left` }),
      ).toBeOnTheScreen();
    },
  );

  // Device proof (01-cards-font100, fix-04-cards-font200, fix-05-long-name-font200-320dp): the long name
  // ended in "…" after two lines and the check, drawn inside the same text, was cut with it, while the row
  // still said "Verified". The check is earned, so it is always seen (07 §5.7, S0-38): once the name needs
  // more than two lines it sits outside the cut name, right after it, and never shrinks.
  it.each([1, 2])(
    'keeps the Verified check whole after a cut name at %s× text: outside the cut text',
    async (scale) => {
      atScale(scale);
      await renderWithI18n(toCampus({ driver: { name: LONG, verified: true } }));
      await layoutName([
        'Marie-Joëlle Abou ',
        'Jaoudé El Khoury ',
        `Sfeir${NBSP}${glyph('verified')}`,
      ]);
      const name = screen.getByText(new RegExp(`^${SHOWN}`));
      expect(name.props.numberOfLines).toBe(2);
      expect(name).toHaveTextContent(SHOWN, { exact: true });
      expect(name).toHaveStyle({ flexShrink: 1 });
      expect(screen.getByTestId('trip-card-name')).toHaveStyle({ flexDirection: 'row' });
      const check = screen.getByTestId('trip-card-verified');
      expect(check).toHaveStyle({ flexShrink: 0 });
      expect(
        within(check).getByText(glyph('verified'), { includeHiddenElements: true }),
      ).toBeTruthy();
      // The check's own text shows no words of its own, so the empty strings are left out.
      const texts = visibleTexts().filter(Boolean);
      expect(texts.indexOf(glyph('verified'))).toBe(texts.indexOf(SHOWN) + 1);
      expect(
        screen.getByRole('button', { name: `${LONG}, Verified, 2 seats left` }),
      ).toBeOnTheScreen();
    },
  );

  // Device proof (fix3-02-411dp-font200): at 200 % the check after a cut name stayed 18 dp while the check
  // inside an uncut name grew with the text (about 27 dp). The cut name's check is drawn inside a text of
  // the name's own role, as the inline one is, so OS font scaling grows both alike.
  it('draws the check after a cut name in the name text, so it grows with the text at 2×', async () => {
    atScale(2);
    await renderWithI18n(toCampus({ driver: { name: LONG, verified: true } }));
    // The first check on screen is the shown name's; the second, its hidden measuring copy's.
    const [inline] = screen.getAllByText(glyph('verified'), { includeHiddenElements: true });
    const uncut = textAround(inline as unknown as Host);
    const { fontSize, lineHeight } = textStyle(
      'cardTitle',
      Platform.OS === 'ios' ? 'ios' : 'android',
    );
    const nameStyle = { fontSize, lineHeight };
    expect(screen.getByText(new RegExp(`^${SHOWN}`))).toHaveStyle(nameStyle);
    expect(uncut).toBe(screen.getByText(new RegExp(`^${SHOWN}`)));
    await layoutName([
      'Marie-Joëlle Abou ',
      'Jaoudé El Khoury ',
      `Sfeir${NBSP}${glyph('verified')}`,
    ]);
    const check = within(screen.getByTestId('trip-card-verified')).getByText(glyph('verified'), {
      includeHiddenElements: true,
    });
    const around = textAround(check);
    expect(around).not.toBeNull();
    expect(around).toHaveStyle(nameStyle);
    expect(around).not.toHaveProp('allowFontScaling', false);
  });

  // Device proof (fix3-03-320dp-font100): at 100 % on a 320 dp screen the name column beside the avatar,
  // the chip and the chevron was about 90 dp, and the check after a cut name left its text 68 dp, so
  // Android broke inside the words ("Marie-Jo / ëlle", "Christop / he-Anto…"). A card too narrow for a
  // long word beside them stacks the row at any text size (05 §14 at 320 dp; 07 §5.5). Every card of a
  // list has the same width, so the chip stays in the same place on all of them (S0-63).
  it('stacks the driver row on a 320 dp screen at 1× text: the card is too narrow', async () => {
    atScale(1, 320);
    await renderWithI18n(toCampus({ driver: { name: LONG, verified: true } }));
    await layoutCard(288);
    expect(screen.getByTestId('trip-card-driver')).toHaveStyle({
      flexDirection: 'column',
      alignItems: 'flex-start',
    });
    expect(screen.getByTestId('trip-card-name')).toHaveStyle({ alignSelf: 'stretch' });
    expect(screen.getByTestId('trip-card-name')).not.toHaveStyle({ flex: 1 });
    expect(screen.getByTestId('trip-card-seats')).toHaveStyle({ marginStart: 0, marginEnd: 0 });
  });

  it.each([
    [360, 328, 1],
    [411, 379, 1],
    [411, 379, 1.3],
  ])('keeps one row on a %s dp screen (a %s dp card) at %s× text', async (window, card, scale) => {
    atScale(scale, window);
    await renderWithI18n(toCampus({ driver: { name: LONG, verified: true } }));
    await layoutCard(card);
    expect(screen.getByTestId('trip-card-driver')).toHaveStyle({
      flexDirection: 'row',
      alignItems: 'center',
    });
    expect(screen.getByTestId('trip-card-name')).toHaveStyle({ flex: 1 });
  });

  // Review (B30, round 2): the threshold held at 100 % only. The long word, the check and the chip's text
  // grow with the text size, so on a 360 dp screen (a 328 dp card) at 130 % the name kept about 96 dp for
  // "Christophe-", which then needs about 117 dp, and at 150 % about 88 dp for about 135: broken mid-word
  // again. The text-dependent parts of the threshold scale with the text size, the same on every card.
  it.each([1.3, 1.5])(
    'stacks the driver row on a 360 dp screen (a 328 dp card) at %s× text',
    async (scale) => {
      atScale(scale, 360);
      await renderWithI18n(toCampus({ driver: { name: LONG, verified: true } }));
      await layoutCard(328);
      expect(screen.getByTestId('trip-card-driver')).toHaveStyle({
        flexDirection: 'column',
        alignItems: 'flex-start',
      });
      expect(screen.getByTestId('trip-card-name')).toHaveStyle({ alignSelf: 'stretch' });
    },
  );

  // Review (B30, round 2): until the card's first layout event the row was side by side, so the first
  // frame on a narrow phone showed the mid-word break. The width is seeded from the window less the two
  // screen gutters, and the layout event refines it.
  it('stacks the driver row on a 320 dp window at 1× text before any layout event', async () => {
    atScale(1, 320);
    await renderWithI18n(toCampus({ driver: { name: LONG, verified: true } }));
    expect(screen.getByTestId('trip-card-driver')).toHaveStyle({
      flexDirection: 'column',
      alignItems: 'flex-start',
    });
    expect(screen.getByTestId('trip-card-name')).toHaveStyle({ alignSelf: 'stretch' });
  });

  // Device proof (04-cards-font200-320dp): at 200 % on a 320 dp screen the name block between the avatar
  // and the chip shrank to about 61 dp and broke "Kar / im …". At the large text sizes the row stacks, as
  // the Foundations-Type board draws it (07 §5.5, S0-65: "the name, then the seats chip"; "Nothing sits
  // side by side that could collide"): the avatar, then the full name on the row's whole width, then the
  // chip, the chevron still at the end.
  it.each([
    ['to', toCampus],
    ['from', fromCampus],
  ] as const)('%s a campus at 200 %% text: avatar, name, chip stacked', async (_, card) => {
    atScale(2);
    await renderWithI18n(card({ driver: { name: LONG, verified: true } }));
    const name = screen.getByTestId('trip-card-name');
    expect(name).not.toHaveStyle({ flex: 1 });
    expect(name).toHaveStyle({ alignSelf: 'stretch' });
    expect(screen.getByTestId('trip-card-driver')).toHaveStyle({
      flex: 1,
      flexDirection: 'column',
      alignItems: 'flex-start',
      marginEnd: 12,
    });
    expect(screen.getByTestId('trip-card-seats')).toHaveStyle({ marginStart: 0, marginEnd: 0 });
    expect(screen.getByText(new RegExp(`^${SHOWN}`)).props.numberOfLines).toBe(2);
    const texts = visibleTexts();
    expect(texts.indexOf('2 left')).toBeGreaterThan(texts.findIndex((t) => t.startsWith(SHOWN)));
    expect(texts.indexOf('2 left')).toBeLessThan(texts.lastIndexOf(glyph('chevron.next')));
    expect(
      screen.getByRole('button', { name: `${LONG}, Verified, 2 seats left` }),
    ).toBeOnTheScreen();
  });

  it.each([1, 1.5])('keeps one row at %s× text, the same on every card', async (scale) => {
    atScale(scale);
    await renderWithI18n(toCampus());
    expect(screen.getByTestId('trip-card-driver')).toHaveStyle({
      flexDirection: 'row',
      alignItems: 'center',
    });
    expect(screen.getByTestId('trip-card-name')).toHaveStyle({ flex: 1 });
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
    expect(screen.getByText('Leaves CST 17:30')).toHaveStyle({
      fontSize: 22,
      lineHeight: 28,
      color: sys.primary,
    });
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

describe('TripCard, the sheet form with no onPress (05 M26 peek, S0-66; B31)', () => {
  it('shows the two rows as text read as the card, and only the driver row is a button', async () => {
    await renderWithI18n(toCampus({ onPress: undefined }));
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Karim Haddad, Verified, 2 seats left' }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(CARD)).toHaveProp('accessibilityRole', 'text');
    expect(screen.getByText(RANGE)).toBeOnTheScreen();
    expect(screen.getByText('07:55')).toBeOnTheScreen();
  });

  it('drops the results box: no outline and no radius, the line above the driver row stays', async () => {
    await renderWithI18n(toCampus({ onPress: undefined }));
    expect(screen.getByTestId('trip-card')).toHaveStyle({ borderWidth: 0, borderRadius: 0 });
    expect(screen.getByTestId('trip-card-divider')).toHaveStyle({ height: 1 });
  });
});
