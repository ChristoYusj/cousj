import { describe, expect, it } from 'vitest';
import { checkProfiles } from './profile-guard.ts';

describe('checkProfiles (design 01 §6.5)', () => {
  it('accepts an example with no default profile', () => {
    expect(checkProfiles('infra/compose/.env.example', 'APP_ENV=\nCOMPOSE_PROFILES=\n')).toEqual(
      [],
    );
  });

  it('accepts non-production profiles on a staging-only default', () => {
    expect(
      checkProfiles(
        'infra/compose/staging.env.example',
        'APP_ENV=staging\nCOMPOSE_PROFILES=idp-dev,waf\n',
      ),
    ).toEqual([]);
  });

  it('treats infra/compose/.env.example as production, since production copies it', () => {
    expect(
      checkProfiles('infra/compose/.env.example', 'APP_ENV=\nCOMPOSE_PROFILES=idp-dev,waf\n'),
    ).toHaveLength(1);
  });

  it('refuses idp-dev, mockwallet or waf on by default for production', () => {
    for (const profile of ['idp-dev', 'mockwallet', 'waf']) {
      expect(
        checkProfiles(
          'infra/compose/.env.example',
          `APP_ENV=production\nCOMPOSE_PROFILES=pooler,${profile}\n`,
        ),
      ).toHaveLength(1);
    }
  });

  it('refuses them in a production example file whatever APP_ENV says', () => {
    expect(
      checkProfiles('infra/compose/production.env.example', 'COMPOSE_PROFILES=mockwallet\n'),
    ).toHaveLength(1);
  });
});
