import { describe, expect, it } from 'vitest';
import {
  ALLOWED_PERMISSIONS,
  BADGE_PERMISSIONS,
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

describe('B14b: foreground location joins the list (08 §16.2, Q8b)', () => {
  const manifest = (names: string[]) => ({
    _internal: {
      modResults: {
        android: {
          manifest: {
            manifest: {
              'uses-permission': names.map((name) => ({
                $: { 'android:name': `android.permission.${name}` },
              })),
            },
          },
        },
      },
    },
  });

  it('accepts fine and coarse location', () => {
    expect(
      permissionProblems(
        'production',
        manifest(['INTERNET', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION']),
      ),
    ).toEqual([]);
  });

  it('still refuses background location and any other permission', () => {
    expect(
      permissionProblems(
        'production',
        manifest(['ACCESS_FINE_LOCATION', 'ACCESS_BACKGROUND_LOCATION', 'RECEIVE_BOOT_COMPLETED']),
      ),
    ).toEqual([
      'production: the Android manifest asks for android.permission.ACCESS_BACKGROUND_LOCATION, which 08 §16.2 does not list',
      'production: the Android manifest asks for android.permission.RECEIVE_BOOT_COMPLETED, which 08 §16.2 does not list',
    ]);
  });

  it('holds exactly the permissions the steps so far need', () => {
    expect([...ALLOWED_PERMISSIONS].sort()).toEqual([
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_NETWORK_STATE',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_LOCATION',
      'android.permission.INTERNET',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.WAKE_LOCK',
      'com.google.android.c2dm.permission.RECEIVE',
    ]);
  });

  // The student's answer of Thu 17 Dec 2026: live car sharing runs a visible foreground service while the driver
  // shares (08 §16.2, from B38a). Background location stays banned (08 L-2).
  it('accepts the two foreground-service permissions and still refuses background location', () => {
    expect(
      permissionProblems(
        'production',
        manifest(['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION']),
      ),
    ).toEqual([]);
    expect(
      permissionProblems(
        'production',
        manifest([
          'FOREGROUND_SERVICE',
          'FOREGROUND_SERVICE_LOCATION',
          'ACCESS_BACKGROUND_LOCATION',
          'FOREGROUND_SERVICE_MEDIA_PLAYBACK',
        ]),
      ),
    ).toEqual([
      'production: the Android manifest asks for android.permission.ACCESS_BACKGROUND_LOCATION, which 08 §16.2 does not list',
      'production: the Android manifest asks for android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK, which 08 §16.2 does not list',
    ]);
    expect(ALLOWED_PERMISSIONS.has('android.permission.ACCESS_BACKGROUND_LOCATION')).toBe(false);
  });

  // The student's answer of Tue 15 Dec 2026 (option A): MapLibre's connectivity check needs the network
  // state; its Wi-Fi state is removed in app.config.ts and stays refused here.
  it('accepts the network state MapLibre needs and refuses its Wi-Fi state', () => {
    expect(
      permissionProblems('production', manifest(['INTERNET', 'ACCESS_NETWORK_STATE'])),
    ).toEqual([]);
    expect(permissionProblems('production', manifest(['ACCESS_WIFI_STATE']))).toEqual([
      'production: the Android manifest asks for android.permission.ACCESS_WIFI_STATE, which 08 §16.2 does not list',
    ]);
  });
});

describe("B25: the push permissions (08 §16.2, amended Wed 9 Dec 2026, the student's yes)", () => {
  const manifest = (names: string[]) => ({
    _internal: {
      modResults: {
        android: {
          manifest: {
            manifest: { 'uses-permission': names.map((name) => ({ $: { 'android:name': name } })) },
          },
        },
      },
    },
  });

  // The whole list is pinned by B14b's 'holds exactly the permissions the steps so far need' above.
  it("allows the notification prompt and Firebase Cloud Messaging's three", () => {
    expect(
      permissionProblems(
        'production',
        manifest([
          'android.permission.INTERNET',
          'android.permission.POST_NOTIFICATIONS',
          'android.permission.WAKE_LOCK',
          'android.permission.ACCESS_NETWORK_STATE',
          'com.google.android.c2dm.permission.RECEIVE',
        ]),
      ),
    ).toEqual([]);
  });

  it("names ShortcutBadger 1.1.22's twenty launcher permissions, none of them allowed", () => {
    expect(BADGE_PERMISSIONS).toHaveLength(20);
    expect(new Set(BADGE_PERMISSIONS).size).toBe(20);
    expect(BADGE_PERMISSIONS.filter((name) => ALLOWED_PERMISSIONS.has(name))).toEqual([]);
  });

  it('removes the boot start and every badge permission in the real staging and production manifests', () => {
    for (const env of ['staging', 'production']) {
      const config = introspect(env) as {
        _internal?: {
          modResults?: {
            android?: {
              manifest?: {
                manifest?: { 'uses-permission'?: { $?: Record<string, string> }[] };
              };
            };
          };
        };
      };
      const removed = new Set(
        (config._internal?.modResults?.android?.manifest?.manifest?.['uses-permission'] ?? [])
          .filter((element) => element.$?.['tools:node'] === 'remove')
          .map((element) => element.$?.['android:name']),
      );
      for (const name of ['android.permission.RECEIVE_BOOT_COMPLETED', ...BADGE_PERMISSIONS]) {
        expect([env, name, removed.has(name)]).toEqual([env, name, true]);
      }
    }
  }, 360_000);
});
