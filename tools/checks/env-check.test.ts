import { describe, expect, it } from 'vitest';
import {
  checkGitignore,
  checkLegacyKeyUse,
  checkNoValues,
  checkPublicNames,
  checkUsage,
  COMPOSE_USAGE,
  isRuntimeProvided,
  parseEnvNames,
  usedNames,
} from './env-check.ts';

describe('usedNames with COMPOSE_USAGE (Compose interpolation)', () => {
  it('reads ${VAR}, ${VAR:-default} and $VAR, and skips the $$ escape', () => {
    expect(usedNames('a: ${A}\nb: $B\nc: ${C:-x}\nd: $$D\n', COMPOSE_USAGE).sort()).toEqual([
      'A',
      'B',
      'C',
    ]);
  });
});

describe('parseEnvNames', () => {
  it('reads assignment names and skips comments and blank lines', () => {
    const text = '# a comment\nAPP_ENV=\n\n  # indented comment\nPUBLIC_BASE_DOMAIN=example\n';
    expect(parseEnvNames(text)).toEqual(['APP_ENV', 'PUBLIC_BASE_DOMAIN']);
  });
});

describe('checkPublicNames (design 01 §6.5)', () => {
  it('accepts plain public names and the publishable key', () => {
    expect(
      checkPublicNames('apps/mobile/.env.example', [
        'EXPO_PUBLIC_SUPABASE_URL',
        'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
        'VITE_API_URL',
      ]),
    ).toEqual([]);
  });

  it('refuses a public name that looks like a secret', () => {
    for (const name of [
      'EXPO_PUBLIC_API_SECRET',
      'VITE_PRIVATE_TOKEN',
      'EXPO_PUBLIC_SERVICE_ROLE',
      'VITE_DB_PASSWORD',
      'EXPO_PUBLIC_MAPBOX_KEY',
    ]) {
      expect(checkPublicNames('x/.env.example', [name])).toHaveLength(1);
    }
  });

  it('refuses a secret word hidden before the publishable-key suffix', () => {
    for (const name of ['VITE_SECRET_PUBLISHABLE_KEY', 'EXPO_PUBLIC_PRIVATE_PUBLISHABLE_KEY']) {
      expect(checkPublicNames('x/.env.example', [name])).toHaveLength(1);
    }
  });
});

describe('checkLegacyKeyUse', () => {
  it('flags code that references the legacy service-role key', () => {
    expect(
      checkLegacyKeyUse([
        { path: 'supabase/functions/x/index.ts', text: "Deno.env.get('SERVICE_ROLE_KEY')" },
      ]),
    ).toHaveLength(1);
  });

  it('accepts code without it', () => {
    expect(
      checkLegacyKeyUse([
        { path: 'supabase/functions/x/index.ts', text: "Deno.env.get('SUPABASE_SECRET_KEY')" },
      ]),
    ).toEqual([]);
  });

  it('flags every legacy name of design 01 §6.2, with or without the SUPABASE_ prefix', () => {
    for (const name of [
      'SUPABASE_SERVICE_ROLE_KEY',
      'SUPABASE_ANON_KEY',
      'ANON_KEY',
      'JWT_SECRET',
    ]) {
      expect(checkLegacyKeyUse([{ path: 'f.ts', text: `Deno.env.get('${name}')` }])).toHaveLength(
        1,
      );
    }
  });

  it('accepts the opaque keys', () => {
    expect(
      checkLegacyKeyUse([
        { path: 'f.ts', text: "env('SUPABASE_PUBLISHABLE_KEY'); env('SUPABASE_SECRET_KEY')" },
      ]),
    ).toEqual([]);
  });
});

describe('checkNoValues (names only, design 01 §6.2)', () => {
  it('accepts names with empty values', () => {
    expect(checkNoValues('x/.env.example', '# comment = with an equals\nA=\nB=  \n')).toEqual([]);
  });

  it('flags any value', () => {
    expect(checkNoValues('x/.env.example', 'A=\nCOMPOSE_PROFILES=idp-dev\nB="x"\n')).toHaveLength(
      2,
    );
  });

  it('flags every line that is not blank, a comment or a plain NAME= assignment', () => {
    for (const line of ['export OPS_HEALTH_TOKEN=example-value', 'export A=', 'lower_case=', 'A']) {
      expect(checkNoValues('x/.env.example', `${line}\n`)).toHaveLength(1);
    }
  });
});

describe('isRuntimeProvided (names the Supabase CLI injects into Edge Functions)', () => {
  it('lets the CLI-provided names through', () => {
    for (const name of ['SUPABASE_URL', 'SUPABASE_DB_URL', 'SUPABASE_SECRET_KEY']) {
      expect(isRuntimeProvided(name)).toBe(true);
    }
  });

  it('never lets a legacy key or one of ours through', () => {
    for (const name of ['SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY', 'MAPBOX_TOKEN']) {
      expect(isRuntimeProvided(name)).toBe(false);
    }
  });
});

describe('checkUsage', () => {
  it('flags a used name missing from the example', () => {
    expect(
      checkUsage('apps/console/.env.example', ['VITE_API_URL'], ['VITE_API_URL', 'VITE_X'], true),
    ).toHaveLength(1);
  });

  it('flags an example name no consumer uses, once a consumer exists', () => {
    expect(
      checkUsage('apps/console/.env.example', ['VITE_API_URL', 'VITE_OLD'], ['VITE_API_URL'], true),
    ).toHaveLength(1);
  });

  it('does not flag unused names before any consumer exists', () => {
    expect(checkUsage('apps/console/.env.example', ['VITE_API_URL'], [], false)).toEqual([]);
  });
});

describe('checkGitignore (design 01 §6.5)', () => {
  const good = '.env\n.env.*\n!.env.example\nrecords/\n*.pem\n*.p8\ngoogle-services*.json\n';

  it('accepts a .gitignore with every required line', () => {
    expect(checkGitignore(good)).toEqual([]);
  });

  it('flags each missing line', () => {
    expect(checkGitignore(good.replace('*.p8\n', ''))).toHaveLength(1);
    expect(checkGitignore('')).toHaveLength(7);
  });
});
