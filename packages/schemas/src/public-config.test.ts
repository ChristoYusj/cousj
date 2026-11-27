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
