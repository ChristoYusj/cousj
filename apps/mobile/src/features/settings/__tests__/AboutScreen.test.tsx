import { screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import safeArea from 'react-native-safe-area-context/jest/mock';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import { AboutScreen } from '../screens/AboutScreen';

const mockInfo: {
  version: string | null;
  build: string | null;
  commit: string | null;
  environment: string | null;
} = { version: '1.0.0', build: '7', commit: 'abc1234', environment: 'development' };

jest.mock('../../../lib/buildInfo', () => ({ getBuildInfo: () => mockInfo }));

describe('AboutScreen: the M66b stub (version, build, commit, environment)', () => {
  beforeEach(() => {
    Object.assign(mockInfo, {
      version: '1.0.0',
      build: '7',
      commit: 'abc1234',
      environment: 'development',
    });
  });

  it('shows its title and each value under its label', async () => {
    await renderWithI18n(<AboutScreen />);
    expect(screen.getByRole('header', { name: 'About' })).toBeOnTheScreen();
    for (const [label, value] of [
      ['Version', '1.0.0'],
      ['Build', '7'],
      ['Commit', 'abc1234'],
      ['Environment', 'development'],
    ] as const) {
      expect(screen.getByText(label)).toBeOnTheScreen();
      expect(screen.getByText(value)).toBeOnTheScreen();
    }
  });

  // The title sat under the status bar on the emulator, where Maestro rightly called it not visible (B04d).
  it('starts below the status bar, at the top safe-area inset', async () => {
    const { frame, insets } = safeArea.initialWindowMetrics;
    const metrics = { frame, insets: { ...insets, top: 40 } };
    await renderWithI18n(
      <SafeAreaProvider initialMetrics={metrics}>
        <AboutScreen />
      </SafeAreaProvider>,
    );
    expect(screen.getByRole('header', { name: 'About' }).parent).toHaveStyle({ paddingTop: 40 });
  });

  it('says so when the phone does not report a value', async () => {
    Object.assign(mockInfo, { build: null, commit: null, environment: null });
    await renderWithI18n(<AboutScreen />);
    expect(screen.getAllByText('Not available')).toHaveLength(3);
  });

  it('puts each value right after its own label (review round 1)', async () => {
    await renderWithI18n(<AboutScreen />);
    expect(visibleTexts()).toEqual([
      'About',
      'Version',
      '1.0.0',
      'Build',
      '7',
      'Commit',
      'abc1234',
      'Environment',
      'development',
    ]);
  });

  it('shows no hard-coded text under the pseudo-locale (05 §13.2)', async () => {
    await renderWithI18n(<AboutScreen />, { pseudo: true });
    const data = new Set(['1.0.0', '7', 'abc1234', 'development']);
    const texts = visibleTexts();
    expect(texts.length).toBeGreaterThanOrEqual(9);
    for (const text of texts) {
      expect(data.has(text) || /^\[[^A-Za-z]*\]$/.test(text)).toBe(true);
    }
  });
});
