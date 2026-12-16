// M12's empty Upcoming (05 M12 States, 07 §5.11; S0-59; B28 with B30): "No trips in the next 7 days." with
// Find a ride, which opens M22 "Where to?", and Offer a ride, which opens M16; both screens exist now, so
// no dead link (05 M12, amended Sat 28 Nov 2026). Rendered in a router whose find and publish pages are stubs.
import { cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { View } from 'react-native';
import { TestRootLayout } from '../../../test/TestRootLayout';
import { TabStack } from '../../shell';
import { TripsScreen } from '../screens/TripsScreen';

/** The router's render promise, with expo-router's helpers attached: keep it, and await it (SDK 57). */
function renderTrips() {
  return renderRouter(
    {
      _layout: TestRootLayout,
      'trips/_layout': TabStack,
      'trips/index': TripsScreen,
      'find/index': () => <View testID="find-stub" />,
      'publish/index': () => <View testID="publish-stub" />,
    },
    { initialUrl: '/trips' },
  );
}

afterEach(async () => {
  await cleanup();
});

describe('TripsScreen (M12) with no trip', () => {
  it('opens "Where to?" with Find a ride', async () => {
    const rendered = renderTrips();
    await Promise.resolve(rendered);
    expect(screen.getByText('No trips in the next 7 days.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Find a ride' }));
    expect(rendered.getPathname()).toBe('/find');
    expect(screen.getByTestId('find-stub')).toBeOnTheScreen();
  });

  it('opens the publish flow with Offer a ride', async () => {
    const rendered = renderTrips();
    await Promise.resolve(rendered);
    await fireEvent.press(screen.getByRole('button', { name: 'Offer a ride' }));
    expect(rendered.getPathname()).toBe('/publish');
    expect(screen.getByTestId('publish-stub')).toBeOnTheScreen();
  });
});
