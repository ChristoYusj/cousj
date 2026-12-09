// EmptyState (07 §5.11, S0-59; 05 §4.1 S-EMPTY): no art and no title. Centred, the 48 dp icon tile (not
// read), one line in the body role, ink, at most 280 dp wide, then at most two 48 dp actions: the primary
// filled, the secondary outlined, side by side as the S2-Welcome board draws them. No action for the Inbox
// (M43). Queried by role and name; the 48 dp target checked on the styles.
import { tokens } from '@cousj/design-tokens';
import { icons, type AppIconName } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { EmptyState } from './EmptyState';

const { ext, sys } = tokens.color;
const ID = 'empty-state';
// 07 §5.11's table: My trips, Upcoming (M12) and the Inbox (M43).
const NO_TRIPS = 'No trips in the next 7 days.';
const NO_NOTIFICATIONS = 'No notifications. Trip updates and requests will appear here.';
const FIND = 'Find a ride';
const OFFER = 'Offer a ride';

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

describe('EmptyState: the tile and the one line (07 §5.11, S0-59)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is centred, 16 dp between the tile, the line and the actions', async () => {
    await renderWithI18n(<EmptyState icon="tab.trips" text={NO_TRIPS} />);
    expect(screen.getByTestId(ID)).toHaveStyle({ alignItems: 'center', gap: tokens.space['4'] });
  });

  it('holds the 48 dp white tile with the named glyph in navy, 24 dp, not read', async () => {
    await renderWithI18n(<EmptyState icon="tab.trips" text={NO_TRIPS} />);
    const tile = screen.getByTestId(`${ID}-tile`, { includeHiddenElements: true });
    expect(tile).toHaveStyle({
      width: tokens.size.iconTile,
      height: tokens.size.iconTile,
      borderRadius: tokens.radius.tile,
      backgroundColor: ext.iconTile,
    });
    expect(icon('tab.trips')).toHaveStyle({ color: ext.onIconTile, fontSize: tokens.size.iconMd });
    expect(isHiddenFromAccessibility(tile)).toBe(true);
    expect(isHiddenFromAccessibility(icon('tab.trips'))).toBe(true);
    expect(screen.queryByRole('image')).toBeNull();
  });

  it.each(['ios', 'android'] as const)(
    'on %s the line is the body role, ink, centred, at most 280 dp wide',
    async (os) => {
      jest.replaceProperty(Platform, 'OS', os);
      await renderWithI18n(<EmptyState icon="tab.trips" text={NO_TRIPS} />);
      const { fontSize, lineHeight, fontWeight } = tokens.font.role.body[os];
      expect({ fontSize, lineHeight }).toEqual(
        os === 'ios' ? { fontSize: 17, lineHeight: 22 } : { fontSize: 16, lineHeight: 24 },
      );
      expect(screen.getByText(NO_TRIPS)).toHaveStyle({
        fontSize,
        lineHeight,
        fontWeight,
        color: sys.onSurface,
        textAlign: 'center',
        maxWidth: 280,
      });
    },
  );

  it('has no title and never cuts its line', async () => {
    await renderWithI18n(<EmptyState icon="tab.trips" text={NO_TRIPS} />);
    expect(screen.queryByRole('header')).toBeNull();
    expect(screen.getByText(NO_TRIPS).props.numberOfLines).toBeUndefined();
    expect(words()).toEqual([NO_TRIPS]);
  });

  // M23 (B30): the line "07:30 – 08:30" has a spoken form in the copy draft, "between 07:30 and 08:30".
  it('reads its line by the spoken form when one is given, and by its words otherwise', async () => {
    const shown = 'No driver matches yet for 07:30 – 08:30 to CXA North Hill.';
    const said = 'No driver matches yet between 07:30 and 08:30 to CXA North Hill.';
    await renderWithI18n(<EmptyState icon="action.find" text={shown} textA11y={said} />);
    expect(screen.getByText(shown)).toHaveProp('accessibilityLabel', said);
    expect(screen.getByLabelText(said)).toBeOnTheScreen();
    await screen.unmount();
    await renderWithI18n(<EmptyState icon="tab.trips" text={NO_TRIPS} />);
    expect(screen.getByText(NO_TRIPS).props.accessibilityLabel).toBeUndefined();
  });
});

describe('EmptyState: its actions (07 §5.11, §5.1)', () => {
  it('with no action holds no button: the Inbox (M43)', async () => {
    await renderWithI18n(<EmptyState icon="inbox" text={NO_NOTIFICATIONS} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByTestId(`${ID}-actions`)).toBeNull();
    expect(words()).toEqual([NO_NOTIFICATIONS]);
  });

  it('the primary action is the filled button, and a press calls it', async () => {
    const onFind = jest.fn();
    await renderWithI18n(
      <EmptyState icon="tab.chats" text={NO_TRIPS} primary={{ label: FIND, onPress: onFind }} />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(fill(FIND)).toHaveStyle({ backgroundColor: sys.primary, borderWidth: 0 });
    expect(screen.getByText(FIND)).toHaveStyle({ color: sys.onPrimary });
    await fireEvent.press(screen.getByRole('button', { name: FIND }));
    expect(onFind).toHaveBeenCalledTimes(1);
  });

  it('the secondary action is outlined in 1 dp, navy on white, and a press calls it', async () => {
    const onFind = jest.fn();
    const onOffer = jest.fn();
    await renderWithI18n(
      <EmptyState
        icon="tab.trips"
        text={NO_TRIPS}
        primary={{ label: FIND, onPress: onFind }}
        secondary={{ label: OFFER, onPress: onOffer }}
      />,
    );
    expect(fill(OFFER)).toHaveStyle({
      backgroundColor: sys.surface,
      borderWidth: 1,
      borderColor: sys.outline,
    });
    expect(screen.getByText(OFFER)).toHaveStyle({ color: sys.primary });
    await fireEvent.press(screen.getByRole('button', { name: OFFER }));
    expect(onOffer).toHaveBeenCalledTimes(1);
    expect(onFind).not.toHaveBeenCalled();
  });

  it('draws the line, then the primary, then the secondary, both at least 48 dp', async () => {
    await renderWithI18n(
      <EmptyState
        icon="tab.trips"
        text={NO_TRIPS}
        primary={{ label: FIND, onPress: jest.fn() }}
        secondary={{ label: OFFER, onPress: jest.fn() }}
      />,
    );
    expect(words()).toEqual([NO_TRIPS, FIND, OFFER]);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    expect(buttons.map((button) => button.props.accessibilityLabel as string)).toEqual([
      FIND,
      OFFER,
    ]);
    buttons.forEach((button) => expectTouchTarget(button));
  });

  it('puts the actions side by side, 12 dp apart, and lets them wrap', async () => {
    await renderWithI18n(
      <EmptyState
        icon="tab.trips"
        text={NO_TRIPS}
        primary={{ label: FIND, onPress: jest.fn() }}
        secondary={{ label: OFFER, onPress: jest.fn() }}
      />,
    );
    expect(screen.getByTestId(`${ID}-actions`)).toHaveStyle({
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: tokens.space['3'],
    });
  });

  it('gives each button its own test id, under the state’s (as the ActionBar does)', async () => {
    await renderWithI18n(
      <>
        <EmptyState
          icon="tab.trips"
          text={NO_TRIPS}
          primary={{ label: FIND, onPress: jest.fn() }}
          secondary={{ label: OFFER, onPress: jest.fn() }}
        />
        <EmptyState
          icon="tab.chats"
          text={NO_NOTIFICATIONS}
          primary={{ label: 'Post a ride request', onPress: jest.fn() }}
          testID="results"
        />
      </>,
    );
    expect(screen.getAllByTestId(`${ID}-primary`)).toHaveLength(1);
    expect(screen.getAllByTestId(`${ID}-secondary`)).toHaveLength(1);
    expect(screen.getByTestId(`${ID}-primary`)).toBe(screen.getByRole('button', { name: FIND }));
    expect(screen.getByTestId(`${ID}-secondary`)).toBe(screen.getByRole('button', { name: OFFER }));
    expect(screen.getAllByTestId('results-primary')).toHaveLength(1);
    expect(screen.queryByTestId('results-secondary')).toBeNull();
  });

  it('cannot take a secondary action alone: one primary, at most one secondary', async () => {
    await renderWithI18n(
      // @ts-expect-error -- a secondary action comes with a primary one (07 §5.11)
      <EmptyState
        icon="tab.trips"
        text={NO_TRIPS}
        secondary={{ label: OFFER, onPress: jest.fn() }}
      />,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
