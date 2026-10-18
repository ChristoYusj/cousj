/**
 * @jest-environment node
 */
import { networkSecurityConfigXml, withAtsException } from '../with-dev-cleartext';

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
    expect(withAtsException({ CFBundleName: 'CoUSJ Dev' })).toEqual({
      CFBundleName: 'CoUSJ Dev',
      NSAppTransportSecurity: {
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
