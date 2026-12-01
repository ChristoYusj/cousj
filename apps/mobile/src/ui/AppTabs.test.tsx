// AppTabs on Android (ADR 0011; 05 §3.3, 07 §5.7 and §5.12, S0-62): expo-router's JS tabs with Paper's
// BottomNavigation.Bar, found by role and name. jest-expo resolves AppTabs.ios.tsx by default, so this file
// imports AppTabs.tsx by its full name and renders as Android.
import { tokens } from '@cousj/design-tokens';
import { fireEvent, userEvent } from '@testing-library/react-native';
import { cleanup, renderRouter, screen, within } from 'expo-router/testing-library';
import { Platform, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import RootLayout from '../app/_layout';
import { AppTabs } from './AppTabs.tsx';
import type { TabCounts } from './tab-spec';

const { sys } = tokens.color;

async function renderTabs(counts: TabCounts) {
  const page = (name: string) => () => <View testID={`${name}-page`} />;
  const rendered = renderRouter(
    {
      _layout: RootLayout,
      '(tabs)/_layout': () => <AppTabs counts={counts} />,
      '(tabs)/index': page('home'),
      '(tabs)/trips': page('trips'),
      '(tabs)/requests': page('requests'),
      '(tabs)/chats': page('chats'),
      '(tabs)/profile': page('profile'),
    },
    { initialUrl: '/' },
  );
  await Promise.resolve(rendered);
  // Wrapped: awaiting the thenable itself would give the render result without getPathname.
  return { getPathname: () => rendered.getPathname() };
}

describe('AppTabs on Android: the Material navigation bar (07 §5.12)', () => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'));
  // Unmount while still Android: Paper removes its Android keyboard listeners by the platform it reads then.
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('has the five tabs, labels always visible, Home selected first', async () => {
    await renderTabs({ trips: 0, requests: 0, chats: 0 });
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    for (const name of ['Home', 'Trips', 'Requests', 'Chats', 'Profile']) {
      expect(screen.getByRole('tab', { name })).toBeOnTheScreen();
    }
    expect(screen.getByRole('tab', { name: 'Home', selected: true })).toBeOnTheScreen();
    expect(screen.getByTestId('home-page')).toBeOnTheScreen();
    // 05 §4.8's IDs, for Maestro.
    expect(screen.getByTestId('tabs.home')).toBe(screen.getByRole('tab', { name: 'Home' }));
    expect(screen.getByTestId('tabs.profile')).toBe(screen.getByRole('tab', { name: 'Profile' }));
  });

  it('reads a count with its tab, once, and shows "9+" above 9', async () => {
    await renderTabs({ trips: 0, requests: 2, chats: 12 });
    const requests = screen.getByRole('tab', { name: 'Requests, 2 to answer' });
    const chats = screen.getByRole('tab', { name: 'Chats, 12 unread' });
    // Paper draws each icon twice (its selected and its plain copy, faded in turn), so the number twice.
    expect(within(requests).getAllByText('2', { includeHiddenElements: true }).length).toBe(2);
    expect(within(chats).getAllByText('9+', { includeHiddenElements: true }).length).toBe(2);
    // The badge itself is hidden: the tab's name says the count.
    expect(within(requests).queryByText('2')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Trips' })).toBeOnTheScreen();
  });

  it('draws the red badge, the tonal bar and labels capped at 1.5×', async () => {
    await renderTabs({ trips: 3, requests: 0, chats: 0 });
    const trips = screen.getByRole('tab', { name: 'Trips, 3 to review' });
    expect(
      within(trips).getAllByTestId('tabs.trips.badge', { includeHiddenElements: true }).length,
    ).toBe(2);
    expect(within(trips).getAllByText('3', { includeHiddenElements: true })[0]).toHaveStyle({
      backgroundColor: sys.error,
      color: sys.onError,
      minHeight: tokens.size.countBadge.android,
    });
    expect(screen.getByTestId('bottom-navigation-bar')).toHaveStyle({
      backgroundColor: sys.elevation.level2,
    });
    for (const label of within(trips).getAllByText('Trips', { includeHiddenElements: true })) {
      expect(label.props.maxFontSizeMultiplier).toBe(1.5);
    }
  });

  it('keeps each label on one line, shrunk to fit its slot, at the 1.5× cap (200 % text)', async () => {
    // On a 412 dp phone at 200 %, "Requests" broke into "Request" + "s" under the bar (device proof,
    // b25-tabs-shell 03-zoom-bar-font200.png): Paper's label wraps, so the label is ours.
    await renderTabs({ trips: 0, requests: 0, chats: 0 });
    const requests = screen.getByRole('tab', { name: 'Requests' });
    const labels = within(requests).getAllByText('Requests', { includeHiddenElements: true });
    expect(labels.length).toBe(2);
    for (const label of labels) {
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.adjustsFontSizeToFit).toBe(true);
      expect(label.props.maxFontSizeMultiplier).toBe(1.5);
      expect(label).toHaveStyle({ textAlign: 'center', fontSize: 12, lineHeight: 16 });
    }
    // The plain copy keeps the bar's inactive colour.
    const colours = labels.map(
      (label) => StyleSheet.flatten(label.props.style as StyleProp<TextStyle>).color,
    );
    expect(colours).toContain(sys.onSurfaceVariant);
  });

  it('opens a tab when it is pressed', async () => {
    const rendered = await renderTabs({ trips: 0, requests: 0, chats: 0 });
    // Paper's bar takes no touch until it has been laid out, which Jest does not do by itself.
    await fireEvent(screen.getByTestId('bottom-navigation-bar'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 320, height: tokens.layout.tabBarHeight } },
    });
    await userEvent.press(screen.getByRole('tab', { name: 'Requests' }));
    expect(screen.getByRole('tab', { name: 'Requests', selected: true })).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe('/requests');
  });
});
