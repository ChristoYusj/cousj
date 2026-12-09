// get_public_config()'s answer (01 §6.1 C4; B03b's public rows): the provider the sign-in button opens
// (`auth.provider`), the minimum versions and the maintenance switch, parsed before use. These cases moved
// here unchanged from apps/mobile/src/features/boot/__tests__/public-config.test.ts with the parser (B08b).
import { describe, expect, it } from 'vitest';
import { parsePublicConfig } from './public-config.ts';

const rows = {
  'auth.provider': 'keycloak',
  'app.min_version': { android: '0.0.0', ios: '0.0.0' },
  'app.maintenance': false,
  'app.environment_label': '',
  'map.tiles_url': '',
};

describe('parsePublicConfig', () => {
  it('reads the provider, the minimum versions and the maintenance switch', () => {
    expect(parsePublicConfig(rows)).toEqual({
      provider: 'keycloak',
      minVersion: { android: '0.0.0', ios: '0.0.0' },
      maintenance: false,
      supportEmail: null,
    });
    expect(parsePublicConfig({ ...rows, 'auth.provider': 'azure' })?.provider).toBe('azure');
  });

  it('refuses a provider outside keycloak and azure, or a missing row', () => {
    expect(parsePublicConfig({ ...rows, 'auth.provider': 'google' })).toBeNull();
    expect(parsePublicConfig({ ...rows, 'app.maintenance': 'no' })).toBeNull();
    const partial: Record<string, unknown> = { ...rows };
    delete partial['app.min_version'];
    expect(parsePublicConfig(partial)).toBeNull();
    expect(parsePublicConfig(null)).toBeNull();
  });
});

// B26 (M67 Help & contact): the public setting `support.contact_email` (02's public rows; 05 Q4; 06 OQ-C5) is
// the address the app's Contact support writes to, in a mailto: link. It is one plain address or nothing: a
// value that could add a header or a second recipient to that link is not used, and a bad support value never
// stops the boot, which needs the other rows.
describe('parsePublicConfig: the support contact (B26)', () => {
  it('reads support.contact_email as supportEmail', () => {
    expect(
      parsePublicConfig({ ...rows, 'support.contact_email': 'support@demo.usj.test' })
        ?.supportEmail,
    ).toBe('support@demo.usj.test');
  });

  it('keeps an address at the limits: 64 characters before the @, 254 in all', () => {
    for (const value of [
      `${'a'.repeat(64)}@demo.usj.test`,
      `x@${'a'.repeat(247)}.test`,
      'Support+Help_1@sti.demo.usj.test',
    ]) {
      expect(parsePublicConfig({ ...rows, 'support.contact_email': value })?.supportEmail).toBe(
        value,
      );
    }
  });

  it('is null when the row is missing or empty, and the rest is still read', () => {
    expect(parsePublicConfig(rows)?.supportEmail).toBeNull();
    const empty = parsePublicConfig({ ...rows, 'support.contact_email': '' });
    expect(empty?.supportEmail).toBeNull();
    expect(empty?.provider).toBe('keycloak');
  });

  it('is null for anything but one plain address, and the rest is still read', () => {
    for (const value of [
      'support',
      'support@',
      '@demo.usj.test',
      'support@localhost',
      'support@demo.usj.test?bcc=other@demo.usj.test',
      'support@demo.usj.test&cc=other@demo.usj.test',
      'support@demo.usj.test#x',
      'support@demo.usj.test,other@demo.usj.test',
      'two words@demo.usj.test',
      'support@demo.usj.test\n',
      'mailto:support@demo.usj.test',
      'sup%70ort@demo.usj.test',
      `${'a'.repeat(250)}@demo.usj.test`,
      // Round 1: the same characters before the @, and the two limits on their own.
      'a,b@demo.usj.test',
      'a?b@demo.usj.test',
      'a&b@demo.usj.test',
      'a#b@demo.usj.test',
      'a%b@demo.usj.test',
      `${'a'.repeat(65)}@demo.usj.test`,
      `x@${'a'.repeat(248)}.test`,
      // Round 2: the same characters after the @, each on its own.
      'support@demo?usj.test',
      'support@demo&usj.test',
      'support@demo,usj.test',
      'support@demo%2Eusj.test',
      'support@demo usj.test',
      'support@demo.usj.test?body=x',
      42,
      null,
      { address: 'support@demo.usj.test' },
    ]) {
      const parsed = parsePublicConfig({ ...rows, 'support.contact_email': value });
      expect(parsed?.supportEmail, JSON.stringify(value)).toBeNull();
      expect(parsed?.maintenance).toBe(false);
    }
  });
});
