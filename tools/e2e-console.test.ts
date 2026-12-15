// pnpm e2e:console (design 06 §7.1, §7.3; B18b): the runner's pure parts.
import { describe, expect, it } from 'vitest';
import { caddyImage, caddyRunArgs, localStack } from './e2e-console.ts';

describe('localStack', () => {
  it('keeps only the API URL and the publishable key from `supabase status -o env`', () => {
    const status = [
      'DB_URL="postgresql://127.0.0.1:54322/postgres"',
      'API_URL="http://127.0.0.1:54321"',
      'PUBLISHABLE_KEY="sb_publishable_local"',
      'SECRET_KEY="never-read"',
      'SERVICE_ROLE_KEY="never-read"',
    ].join('\n');
    expect(localStack(status)).toEqual({
      apiUrl: 'http://127.0.0.1:54321',
      publishableKey: 'sb_publishable_local',
    });
  });

  it('refuses a stack that is not on this machine (the run is local only, 06 §7.1)', () => {
    expect(() =>
      localStack('API_URL="https://api.example.test"\nPUBLISHABLE_KEY="sb_publishable_x"'),
    ).toThrow(/local/);
  });

  it('names what is missing, never a value', () => {
    expect(() => localStack('API_URL="http://127.0.0.1:54321"')).toThrow(/PUBLISHABLE_KEY/);
  });
});

describe('caddyImage', () => {
  it('takes the digest-pinned caddy line of images.lock', () => {
    const lock = [
      '# c',
      'busybox:1@sha256:aa',
      'caddy:2.11.9@sha256:bb',
      'caddy:2.11.9-builder@sha256:cc',
    ].join('\n');
    expect(caddyImage(lock)).toBe('caddy:2.11.9@sha256:bb');
  });

  it('refuses an unpinned image', () => {
    expect(() => caddyImage('caddy:2.11.9\n')).toThrow(/digest/);
  });
});

describe('caddyRunArgs', () => {
  it('serves dist read-only with the local site, CSP_UPGRADE empty and the API as the only origin', () => {
    const args = caddyRunArgs({
      image: 'caddy:2@sha256:bb',
      dist: '/r/apps/console/dist',
      caddyDir: '/r/infra/caddy',
      apiOrigin: 'http://127.0.0.1:54321',
    });
    expect(args).toEqual([
      'run',
      '--rm',
      '--detach',
      '--name',
      'cousj-console-e2e',
      '--network',
      'host',
      '--volume',
      '/r/apps/console/dist:/srv/console:ro',
      '--volume',
      '/r/infra/caddy:/etc/caddy:ro',
      '--env',
      'API_ORIGIN=http://127.0.0.1:54321',
      '--env',
      'CSP_UPGRADE=',
      'caddy:2@sha256:bb',
      'caddy',
      'run',
      '--config',
      '/etc/caddy/console-local.Caddyfile',
      '--adapter',
      'caddyfile',
    ]);
  });
});
