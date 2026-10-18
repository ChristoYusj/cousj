/**
 * @jest-environment node
 */
import { networkSecurityConfigXml, withAtsException, withStrictAts } from '../with-dev-cleartext';

describe('with-dev-cleartext: the development build reaches the LAN stack over HTTP (01 §5.2.4)', () => {
  it('allows cleartext on Android to sslip.io and the bundler on this machine only', () => {
    const xml = networkSecurityConfigXml();
    expect(xml).toContain('<base-config cleartextTrafficPermitted="false"');
    expect(xml).toContain('<domain-config cleartextTrafficPermitted="true">');
    expect(
      [...xml.matchAll(/<domain includeSubdomains="(true|false)">([^<]+)<\/domain>/g)].map((m) => [
        m[2],
        m[1],
      ]),
    ).toEqual([
      ['sslip.io', 'true'],
      ['localhost', 'false'],
      ['127.0.0.1', 'false'],
      ['10.0.2.2', 'false'],
    ]);
    expect(xml.match(/<domain /g)).toHaveLength(4);
  });

  it('adds iOS ATS exceptions for sslip.io and localhost only, never arbitrary loads', () => {
    // cleartext-guard found Expo's iOS template turning NSAllowsArbitraryLoads on (B04b), so the plugin
    // turns it off explicitly.
    expect(withAtsException({ CFBundleName: 'CoUSJ Dev' })).toEqual({
      CFBundleName: 'CoUSJ Dev',
      NSAppTransportSecurity: {
        NSAllowsArbitraryLoads: false,
        NSExceptionDomains: {
          'sslip.io': { NSIncludesSubdomains: true, NSExceptionAllowsInsecureHTTPLoads: true },
          localhost: { NSExceptionAllowsInsecureHTTPLoads: true },
        },
      },
    });
  });

  it('keeps the other ATS settings it finds', () => {
    const plist = withAtsException({
      NSAppTransportSecurity: {
        NSAllowsArbitraryLoads: false,
        NSExceptionDomains: { 'example.test': { NSIncludesSubdomains: true } },
      },
    });
    expect(plist.NSAppTransportSecurity.NSAllowsArbitraryLoads).toBe(false);
    expect(Object.keys(plist.NSAppTransportSecurity.NSExceptionDomains)).toEqual([
      'example.test',
      'sslip.io',
      'localhost',
    ]);
  });
});

describe('staging and production: no cleartext at all (01 §5.2.4)', () => {
  it("removes the iOS template's arbitrary loads and every exception", () => {
    expect(
      withStrictAts({
        CFBundleName: 'CoUSJ',
        NSAppTransportSecurity: {
          NSAllowsArbitraryLoads: true,
          NSAllowsLocalNetworking: true,
          NSAllowsArbitraryLoadsInWebContent: true,
          NSAllowsArbitraryLoadsForMedia: true,
          NSExceptionDomains: { localhost: { NSExceptionAllowsInsecureHTTPLoads: true } },
        },
      }),
    ).toEqual({ CFBundleName: 'CoUSJ', NSAppTransportSecurity: { NSAllowsArbitraryLoads: false } });
  });

  it('keeps ATS settings that tighten it', () => {
    expect(
      withStrictAts({ NSAppTransportSecurity: { NSPinnedDomains: { 'example.test': {} } } }),
    ).toEqual({
      NSAppTransportSecurity: {
        NSAllowsArbitraryLoads: false,
        NSPinnedDomains: { 'example.test': {} },
      },
    });
  });
});
