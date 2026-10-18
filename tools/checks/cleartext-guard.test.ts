import { describe, expect, it } from 'vitest';
import {
  checkRepo,
  cleartextProblems,
  introspect,
  missingSwitches,
  permissionProblems,
} from './cleartext-guard.ts';

// The shapes `expo config --type introspect --json` prints: the evaluated Android manifest and iOS
// Info.plist, plus the plugins' own options.
const clean = {
  android: {
    package: 'app.cousj.staging',
    manifest: { manifest: { application: [{ $: { 'android:name': '.MainApplication' } }] } },
  },
  ios: { infoPlist: { NSAppTransportSecurity: { NSAllowsArbitraryLoads: false } } },
  plugins: [['expo-build-properties', { android: { minSdkVersion: 26 } }]],
};

describe('cleartextProblems: no cleartext in staging or production (01 §5.2.4)', () => {
  it('accepts a configuration with TLS everywhere', () => {
    expect(cleartextProblems('staging', clean)).toEqual([]);
  });

  it.each([
    [
      'android:usesCleartextTraffic in the manifest',
      {
        android: {
          manifest: {
            manifest: { application: [{ $: { 'android:usesCleartextTraffic': 'true' } }] },
          },
        },
      },
      'android.manifest.manifest.application.0.$.android:usesCleartextTraffic',
    ],
    [
      'a network security config in the manifest',
      {
        android: {
          manifest: {
            manifest: {
              application: [
                { $: { 'android:networkSecurityConfig': '@xml/network_security_config' } },
              ],
            },
          },
        },
      },
      'android.manifest.manifest.application.0.$.android:networkSecurityConfig',
    ],
    [
      'NSAllowsArbitraryLoads',
      { ios: { infoPlist: { NSAppTransportSecurity: { NSAllowsArbitraryLoads: true } } } },
      'ios.infoPlist.NSAppTransportSecurity.NSAllowsArbitraryLoads',
    ],
    [
      'an ATS exception domain',
      {
        ios: {
          infoPlist: {
            NSAppTransportSecurity: {
              NSExceptionDomains: { 'sslip.io': { NSExceptionAllowsInsecureHTTPLoads: true } },
            },
          },
        },
      },
      'ios.infoPlist.NSAppTransportSecurity.NSExceptionDomains',
    ],
    [
      'local networking',
      { ios: { infoPlist: { NSAppTransportSecurity: { NSAllowsLocalNetworking: true } } } },
      'ios.infoPlist.NSAppTransportSecurity.NSAllowsLocalNetworking',
    ],
    [
      "expo-build-properties' usesCleartextTraffic",
      { plugins: [['expo-build-properties', { android: { usesCleartextTraffic: true } }]] },
      'plugins.0.1.android.usesCleartextTraffic',
    ],
  ])('refuses %s', (_kind, config, path) => {
    expect(cleartextProblems('production', config)).toEqual([
      `production: ${path} allows cleartext HTTP (01 §5.2.4: only the development build may)`,
    ]);
  });

  it('reads a false switch as no exception', () => {
    expect(
      cleartextProblems('production', {
        android: { usesCleartextTraffic: false },
        ios: { infoPlist: { NSAppTransportSecurity: { NSAllowsLocalNetworking: false } } },
      }),
    ).toEqual([]);
  });
});

describe('the app as it stands (expo config --type introspect)', () => {
  it('has no cleartext exception in staging and production', () => {
    expect(checkRepo()).toEqual([]);
  }, 180_000);

  it('has the sslip.io exception in the development build, so the guard would see a leak', () => {
    const problems = cleartextProblems('development', introspect('development')).join(' ');
    expect(problems).toMatch(/NSExceptionDomains/);
    expect(problems).toMatch(/networkSecurityConfig/);
  }, 180_000);
});

describe('review round 1 (Codex)', () => {
  it('fails closed on a switch that is not explicitly off, such as a resource reference (finding 2)', () => {
    expect(
      cleartextProblems('staging', {
        android: {
          manifest: {
            manifest: {
              application: [{ $: { 'android:usesCleartextTraffic': '@bool/allow_http' } }],
            },
          },
        },
      }),
    ).toEqual([
      'staging: android.manifest.manifest.application.0.$.android:usesCleartextTraffic allows cleartext HTTP (01 §5.2.4: only the development build may)',
    ]);
  });

  it('requires Android cleartext switched off explicitly, since Android 8 allows it by default (finding 1)', () => {
    const application = (attributes: Record<string, string>) => ({
      _internal: {
        modResults: { android: { manifest: { manifest: { application: [{ $: attributes }] } } } },
      },
    });
    expect(
      missingSwitches('production', application({ 'android:name': '.MainApplication' })),
    ).toEqual([
      'production: the Android manifest does not set android:usesCleartextTraffic="false" (Android 8, API 26 and 27, allows HTTP by default)',
    ]);
    expect(
      missingSwitches('production', application({ 'android:usesCleartextTraffic': 'false' })),
    ).toEqual([]);
  });

  it('finds the switch set in the real staging and production configurations', () => {
    expect(missingSwitches('staging', introspect('staging'))).toEqual([]);
  }, 180_000);
});

describe('review round 1 (council): the permission list of 08 §16.2', () => {
  const manifest = (permissions: [string, string?][]) => ({
    _internal: {
      modResults: {
        android: {
          manifest: {
            manifest: {
              'uses-permission': permissions.map(([name, node]) => ({
                $: {
                  'android:name': `android.permission.${name}`,
                  ...(node ? { 'tools:node': node } : {}),
                },
              })),
              application: [{ $: { 'android:usesCleartextTraffic': 'false' } }],
            },
          },
        },
      },
    },
  });

  it('accepts INTERNET and permissions the manifest removes', () => {
    expect(
      permissionProblems('production', manifest([['INTERNET'], ['VIBRATE', 'remove']])),
    ).toEqual([]);
  });

  it('refuses any other permission (Expo template leftovers included)', () => {
    expect(
      permissionProblems(
        'production',
        manifest([['INTERNET'], ['SYSTEM_ALERT_WINDOW'], ['VIBRATE']]),
      ),
    ).toEqual([
      'production: the Android manifest asks for android.permission.SYSTEM_ALERT_WINDOW, which 08 §16.2 does not list',
      'production: the Android manifest asks for android.permission.VIBRATE, which 08 §16.2 does not list',
    ]);
  });

  it('finds only INTERNET in the real staging configuration', () => {
    expect(permissionProblems('staging', introspect('staging'))).toEqual([]);
  }, 180_000);
});

describe('review round 2 (Codex)', () => {
  it('reads uses-permission-sdk-23 too: with minSdk 26 it grants on every supported Android', () => {
    const config = {
      _internal: {
        modResults: {
          android: {
            manifest: {
              manifest: {
                application: [{ $: { 'android:usesCleartextTraffic': 'false' } }],
                'uses-permission-sdk-23': [{ $: { 'android:name': 'android.permission.CAMERA' } }],
              },
            },
          },
        },
      },
    };
    expect(permissionProblems('staging', config)).toEqual([
      'staging: the Android manifest asks for android.permission.CAMERA, which 08 §16.2 does not list',
    ]);
  });
});
