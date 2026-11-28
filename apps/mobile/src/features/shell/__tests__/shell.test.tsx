// The shell's pieces (B25): a titled tab's native stack (05 §3.3, S0-62) and the tab screens' shell
// (07 §5.11; the M12 and M14 boards: the empty state high under the title, the board's page colour).
import { tokens } from '@cousj/design-tokens';
import { cleanup, renderRouter, screen } from 'expo-router/testing-library';
import { Platform } from 'react-native';
import RootLayout from '../../../app/_layout';
import { nativeHeader } from '../../../test/native-header';
import { TabShell, TabStack } from '..';

const { sys } = tokens.color;

async function renderShell(page: 'background' | 'surface') {
  const Page = () => (
    <TabShell
      screen="trips"
      title="Trips"
      page={page}
      empty={{ icon: 'tab.trips', text: 'No trips in the next 7 days.' }}
    />
  );
  await Promise.resolve(
    renderRouter(
      { _layout: RootLayout, 'x/_layout': TabStack, 'x/index': Page },
      { initialUrl: '/x' },
    ),
  );
}

describe('TabStack: the native stack of a titled tab (05 §3.3)', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('on iOS: the large title, both titles in the label colour', async () => {
    await renderShell('background');
    expect(nativeHeader('Trips')).toMatchObject({
      largeTitle: true,
      largeTitleColor: sys.onSurface,
      titleColor: sys.onSurface,
    });
  });

  it('on Android: the white bar with the navy title', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderShell('background');
    expect(nativeHeader('Trips')).toMatchObject({
      backgroundColor: sys.surface,
      titleColor: sys.primary,
    });
  });
});

describe('TabShell: a tab screen with its empty line (07 §5.11)', () => {
  afterEach(async () => {
    await cleanup();
  });

  it.each([
    ['background', sys.background],
    ['surface', sys.surface],
  ] as const)('paints the %s page', async (page, colour) => {
    await renderShell(page);
    expect(screen.getByTestId('trips')).toHaveStyle({ backgroundColor: colour });
  });

  it('puts the empty state high under the title, 60 dp down, as the M14 board draws it', async () => {
    await renderShell('surface');
    const content = screen.getByTestId('trips').props.contentContainerStyle as Record<
      string,
      unknown
    >;
    expect(content.justifyContent).toBeUndefined();
    expect(content.paddingTop).toBe(tokens.space['9'] + tokens.space['3']);
    expect(screen.getByTestId('trips.empty')).toHaveTextContent('No trips in the next 7 days.');
  });
});
