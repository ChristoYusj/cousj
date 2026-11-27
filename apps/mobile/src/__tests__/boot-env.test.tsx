// The root layout reads the build's values at boot, before anything renders (05 §2, M01; B08b): a wrong
// value stops the app at its first render, and the error names the variable, never its value.
import { render } from '@testing-library/react-native';
import Constants from 'expo-constants';
import RootLayout from '../app/_layout';

// The build's configuration, which a test sets: jest-expo gives none.
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: null } }));
const constants = Constants as { expoConfig: unknown };

const mockProvider = jest.fn();
jest.mock('../theme/AppThemeProvider', () => ({
  AppThemeProvider: () => {
    mockProvider();
    return null;
  },
}));

const valid = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://api.cousj-staging.example.test',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_0000000000000000',
  EXPO_PUBLIC_GLITCHTIP_DSN: '',
};

function build(appEnv: unknown, values: Record<string, string> = valid): void {
  constants.expoConfig = { extra: { appEnv } };
  Object.assign(process.env, values);
}

/** The error the first render of the root layout throws, or nothing. */
async function firstRender(): Promise<string | undefined> {
  // React writes the error of a failed render to the console as well.
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  try {
    await render(<RootLayout />);
    return undefined;
  } catch (error) {
    return (error as Error).message;
  } finally {
    quiet.mockRestore();
  }
}

describe('the root layout checks the build-time values first (B08b)', () => {
  beforeEach(() => {
    mockProvider.mockClear();
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders when every value is right', async () => {
    build('staging');
    expect(await firstRender()).toBeUndefined();
    expect(mockProvider).toHaveBeenCalled();
  });

  it('stops before anything renders and names the wrong variable, not its value', async () => {
    build('staging', { ...valid, EXPO_PUBLIC_SUPABASE_URL: 'http://api.wrong.example.test' });
    const message = await firstRender();
    expect(message).toMatch(/^Invalid build-time configuration: EXPO_PUBLIC_SUPABASE_URL \(/);
    expect(message).not.toContain('wrong.example');
    expect(mockProvider).not.toHaveBeenCalled();
  });

  it('stops on a build profile it does not know, named as APP_ENV', async () => {
    build('preview');
    const message = await firstRender();
    expect(message).toMatch(/^Invalid build-time configuration: APP_ENV \(/);
    expect(message).not.toContain('preview');
    expect(mockProvider).not.toHaveBeenCalled();
  });

  it('stops when the build has no profile at all', async () => {
    constants.expoConfig = null;
    Object.assign(process.env, valid);
    expect(await firstRender()).toMatch(/: APP_ENV \(/);
    expect(mockProvider).not.toHaveBeenCalled();
  });
});
