// StatusStrip (07 §5.9, S0-67, S0-70, S0-71; 05 §4.6 "Banner"): the one strip style. Radius 8, the kind's
// container colour, a 2 dp bottom line in the darker tone, a 16 dp icon and 12/16 semibold text in the "on"
// colour, padded 8 × 12; the error kind in the secondary size with a 20 dp icon. A strip that acts is itself
// the button, at least 48 dp, read with its action. Without its line for S0-74's refused box and Home's
// strips (S0-87, S0-88). Queried by role and name; the 48 dp target checked on the styles.
import { tokens } from '@cousj/design-tokens';
import { icons, type AppIconName } from '@cousj/design-tokens/icons';
import { pseudoLocalize } from '@cousj/i18n';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { StatusStrip, type StripKind } from './StatusStrip';

const { ext, sys } = tokens.color;
const ID = 'strip';
const MOVED = 'Departure moved: 07:15 → 07:25';
const KEEP = 'Keep your seat or cancel for free';
const FAILED = "Couldn't refresh.";
const REFUSED = "This account can't use CoUSJ.";
const WAITING = '2 requests to answer';

/** The character MaterialCommunityIcons draws for a semantic name. */
const glyph = (name: AppIconName) =>
  String.fromCodePoint(
    (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons[name].mdi ?? ''] ?? 0,
  );
const icon = (name: AppIconName) => screen.getByText(glyph(name), { includeHiddenElements: true });
/** The words on the strip, without the icon font's glyphs (private-use characters). */
const words = () => visibleTexts().filter((text) => !/^\p{Co}+$/u.test(text));

describe('StatusStrip: the five kinds (07 §5.9)', () => {
  afterEach(() => jest.restoreAllMocks());

  const KINDS: [StripKind, string, string, string, AppIconName, string][] = [
    [
      'test',
      ext.testMode,
      ext.testModeBorder,
      ext.onTestMode,
      'testMode',
      'TEST MODE: fictitious money. No real payment happens.',
    ],
    [
      'warning',
      ext.warningContainer,
      ext.warning,
      ext.onWarningContainer,
      'promise.risk',
      'Departure is less than 2 hours away, so this counts as a late cancellation. Karim Haddad will be notified.',
    ],
    ['info', ext.infoContainer, ext.info, ext.onInfoContainer, 'edit', MOVED],
    [
      'neutral',
      sys.surfaceVariant,
      sys.outline,
      sys.onSurface,
      'offline',
      "You're offline. Showing what was last loaded (updated 07:12).",
    ],
    ['error', sys.errorContainer, sys.error, sys.onErrorContainer, 'status.error', FAILED],
  ];

  it.each(KINDS)(
    '%s: on %s with a 2 dp line in %s, its text and icon in %s',
    async (kind, fill, line, ink, name, text) => {
      await renderWithI18n(<StatusStrip kind={kind} text={text} testID={ID} />);
      expect(screen.getByTestId(ID)).toHaveStyle({
        backgroundColor: fill,
        borderRadius: tokens.radius.sm,
        borderBottomWidth: 2,
        borderBottomColor: line,
        paddingVertical: tokens.space['2'],
        paddingHorizontal: tokens.space['3'],
      });
      expect(screen.getByText(text)).toHaveStyle({ color: ink });
      expect(icon(name)).toHaveStyle({ color: ink });
      expect(isHiddenFromAccessibility(icon(name))).toBe(true);
    },
  );

  it.each(KINDS)('%s: plain, it is text and no button, and never cut', async (kind, ...rest) => {
    const text = rest[4];
    await renderWithI18n(<StatusStrip kind={kind} text={text} testID={ID} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('header')).toBeNull();
    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(screen.getByText(text).props.numberOfLines).toBeUndefined();
    expect(words()).toEqual([text]);
  });

  it.each(['ios', 'android'] as const)(
    'on %s the text is the chip role, 12/16, with a 16 dp icon (size.iconStrip, tokens v1.13)',
    async (os) => {
      jest.replaceProperty(Platform, 'OS', os);
      await renderWithI18n(<StatusStrip kind="info" text={MOVED} />);
      const { fontSize, lineHeight, fontWeight } = tokens.font.role.chip[os];
      expect({ fontSize, lineHeight }).toEqual({ fontSize: 12, lineHeight: 16 });
      expect(screen.getByText(MOVED)).toHaveStyle({ fontSize, lineHeight, fontWeight });
      expect(tokens.size.iconStrip).toBe(16);
      expect(icon('edit')).toHaveStyle({ fontSize: 16 });
    },
  );

  it.each(['ios', 'android'] as const)(
    'on %s the error kind is the secondary size, semibold, with a 20 dp icon (S0-71), not a header',
    async (os) => {
      jest.replaceProperty(Platform, 'OS', os);
      await renderWithI18n(<StatusStrip kind="error" text={FAILED} />);
      const { fontSize, lineHeight, fontWeight } = tokens.font.role.sectionTitle[os];
      expect({ fontSize, lineHeight }).toEqual(
        os === 'ios' ? { fontSize: 15, lineHeight: 20 } : { fontSize: 14, lineHeight: 20 },
      );
      expect(screen.getByText(FAILED)).toHaveStyle({ fontSize, lineHeight, fontWeight });
      expect(tokens.size.iconStripError).toBe(20);
      expect(icon('status.error')).toHaveStyle({ fontSize: 20 });
      expect(screen.queryByRole('header')).toBeNull();
    },
  );

  it('is a polite live region, and an assertive one for an error (05 §4.6)', async () => {
    await renderWithI18n(
      <>
        <StatusStrip kind="neutral" text={MOVED} testID="calm" />
        <StatusStrip kind="error" text={FAILED} testID="failed" />
      </>,
    );
    expect(screen.getByTestId('calm')).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(screen.getByTestId('failed')).toHaveProp('accessibilityLiveRegion', 'assertive');
  });

  it('shows a second line under the first, the same size in the regular weight', async () => {
    await renderWithI18n(<StatusStrip kind="info" text={MOVED} detail={KEEP} />);
    const { fontSize, lineHeight, fontWeight } = tokens.font.role.caption.ios;
    expect({ fontSize, lineHeight, fontWeight }).toEqual({
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '400',
    });
    expect(screen.getByText(KEEP)).toHaveStyle({
      fontSize,
      lineHeight,
      fontWeight,
      color: ext.onInfoContainer,
    });
    expect(screen.getByText(KEEP).props.numberOfLines).toBeUndefined();
    expect(words()).toEqual([MOVED, KEEP]);
  });

  it('draws another icon when the caller names one, in place of the kind’s', async () => {
    await renderWithI18n(<StatusStrip kind="info" icon="inbox" text={WAITING} />);
    expect(icon('inbox')).toHaveStyle({ color: ext.onInfoContainer, fontSize: 16 });
    expect(screen.queryByText(glyph('edit'), { includeHiddenElements: true })).toBeNull();
  });
});

describe('StatusStrip without its bottom line (S0-74, S0-87, S0-88)', () => {
  it('keeps its 2 dp line unless told otherwise', async () => {
    await renderWithI18n(<StatusStrip kind="error" text={REFUSED} testID={ID} />);
    expect(screen.getByTestId(ID)).toHaveStyle({ borderBottomWidth: 2 });
  });

  it('line={false}: the red refused box of the sign-in page has no line (S0-74)', async () => {
    await renderWithI18n(<StatusStrip kind="error" text={REFUSED} line={false} testID={ID} />);
    const box = screen.getByTestId(ID);
    expect(box).toHaveStyle({
      backgroundColor: sys.errorContainer,
      borderRadius: tokens.radius.sm,
      borderBottomWidth: 0,
    });
    expect(screen.getByText(REFUSED)).toHaveStyle({ color: sys.onErrorContainer });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('line={false}: Home’s offline strip has no line (S0-88)', async () => {
    await renderWithI18n(<StatusStrip kind="neutral" text={MOVED} line={false} testID={ID} />);
    expect(screen.getByTestId(ID)).toHaveStyle({
      backgroundColor: sys.surfaceVariant,
      borderBottomWidth: 0,
    });
  });

  it('line={false}: a strip that acts has no line either, and stays 48 dp (S0-87)', async () => {
    await renderWithI18n(
      <StatusStrip kind="info" text={WAITING} line={false} onPress={jest.fn()} />,
    );
    const button = screen.getByRole('button', { name: WAITING });
    expect(button).toHaveStyle({ backgroundColor: ext.infoContainer, borderBottomWidth: 0 });
    expectTouchTarget(button);
  });
});

describe('StatusStrip that acts: the strip is the button (07 §5.9)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('info with "Review": one button read with its two lines and its action, at least 48 dp', async () => {
    const onPress = jest.fn();
    await renderWithI18n(
      <StatusStrip kind="info" text={MOVED} detail={KEEP} action="review" onPress={onPress} />,
    );
    const name = `${MOVED}, ${KEEP}, Review`;
    const button = screen.getByRole('button', { name });
    expect(name).toMatch(/Departure moved.*Keep your seat.*Review/);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(words()).toEqual([MOVED, KEEP, 'Review']);
    expectTouchTarget(button);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is the strip itself: the kind’s colour, line and radius on the button, padded 12 and 8', async () => {
    await renderWithI18n(
      <StatusStrip kind="info" text={MOVED} action="review" onPress={jest.fn()} />,
    );
    expect(screen.getByRole('button', { name: `${MOVED}, Review` })).toHaveStyle({
      backgroundColor: ext.infoContainer,
      borderRadius: tokens.radius.sm,
      borderBottomWidth: 2,
      borderBottomColor: ext.info,
      minHeight: tokens.size.touchMin,
      paddingStart: tokens.space['3'],
      paddingEnd: tokens.space['2'],
    });
  });

  it('ends in its action word and a chevron in the "on" colour, the chevron not read', async () => {
    await renderWithI18n(
      <StatusStrip kind="info" text={MOVED} action="review" onPress={jest.fn()} />,
    );
    expect(screen.getByText('Review')).toHaveStyle({
      color: ext.onInfoContainer,
      fontSize: tokens.font.role.chip.ios.fontSize,
    });
    expect(icon('chevron.next')).toHaveStyle({ color: ext.onInfoContainer, fontSize: 16 });
    expect(isHiddenFromAccessibility(icon('chevron.next'))).toBe(true);
    expect(isHiddenFromAccessibility(icon('edit'))).toBe(true);
    expect(screen.queryByRole('image')).toBeNull();
  });

  it.each(['ios', 'android'] as const)(
    'error with "Try again" on %s: one button, the secondary size, 20 dp icons, assertive (S0-71)',
    async (os) => {
      jest.replaceProperty(Platform, 'OS', os);
      const onPress = jest.fn();
      await renderWithI18n(
        <StatusStrip kind="error" text={FAILED} action="retry" onPress={onPress} />,
      );
      const name = `${FAILED}, Try again`;
      const button = screen.getByRole('button', { name });
      expect(name).toMatch(/Couldn't refresh\..*Try again/);
      expect(button).toHaveProp('accessibilityLiveRegion', 'assertive');
      expectTouchTarget(button);
      const { fontSize, lineHeight } = tokens.font.role.sectionTitle[os];
      expect(screen.getByText(FAILED)).toHaveStyle({ fontSize, lineHeight });
      expect(screen.getByText('Try again')).toHaveStyle({
        fontSize,
        lineHeight,
        color: sys.onErrorContainer,
      });
      expect(icon('status.error')).toHaveStyle({ fontSize: 20 });
      expect(icon('chevron.next')).toHaveStyle({ fontSize: 20 });
      await fireEvent.press(button);
      expect(onPress).toHaveBeenCalledTimes(1);
    },
  );

  it('with no action word it is named by its text and keeps the chevron (S0-87)', async () => {
    const onPress = jest.fn();
    await renderWithI18n(<StatusStrip kind="info" text={WAITING} onPress={onPress} />);
    const button = screen.getByRole('button', { name: WAITING });
    expect(words()).toEqual([WAITING]);
    expect(icon('chevron.next')).toBeTruthy();
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows its action word in the pseudo-locale in full', async () => {
    await renderWithI18n(
      <StatusStrip kind="info" text={MOVED} action="review" onPress={jest.fn()} />,
      { pseudo: true },
    );
    const review = pseudoLocalize('Review');
    expect(screen.getByText(review).props.numberOfLines).toBeUndefined();
    expect(screen.getByRole('button', { name: `${MOVED}, ${review}` })).toBeOnTheScreen();
  });

  it('cannot take an action word without onPress: a plain strip holds no button', async () => {
    await renderWithI18n(
      // @ts-expect-error -- an action word belongs to a strip that acts (07 §5.9)
      <StatusStrip kind="info" text={MOVED} action="review" />,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(words()).toEqual([MOVED]);
  });
});
