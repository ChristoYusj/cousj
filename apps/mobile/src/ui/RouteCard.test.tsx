// RouteCard (07 §5.2, S0-68 "F2 A route card"; 05 §4.6): where from and where to as one card, two pressable
// rows with captions joined by a dotted line, and a 48 dp swap button that flips the direction and says the
// new order. Queried by role and name; the rows' 64 dp and the swap's 48 dp checked on the styles.
import { tokens } from '@cousj/design-tokens';
import { icons } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget, touchTarget } from '../test/touch-target';
import { RouteCard, type TripDirection } from './RouteCard';

const CAMPUS = 'CST Mar Roukoz';
const PLACE = 'Gemmayzeh, near the stairs';
const { sys } = tokens.color;

const handlers = { onPressPlace: jest.fn(), onPressCampus: jest.fn() };

function Card({
  initial = 'to_campus',
  place = PLACE,
}: {
  initial?: TripDirection;
  place?: string;
}) {
  const [direction, setDirection] = useState<TripDirection>(initial);
  return (
    <RouteCard
      direction={direction}
      campus={CAMPUS}
      place={place}
      onChangeDirection={setDirection}
      {...handlers}
    />
  );
}

/** The words on the card, without the icon font's glyphs (private-use characters). */
const words = () => visibleTexts().filter((text) => !/^\p{Co}+$/u.test(text));
const names = () =>
  screen.getAllByRole('button').map((button) => button.props.accessibilityLabel as string);

describe('RouteCard (07 §5.2)', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    // React Native's Jest preset already mocks it: clear the calls of the test before.
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    announce.mockClear();
    handlers.onPressPlace.mockClear();
    handlers.onPressCampus.mockClear();
  });
  afterEach(() => jest.restoreAllMocks());

  it('to the campus: the pickup point, then the campus, then the swap button', async () => {
    await renderWithI18n(<Card />);
    expect(names()).toEqual([
      `From ${PLACE}. Change the pickup point`,
      `To ${CAMPUS}. Change the campus`,
      `Swap the direction: from ${CAMPUS}`,
    ]);
    expect(words()).toEqual(['From · pickup point', PLACE, 'To · campus', CAMPUS]);
  });

  it('from the campus: the campus, then the drop-off point', async () => {
    await renderWithI18n(<Card initial="from_campus" />);
    expect(names()).toEqual([
      `From ${CAMPUS}. Change the campus`,
      `To ${PLACE}. Change the drop-off point`,
      `Swap the direction: to ${CAMPUS}`,
    ]);
    expect(words()).toEqual(['From · campus', CAMPUS, 'To · drop-off point', PLACE]);
  });

  it('swaps the direction, the rows trading places, and says the new order once', async () => {
    await renderWithI18n(<Card />);
    await fireEvent.press(
      screen.getByRole('button', { name: `Swap the direction: from ${CAMPUS}` }),
    );
    expect(words()).toEqual(['From · campus', CAMPUS, 'To · drop-off point', PLACE]);
    expect(announce.mock.calls).toEqual([[`Now from ${CAMPUS} to ${PLACE}`, { queue: true }]]);
    await fireEvent.press(screen.getByRole('button', { name: `Swap the direction: to ${CAMPUS}` }));
    expect(words()).toEqual(['From · pickup point', PLACE, 'To · campus', CAMPUS]);
    expect(announce.mock.calls[1]).toEqual([`Now from ${PLACE} to ${CAMPUS}`, { queue: true }]);
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('opens the point and the campus from their rows', async () => {
    await renderWithI18n(<Card />);
    await fireEvent.press(
      screen.getByRole('button', { name: `From ${PLACE}. Change the pickup point` }),
    );
    expect(handlers.onPressPlace).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: `To ${CAMPUS}. Change the campus` }));
    expect(handlers.onPressCampus).toHaveBeenCalledTimes(1);
  });

  it('has rows of at least 64 dp and a 48 dp swap button', async () => {
    await renderWithI18n(<Card />);
    const [point, campus, swap] = screen.getAllByRole('button');
    for (const row of [point, campus]) {
      expect(row).toBeDefined();
      if (row === undefined) continue;
      expectTouchTarget(row);
      expect(touchTarget(row).height).toBeGreaterThanOrEqual(tokens.space['10']);
    }
    expect(swap).toBeDefined();
    if (swap !== undefined) expectTouchTarget(swap);
  });

  it('is white with a 1 dp outline at radius 16; the swap button white with an outlineVariant edge', async () => {
    await renderWithI18n(<Card />);
    expect(screen.getByTestId('route-card')).toHaveStyle({
      backgroundColor: sys.surface,
      borderWidth: 1,
      borderColor: sys.outline,
      borderRadius: tokens.radius.md,
    });
    expect(screen.getByTestId('route-card-swap-container')).toHaveStyle({
      backgroundColor: sys.surface,
      borderWidth: 1,
      borderColor: sys.outlineVariant,
    });
  });

  it('joins the two marks with a 2 dp dotted outline line', async () => {
    await renderWithI18n(<Card />);
    const dots = screen.getAllByTestId('route-card-dots', { includeHiddenElements: true });
    expect(dots).toHaveLength(2);
    for (const line of dots) {
      expect(line).toHaveStyle({
        borderStyle: 'dotted',
        borderStartWidth: 2,
        borderColor: sys.outline,
      });
    }
  });

  it('draws captions in the caption role and the values in body, two lines at most', async () => {
    await renderWithI18n(<Card />);
    expect(screen.getByText('To · campus')).toHaveStyle({
      fontSize: tokens.font.role.caption.ios.fontSize,
      color: sys.onSurfaceVariant,
    });
    expect(screen.getByText(PLACE)).toHaveStyle({ fontSize: tokens.font.role.body.ios.fontSize });
    expect(screen.getByText(PLACE)).toHaveProp('numberOfLines', 2);
  });

  it('keeps a long place whole in its row name though the value shows two lines', async () => {
    const long =
      'Mar Mikhael, the blue gate after the bakery, second street on the left past the stairs';
    await renderWithI18n(<Card place={long} />);
    expect(
      screen.getByRole('button', { name: `From ${long}. Change the pickup point` }),
    ).toBeOnTheScreen();
  });

  it('hides the marks from the screen reader', async () => {
    await renderWithI18n(<Card />);
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('draws its captions and names in the pseudo-locale', async () => {
    await renderWithI18n(<Card />, { pseudo: true });
    expect(words()[0]).toMatch(/^\[Ƒŕóɱ · þíçķúþ þóíñţ~+\]$/);
    expect(names()[2]).toMatch(/^\[Šŵáþ ţĥé ðíŕéçţíóñ: ƒŕóɱ CST Mar Roukoz~+\]$/);
  });
});

// The driver's card on M16 (S0-100; 05 M16; the S7-Route boards): "From · your start" and "To · where you're
// heading", the driver's own end a navy circle with the car glyph, and 05's prompt while the point is empty.
describe('RouteCard for the driver (05 M16, S0-100)', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    announce.mockClear();
    handlers.onPressPlace.mockClear();
    handlers.onPressCampus.mockClear();
  });
  afterEach(() => jest.restoreAllMocks());

  function DriverCard({
    place = null,
    campus = CAMPUS,
  }: {
    place?: string | null;
    campus?: string | null;
  }) {
    const [direction, setDirection] = useState<TripDirection>('to_campus');
    return (
      <RouteCard
        forDriver
        direction={direction}
        campus={campus}
        place={place}
        onChangeDirection={setDirection}
        {...handlers}
      />
    );
  }
  /** The character MaterialCommunityIcons draws for an icon of the semantic map. */
  const glyph = (name: keyof typeof icons) =>
    String.fromCodePoint(
      (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons[name].mdi ?? ''] ?? 0,
    );

  it("names the driver's start and where the driver is heading", async () => {
    await renderWithI18n(<DriverCard place="Zouk Mosbeh, main road" />);
    expect(words()).toEqual(['From · your start', 'Zouk Mosbeh, main road', 'To · campus', CAMPUS]);
    expect(names()[0]).toBe('From Zouk Mosbeh, main road. Change the point');
    await fireEvent.press(
      screen.getByRole('button', { name: `Swap the direction: from ${CAMPUS}` }),
    );
    expect(words()).toEqual([
      'From · campus',
      CAMPUS,
      "To · where you're heading",
      'Zouk Mosbeh, main road',
    ]);
    expect(names()[1]).toBe('To Zouk Mosbeh, main road. Change the point');
  });

  it("shows 05's prompt for an empty point, in either direction", async () => {
    await renderWithI18n(<DriverCard />);
    expect(words()).toEqual(['From · your start', 'Where do you start?', 'To · campus', CAMPUS]);
    expect(names()[0]).toBe('Where do you start? Choose the point');
    await fireEvent.press(
      screen.getByRole('button', { name: `Swap the direction: from ${CAMPUS}` }),
    );
    expect(words()).toEqual([
      'From · campus',
      CAMPUS,
      "To · where you're heading",
      'Where are you heading?',
    ]);
    expect(names()[1]).toBe('Where are you heading? Choose the point');
  });

  // The review: the empty point's prompt is not a place, so the swap says the direction alone.
  it('says the new direction without a place when the point is empty', async () => {
    await renderWithI18n(<DriverCard />);
    await fireEvent.press(
      screen.getByRole('button', { name: `Swap the direction: from ${CAMPUS}` }),
    );
    expect(announce.mock.calls).toEqual([[`From ${CAMPUS}`, { queue: true }]]);
    await fireEvent.press(screen.getByRole('button', { name: `Swap the direction: to ${CAMPUS}` }));
    expect(announce.mock.calls[1]).toEqual([`To ${CAMPUS}`, { queue: true }]);
  });

  it("draws the driver's end as a navy circle with the car glyph, not the teal dot", async () => {
    await renderWithI18n(<DriverCard place="Zouk Mosbeh, main road" />);
    const mark = screen.getByTestId('route-card-driver-mark', { includeHiddenElements: true });
    expect(mark).toHaveStyle({ backgroundColor: sys.primary, borderRadius: tokens.radius.full });
    expect(mark).toHaveTextContent(glyph('pin.driver'));
    expect(
      screen.queryByTestId('route-card-point-mark', { includeHiddenElements: true }),
    ).toBeNull();
  });

  it("draws a passenger's end as the teal dot, not the car (the check above can fail)", async () => {
    await renderWithI18n(<Card />);
    expect(
      screen.getByTestId('route-card-point-mark', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByTestId('route-card-driver-mark', { includeHiddenElements: true }),
    ).toBeNull();
  });

  // 05 M16: the campus row stays on the card while empty and opens the campus list. Its prompt ("Which
  // campus?") has no key yet (waiting), so the row shows its caption alone and is named by it; with no
  // campus there is no direction to swap to, so the swap button waits too.
  it('keeps an empty campus row that opens the campus list, named by its caption', async () => {
    await renderWithI18n(<DriverCard campus={null} />);
    expect(words()).toEqual(['From · your start', 'Where do you start?', 'To · campus']);
    expect(names()).toEqual(['Where do you start? Choose the point', 'To · campus']);
    await fireEvent.press(screen.getByRole('button', { name: 'To · campus' }));
    expect(handlers.onPressCampus).toHaveBeenCalledTimes(1);
  });
});

// The passenger's card on M22 (05 M22, S0-68; B30) before M17 has set the point: the copy draft has no
// prompt for it (waiting), so the row shows its caption alone and is named by it, as M16's empty campus row.
describe('RouteCard for the passenger with no point yet (05 M22)', () => {
  beforeEach(() => {
    handlers.onPressPlace.mockClear();
    handlers.onPressCampus.mockClear();
  });

  function EmptyPoint() {
    const [direction, setDirection] = useState<TripDirection>('to_campus');
    return (
      <RouteCard
        direction={direction}
        campus={CAMPUS}
        place={null}
        onChangeDirection={setDirection}
        {...handlers}
      />
    );
  }

  it('names the empty point row by its caption, in either direction, and opens the point', async () => {
    await renderWithI18n(<EmptyPoint />);
    expect(words()).toEqual(['From · pickup point', 'To · campus', CAMPUS]);
    expect(names()[0]).toBe('From · pickup point');
    await fireEvent.press(screen.getByRole('button', { name: 'From · pickup point' }));
    expect(handlers.onPressPlace).toHaveBeenCalledTimes(1);
    await fireEvent.press(
      screen.getByRole('button', { name: `Swap the direction: from ${CAMPUS}` }),
    );
    expect(names()[1]).toBe('To · drop-off point');
  });
});
