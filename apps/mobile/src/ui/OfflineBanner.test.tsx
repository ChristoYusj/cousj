// OfflineBanner (05 §4.1 S-OFF, §4.6; 07 §5.9, S0-70): the neutral StatusStrip with 05's sentence and the
// time of the last load, no Retry (the app reconnects by itself), said once, politely: a live region on
// Android, one announcement on iOS. Without its line on Home (S0-88).
import { tokens } from '@cousj/design-tokens';
import { icons } from '@cousj/design-tokens/icons';
import { pseudoLocalize } from '@cousj/i18n';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { renderWithI18n } from '../test/render';
import { AppButton } from './AppButton';
import { OfflineBanner } from './OfflineBanner';

const { sys } = tokens.color;
const ID = 'offline-banner';
const SENTENCE = "You're offline. Showing what was last loaded (updated {{time}}).";
const AT_0712 = "You're offline. Showing what was last loaded (updated 07:12).";
const AT_0715 = "You're offline. Showing what was last loaded (updated 07:15).";
const LATER = 'Later';
const cloud = () =>
  screen.getByText(
    String.fromCodePoint(
      (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons.offline.mdi] ?? 0,
    ),
    { includeHiddenElements: true },
  );

/** The banner on a screen that draws again with a later time. */
function Screen() {
  const [updated, setUpdated] = useState('07:12');
  return (
    <>
      <OfflineBanner updated={updated} />
      <AppButton label={LATER} onPress={() => setUpdated('07:15')} />
    </>
  );
}

describe('OfflineBanner (05 §4.1 S-OFF; 07 §5.9)', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    // React Native's Jest preset already mocks it: clear the calls of the test before.
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    announce.mockClear();
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows 05’s sentence with the time of the last load, whole, and no Retry', async () => {
    await renderWithI18n(<OfflineBanner updated="07:12" />);
    expect(screen.getByText(AT_0712)).toBeOnTheScreen();
    expect(screen.getByText(AT_0712).props.numberOfLines).toBeUndefined();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is the neutral strip: surfaceVariant, a 2 dp outline line, onSurface text, the offline icon', async () => {
    await renderWithI18n(<OfflineBanner updated="07:12" />);
    expect(screen.getByTestId(ID)).toHaveStyle({
      backgroundColor: sys.surfaceVariant,
      borderRadius: tokens.radius.sm,
      borderBottomWidth: 2,
      borderBottomColor: sys.outline,
    });
    expect(screen.getByText(AT_0712)).toHaveStyle({ color: sys.onSurface });
    expect(cloud()).toHaveStyle({ color: sys.onSurface, fontSize: 16 });
    expect(isHiddenFromAccessibility(cloud())).toBe(true);
  });

  it('is a polite live region', async () => {
    await renderWithI18n(<OfflineBanner updated="07:12" />);
    expect(screen.getByTestId(ID)).toHaveProp('accessibilityLiveRegion', 'polite');
  });

  it('is announced once on iOS when it shows, and not again when the screen draws again', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderWithI18n(<Screen />);
    expect(announce.mock.calls).toEqual([[AT_0712, { queue: true }]]);
    await fireEvent.press(screen.getByRole('button', { name: LATER }));
    expect(screen.getByText(AT_0715)).toBeOnTheScreen();
    expect(announce.mock.calls).toEqual([[AT_0712, { queue: true }]]);
  });

  it('is left to the live region on Android, not announced twice', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderWithI18n(<OfflineBanner updated="07:12" />);
    expect(screen.getByTestId(ID)).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(announce.mock.calls).toEqual([]);
  });

  it('line={false}: on Home it takes the card’s first line without its bottom line (S0-88)', async () => {
    await renderWithI18n(<OfflineBanner updated="07:12" line={false} />);
    expect(screen.getByTestId(ID)).toHaveStyle({
      backgroundColor: sys.surfaceVariant,
      borderBottomWidth: 0,
    });
  });

  it('shows its sentence in the pseudo-locale in full', async () => {
    await renderWithI18n(<OfflineBanner updated="07:12" />, { pseudo: true });
    const pseudo = pseudoLocalize(SENTENCE).replace('{{time}}', '07:12');
    expect(pseudo).not.toBe(AT_0712);
    expect(screen.getByText(pseudo).props.numberOfLines).toBeUndefined();
  });
});

describe('OfflineBanner: said once for an offline episode, whatever is mounted (05 §4.1 S-OFF)', () => {
  const OPEN = 'Open a screen';
  const CLOSE = 'Close it';

  /** A tab that stays mounted, and a screen over it that closes and opens again. */
  function Stack() {
    const [open, setOpen] = useState(true);
    return (
      <>
        <OfflineBanner updated="07:12" testID="tab" />
        {open ? <OfflineBanner updated="07:12" testID="pushed" /> : null}
        <AppButton label={open ? CLOSE : OPEN} onPress={() => setOpen(!open)} />
      </>
    );
  }

  let announce: jest.SpyInstance;
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    announce.mockClear();
  });
  afterEach(() => jest.restoreAllMocks());

  it('three banners mounted together queue one sentence on iOS', async () => {
    await renderWithI18n(
      <>
        <OfflineBanner updated="07:12" testID="home" />
        <OfflineBanner updated="07:12" testID="trips" />
        <OfflineBanner updated="07:12" testID="trip" />
      </>,
    );
    expect(screen.getAllByText(AT_0712)).toHaveLength(3);
    expect(announce.mock.calls).toEqual([[AT_0712, { queue: true }]]);
  });

  it('a banner mounted while another still shows says nothing', async () => {
    await renderWithI18n(<Stack />);
    await fireEvent.press(screen.getByRole('button', { name: CLOSE }));
    expect(screen.queryByTestId('pushed')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: OPEN }));
    expect(screen.getByTestId('pushed')).toBeOnTheScreen();
    expect(announce.mock.calls).toEqual([[AT_0712, { queue: true }]]);
  });

  it('says it again for the next episode: every banner gone, then one shows', async () => {
    const first = await renderWithI18n(<OfflineBanner updated="07:12" />);
    await first.unmount();
    await renderWithI18n(<OfflineBanner updated="07:15" />);
    expect(announce.mock.calls).toEqual([
      [AT_0712, { queue: true }],
      [AT_0715, { queue: true }],
    ]);
  });
});

describe('OfflineBanner with no time (M02, the S4-SignIn board; `states.offline.short`)', () => {
  const SHORT = "You're offline.";
  let announce: jest.SpyInstance;
  beforeEach(() => {
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    announce.mockClear();
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows "You’re offline." alone when nothing was loaded, still the neutral strip, no Retry', async () => {
    await renderWithI18n(<OfflineBanner />);
    expect(screen.getByText(SHORT)).toHaveStyle({ color: sys.onSurface });
    expect(screen.getByTestId(ID)).toHaveStyle({
      backgroundColor: sys.surfaceVariant,
      borderBottomWidth: 2,
    });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('announces that sentence once on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderWithI18n(<OfflineBanner />);
    expect(announce.mock.calls).toEqual([[SHORT, { queue: true }]]);
  });
});
