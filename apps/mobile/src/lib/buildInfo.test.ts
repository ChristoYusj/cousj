import { getBuildInfo } from './buildInfo';

const mockApplication: {
  nativeApplicationVersion: string | null;
  nativeBuildVersion: string | null;
} = {
  nativeApplicationVersion: '1.0.0',
  nativeBuildVersion: '7',
};
const mockExtra: Record<string, unknown> = { appEnv: 'staging', commit: 'abc1234' };

// Getters: the factory runs when ./buildInfo is imported, before the values above are assigned.
jest.mock('expo-application', () => ({
  get nativeApplicationVersion() {
    return mockApplication.nativeApplicationVersion;
  },
  get nativeBuildVersion() {
    return mockApplication.nativeBuildVersion;
  },
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { extra: mockExtra };
    },
  },
}));

describe('getBuildInfo: what the About stub shows (M66b)', () => {
  it("reads the phone's version and build, and the build's commit and environment", () => {
    expect(getBuildInfo()).toEqual({
      version: '1.0.0',
      build: '7',
      commit: 'abc1234',
      environment: 'staging',
    });
  });

  it('reports a missing value as null, the environment too (review round 1: no English literal)', () => {
    mockApplication.nativeBuildVersion = null;
    delete mockExtra.commit;
    delete mockExtra.appEnv;
    expect(getBuildInfo()).toEqual({
      version: '1.0.0',
      build: null,
      commit: null,
      environment: null,
    });
  });
});
