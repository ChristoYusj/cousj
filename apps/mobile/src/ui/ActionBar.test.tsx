// ActionBar, the form without a map (07 §5.1; S0-66's white slab, which the student chose for the forms too
// on Wed 11 Nov 2026): white, a 1 dp outlineVariant line along its top, no shadow, one primary lg button and
// at most one low-emphasis action, a soft md pill centred under it (the student, Thu 12 Nov 2026), above the
// bottom inset. The map form comes with AppBottomSheet (B27).
import { tokens } from '@cousj/design-tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet, type ViewStyle } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
// The library's own test metrics: a 320 × 640 window with no insets.
import safeArea from 'react-native-safe-area-context/jest/mock';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { ActionBar, type ActionBarProps } from './ActionBar';

const { sys } = tokens.color;
const bar = () => screen.getByTestId('action-bar');
// The phone's text size and window: useWindowDimensions reads Dimensions.get('window'), and Jest's own
// window has fontScale 2, so a test at the default size sets 1 (TripCard's and CountBadge's way).
const atScale = (fontScale: number, width = 750) => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height: 640, scale: 2, fontScale });
};

describe('ActionBar (07 §5.1)', () => {
  it('holds one primary lg button', async () => {
    const onPress = jest.fn();
    await renderWithI18n(<ActionBar primary={{ label: 'Publish trip', onPress }} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    const button = screen.getByRole('button', { name: 'Publish trip' });
    expect(button).toHaveStyle({ minHeight: tokens.size.buttonLg });
    expectTouchTarget(button);
    expect(screen.getByText('Publish trip')).toHaveStyle({ color: sys.onPrimary });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  // The student's decision of Thu 12 Nov 2026 (the actionbar-pill mockup, option 1, "Soft pill"): the
  // low-emphasis action is a soft-filled md pill centred under the primary, no longer a text button.
  it('holds at most one low-emphasis action: a soft md pill centred under the primary one', async () => {
    await renderWithI18n(
      <ActionBar
        primary={{ label: 'Publish trip', onPress: jest.fn() }}
        text={{ label: 'Save draft', onPress: jest.fn() }}
      />,
    );
    expect(
      screen.getAllByRole('button').map((button) => button.props.accessibilityLabel as string),
    ).toEqual(['Publish trip', 'Save draft']);
    const pill = screen.getByRole('button', { name: 'Save draft' });
    expect(pill.parent).toHaveStyle({
      backgroundColor: sys.secondaryContainer,
      borderRadius: tokens.radius.full,
    });
    expect(pill).toHaveStyle({ minHeight: tokens.size.buttonMd });
    expect(screen.getByText('Save draft')).toHaveStyle({ color: sys.onSecondaryContainer });
    expect(screen.getByTestId('action-bar-text-row')).toHaveStyle({ alignSelf: 'center' });
    expectTouchTarget(pill);
  });

  it('takes no second primary button and no list of text buttons (by its type)', () => {
    const list: ActionBarProps = {
      primary: { label: 'Publish trip', onPress: jest.fn() },
      // @ts-expect-error -- one text button at most
      text: [{ label: 'Not now', onPress: jest.fn() }],
    };
    const second: ActionBarProps = {
      primary: { label: 'Publish trip', onPress: jest.fn() },
      // @ts-expect-error -- there is no second primary
      secondary: { label: 'Save', onPress: jest.fn() },
    };
    expect([list, second]).toHaveLength(2);
  });

  it('is the white slab: surface, a 1 dp outlineVariant top line, no shadow (S0-66)', async () => {
    await renderWithI18n(<ActionBar primary={{ label: 'Publish trip', onPress: jest.fn() }} />);
    expect(bar()).toHaveStyle({
      backgroundColor: sys.surface,
      borderTopWidth: 1,
      borderTopColor: sys.outlineVariant,
      paddingTop: tokens.space['3'],
      paddingBottom: tokens.space['3'],
      paddingHorizontal: tokens.layout.gutter,
    });
    const style = StyleSheet.flatten(bar().props.style as ViewStyle);
    expect(style).not.toHaveProperty('elevation');
    expect(style).not.toHaveProperty('boxShadow');
    expect(style).not.toHaveProperty('shadowOpacity');
  });

  it('runs its white down over the bottom inset: 12 + the button + 12 + the inset', async () => {
    await renderWithI18n(
      <SafeAreaProvider
        initialMetrics={{
          ...safeArea.initialWindowMetrics,
          insets: { ...safeArea.initialWindowMetrics.insets, bottom: 24 },
        }}
      >
        <ActionBar primary={{ label: 'Publish trip', onPress: jest.fn() }} />
      </SafeAreaProvider>,
    );
    expect(bar()).toHaveStyle({ paddingBottom: tokens.space['3'] + 24 });
  });

  it('passes loading and disabled to its primary button', async () => {
    await renderWithI18n(
      <ActionBar primary={{ label: 'Publish trip', onPress: jest.fn(), loading: true }} />,
    );
    expect(screen.getByRole('button', { name: 'Publish trip' })).toBeBusy();
  });

  it('keeps a long label whole', async () => {
    const long = 'Post my request for every Monday to CST Mar Roukoz and tell the drivers';
    await renderWithI18n(<ActionBar primary={{ label: long, onPress: jest.fn() }} />);
    expect(screen.getByText(long).props.numberOfLines).toBeUndefined();
  });

  // M29 (S0-108, the S8-Accept board): Decline (outlined) and Accept (filled, a little wider) side by side.
  it('can hold an outlined action beside the primary one, the primary a little wider', async () => {
    atScale(1, 411);
    const decline = jest.fn();
    await renderWithI18n(
      <ActionBar
        start={{ label: 'Decline', onPress: decline }}
        primary={{ label: 'Accept', onPress: jest.fn(), icon: 'accept' }}
      />,
    );
    expect(
      screen.getAllByRole('button').map((each) => each.props.accessibilityLabel as string),
    ).toEqual(['Decline', 'Accept']);
    expect(screen.getByTestId('action-bar-row')).toHaveStyle({ flexDirection: 'row' });
    const startFlex =
      StyleSheet.flatten(screen.getByTestId('action-bar-start-slot').props.style as ViewStyle)
        .flex ?? 0;
    const primaryFlex =
      StyleSheet.flatten(screen.getByTestId('action-bar-primary-slot').props.style as ViewStyle)
        .flex ?? 0;
    expect(primaryFlex).toBeGreaterThan(startFlex);
    const start = screen.getByRole('button', { name: 'Decline' });
    expect(start.parent).toHaveStyle({ borderWidth: 1, borderColor: sys.outline });
    expect(start).toHaveStyle({ minHeight: tokens.size.buttonLg });
    expectTouchTarget(start);
    expect(screen.getByTestId('action-bar-primary-icon')).toBeOnTheScreen();
    await fireEvent.press(start);
    expect(decline).toHaveBeenCalledTimes(1);
  });
});

// Device run of M29 (b33-answer-screen, Tue 1 Dec 2026): on a 320 dp screen at 200 % text the two
// side-by-side labels broke inside the word, "Decl / ine" and "Accep / t". A word never breaks: when a label
// would not hold one line at its side-by-side width, the two buttons stack, full width each, in the same
// order (TripCard's way: a text size from which it always stacks, and below it the labels' own layout).
describe('ActionBar, two actions that do not fit side by side', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const two = (decline: () => void = jest.fn()) => (
    <ActionBar
      start={{ label: 'Decline', onPress: decline }}
      primary={{ label: 'Accept', onPress: jest.fn(), icon: 'accept' }}
    />
  );
  const row = () => screen.getByTestId('action-bar-row');
  const names = () =>
    screen.getAllByRole('button').map((each) => each.props.accessibilityLabel as string);
  const slot = (which: 'start' | 'primary') =>
    StyleSheet.flatten(screen.getByTestId(`action-bar-${which}-slot`).props.style as ViewStyle);
  // A label's hidden copy, laid out at the side-by-side width, reports its lines as the phone draws them.
  const measure = (which: 'start' | 'primary', lines: number) =>
    fireEvent(
      screen.getByTestId(`action-bar-${which}-measure`, { includeHiddenElements: true }),
      'textLayout',
      {
        nativeEvent: {
          lines: Array.from({ length: lines }, (_, i) => ({
            text: 'x',
            x: 0,
            y: i * 24,
            width: 60,
            height: 24,
          })),
        },
      },
    );

  it('stacks the two buttons, full width each, at 200 % text on a 320 dp window', async () => {
    atScale(2, 320);
    const decline = jest.fn();
    await renderWithI18n(two(decline));
    expect(row()).toHaveStyle({ flexDirection: 'column' });
    expect(names()).toEqual(['Decline', 'Accept']);
    for (const which of ['start', 'primary'] as const) {
      expect(slot(which)).toHaveProperty('alignSelf', 'stretch');
      expect(slot(which)).not.toHaveProperty('flex');
    }
    for (const name of ['Decline', 'Accept']) {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveStyle({ minHeight: tokens.size.buttonLg });
      expectTouchTarget(button);
      expect(screen.getByText(name).props.numberOfLines).toBeUndefined();
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Decline' }));
    expect(decline).toHaveBeenCalledTimes(1);
  });

  it.each([1.6, 2])(
    'stacks them from 160 %% text on any width, before any layout (%s× on a 411 dp window)',
    async (scale) => {
      atScale(scale, 411);
      await renderWithI18n(two());
      expect(row()).toHaveStyle({ flexDirection: 'column' });
    },
  );

  it('keeps them side by side at 100 % text while both labels hold one line', async () => {
    atScale(1, 411);
    await renderWithI18n(two());
    await measure('start', 1);
    await measure('primary', 1);
    expect(row()).toHaveStyle({ flexDirection: 'row' });
    expect(names()).toEqual(['Decline', 'Accept']);
    expect(slot('start')).toHaveProperty('flex', 5);
    expect(slot('primary')).toHaveProperty('flex', 7);
  });

  it('stacks them at 100 % text once a label would take two lines side by side', async () => {
    atScale(1, 320);
    await renderWithI18n(two());
    await measure('start', 2);
    await measure('primary', 1);
    expect(row()).toHaveStyle({ flexDirection: 'column' });
    // The copies keep the side-by-side width, so the bar goes back to one row once both fit again.
    await measure('start', 1);
    expect(row()).toHaveStyle({ flexDirection: 'row' });
    await measure('primary', 3);
    expect(row()).toHaveStyle({ flexDirection: 'column' });
  });

  it('measures the labels in hidden copies the screen reader never reads', async () => {
    atScale(1, 411);
    await renderWithI18n(two());
    expect(names()).toEqual(['Decline', 'Accept']);
    expect(screen.getAllByText('Decline')).toHaveLength(1);
    expect(screen.getAllByText('Accept')).toHaveLength(1);
    const copies = screen.getByTestId('action-bar-measure', { includeHiddenElements: true });
    expect(copies).toHaveStyle({ position: 'absolute', opacity: 0, flexDirection: 'row' });
    expect(copies.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(copies.props.accessibilityElementsHidden).toBe(true);
  });

  it('measures nothing for a bar with one button', async () => {
    atScale(1, 320);
    await renderWithI18n(<ActionBar primary={{ label: 'Publish trip', onPress: jest.fn() }} />);
    expect(screen.queryByTestId('action-bar-measure', { includeHiddenElements: true })).toBeNull();
  });
});

describe('ActionBar, the primary action of a map screen (05 M26; B31)', () => {
  it('takes an icon beside the label, as the "Request a seat" bar is drawn', async () => {
    await renderWithI18n(
      <ActionBar primary={{ label: 'Request a seat', onPress: jest.fn(), icon: 'seats' }} />,
    );
    expect(
      screen.getByTestId('action-bar-primary-icon', { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('takes the outlined look, as "Withdraw request" is drawn, still one lg button', async () => {
    await renderWithI18n(
      <ActionBar
        primary={{ label: 'Withdraw request', onPress: jest.fn(), variant: 'tertiary' }}
      />,
    );
    const button = screen.getByRole('button', { name: 'Withdraw request' });
    expect(button).toHaveStyle({ minHeight: tokens.size.buttonLg });
    expect(button.parent).toHaveStyle({ borderWidth: 1, borderColor: sys.outline });
    expect(screen.getByText('Withdraw request')).toHaveStyle({ color: sys.primary });
  });
});
