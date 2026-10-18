// The cleartext rule of every build (design 01 §5.2.4). The development build may use plain HTTP to the
// LAN stack's sslip.io hostnames and to the bundler on this machine (localhost over USB, 10.0.2.2 from the
// Android emulator), which serves the development build its code; nothing else. Staging and production
// allow none: this plugin also removes what Expo's iOS template allows (arbitrary loads and a localhost
// exception, found by cleartext-guard in B04b). app.config.ts applies it to every profile, and
// tools/checks/cleartext-guard.ts proves staging and production allow no cleartext.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AndroidConfig,
  type ConfigPlugin,
  withAndroidManifest,
  withDangerousMod,
  withInfoPlist,
} from 'expo/config-plugins';

const ANDROID_DOMAINS: [string, boolean][] = [
  ['sslip.io', true],
  ['localhost', false],
  ['127.0.0.1', false],
  ['10.0.2.2', false],
];

/** Android's network security config: cleartext off, except for the domains above. */
export function networkSecurityConfigXml(): string {
  const domains = ANDROID_DOMAINS.map(
    ([domain, subdomains]) =>
      `    <domain includeSubdomains="${String(subdomains)}">${domain}</domain>`,
  ).join('\n');
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<network-security-config>',
    '  <base-config cleartextTrafficPermitted="false" />',
    '  <domain-config cleartextTrafficPermitted="true">',
    domains,
    '  </domain-config>',
    '</network-security-config>',
    '',
  ].join('\n');
}

type Domains = Record<string, Record<string, boolean>>;
interface Ats {
  NSExceptionDomains?: Domains;
  [key: string]: unknown;
}

// The App Transport Security keys that loosen it.
const LOOSENING = [
  'NSAllowsArbitraryLoads',
  'NSAllowsArbitraryLoadsForMedia',
  'NSAllowsArbitraryLoadsInWebContent',
  'NSAllowsLocalNetworking',
  'NSExceptionDomains',
];

/** iOS ATS outside development: no arbitrary loads, no exception; settings that tighten it stay. */
export function withStrictAts<T extends Record<string, unknown>>(
  plist: T,
): T & { NSAppTransportSecurity: Ats } {
  const ats = (plist['NSAppTransportSecurity'] ?? {}) as Ats;
  const kept = Object.fromEntries(Object.entries(ats).filter(([key]) => !LOOSENING.includes(key)));
  return { ...plist, NSAppTransportSecurity: { NSAllowsArbitraryLoads: false, ...kept } };
}

/** iOS ATS in development: exceptions for sslip.io and localhost only, never arbitrary loads. */
export function withAtsException<T extends Record<string, unknown>>(
  plist: T,
): T & { NSAppTransportSecurity: Ats & { NSExceptionDomains: Domains } } {
  const ats = (plist['NSAppTransportSecurity'] ?? {}) as Ats;
  return {
    ...plist,
    NSAppTransportSecurity: {
      ...ats,
      NSAllowsArbitraryLoads: false,
      NSExceptionDomains: {
        ...ats.NSExceptionDomains,
        'sslip.io': { NSIncludesSubdomains: true, NSExceptionAllowsInsecureHTTPLoads: true },
        localhost: { NSExceptionAllowsInsecureHTTPLoads: true },
      },
    },
  };
}

const withDevCleartext: ConfigPlugin<{ development: boolean }> = (config, { development }) => {
  config = withInfoPlist(config, (mod) => {
    mod.modResults = development ? withAtsException(mod.modResults) : withStrictAts(mod.modResults);
    return mod;
  });
  config = withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    if (development) {
      application.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    } else {
      // Explicitly off: Android 8 (API 26 and 27, which minSdk 26 supports) allows HTTP by default.
      delete application.$['android:networkSecurityConfig'];
      application.$['android:usesCleartextTraffic'] = 'false';
    }
    return mod;
  });
  if (!development) return config;
  return withDangerousMod(config, [
    'android',
    (mod) => {
      const dir = join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'network_security_config.xml'), networkSecurityConfigXml());
      return Promise.resolve(mod);
    },
  ]);
};

export default withDevCleartext;
