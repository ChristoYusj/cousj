// Jest's setup for every app test (jest.config.js `setupFiles`). The root layout reads the build's values at
// boot (B08b, lib/build-env.ts) and shows M01's problem state when they are bad, and a Jest run has no
// build: so every test that renders the root layout gets a good development build, with fictitious values
// (the local stack's sslip.io host and a zero publishable key). A test of the problem state overrides this
// with its own `jest.mock('../lib/build-env', ...)` (router.test.tsx), and lib/build-env.test.ts unmocks the
// module to test the real reader.
import type { BuildEnv } from '../lib/build-env';

jest.mock('../lib/build-env', () => {
  const good: BuildEnv = {
    ok: true,
    appEnv: 'development',
    env: {
      supabaseUrl: 'http://api.127.0.0.1.sslip.io:54321',
      supabasePublishableKey: 'sb_publishable_0000000000000000',
      glitchtipDsn: undefined,
      idpEndSessionUrl: undefined,
    },
  };
  return { readBuildEnv: () => good };
});

// MapLibre's package ships untranspiled ES modules, so a test that only imports a feature's index (TripsList reads
// the trip feature's, which holds M36's map screen) must not load it: every such test gets these stubs. A test of
// a map screen mocks the library itself, with the part it needs, which replaces this (PinPickerScreen.test.tsx).
jest.mock('@maplibre/maplibre-react-native', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const stub = () => createElement(View);
  return {
    Map: stub,
    Camera: stub,
    UserLocation: stub,
    GeoJSONSource: stub,
    Images: stub,
    Layer: stub,
    LocationManager: { requestPermissions: jest.fn() },
  };
});
