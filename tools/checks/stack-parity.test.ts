import { describe, expect, it } from 'vitest';
import { read } from './lib/repo.ts';
import { parityFindings, parseLock } from './stack-parity.ts';

const digest = `sha256:${'a'.repeat(64)}`;
const services = (postgres: string): string =>
  JSON.stringify({
    services: [
      { name: 'supabase/postgres', local: postgres, remote: '' },
      { name: 'supabase/gotrue', local: 'v2.197.0', remote: '' },
    ],
  });

describe('parseLock (design 01 §3: images by digest, the tag recorded next to it)', () => {
  it('reads one image per line and skips comments and blank lines', () => {
    const lock = parseLock(`# comment\n\nsupabase/postgres:17.11.0.002@${digest}\n`);
    expect(lock.findings).toEqual([]);
    expect(lock.images.get('supabase/postgres')).toEqual({ tag: '17.11.0.002', digest });
  });

  it('refuses a line without a tag or a sha256 digest', () => {
    expect(parseLock('supabase/postgres:17.11.0.002\nbusybox@sha256:abc\n').findings).toEqual([
      'infra/compose/images.lock line 1: expected <image>:<tag>@sha256:<64 hex characters>',
      'infra/compose/images.lock line 2: expected <image>:<tag>@sha256:<64 hex characters>',
    ]);
  });
});

describe('parityFindings (design 01 §6.5 stack-parity: the PostGIS 3.3 trap)', () => {
  const lock = parseLock(`supabase/postgres:17.11.0.002@${digest}\n`);

  it('passes when the CLI runs the pinned Postgres image', () => {
    expect(parityFindings(services('17.11.0.002'), lock)).toEqual([]);
  });

  it('fails when the CLI runs another Postgres image than images.lock pins', () => {
    expect(parityFindings(services('17.12.0.001'), lock)).toEqual([
      'the Supabase CLI runs supabase/postgres:17.12.0.001, but infra/compose/images.lock pins 17.11.0.002; update both together (design 01 §6.5)',
    ]);
  });

  it('fails when images.lock pins no Postgres image, or the CLI reports none', () => {
    expect(parityFindings(services('17.11.0.002'), parseLock(''))).toEqual([
      'infra/compose/images.lock pins no supabase/postgres image',
    ]);
    expect(parityFindings(JSON.stringify({ services: [] }), lock)).toEqual([
      'the Supabase CLI reported no supabase/postgres version',
    ]);
  });

  it('holds for the repository: images.lock is well-formed and pins supabase/postgres', () => {
    const real = parseLock(read('infra/compose/images.lock'));
    expect(real.findings).toEqual([]);
    expect(real.images.get('supabase/postgres')?.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });
});

describe('the sidecar compose file (design 01 §3: every image by digest, listed in images.lock)', () => {
  it('pins each image by digest, with the same line in images.lock', () => {
    const lock = read('infra/compose/images.lock');
    const images = [
      ...read('infra/compose/docker-compose.dev.yml').matchAll(/^\s*image:\s*(\S+)/gm),
    ].map((match) => match[1] ?? '');
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      expect(image).toMatch(/^[\w./-]+:[\w.-]+@sha256:[0-9a-f]{64}$/);
      expect(lock.split(/\r?\n/)).toContain(image);
    }
  });
});

describe('parityFindings, an empty answer (B03a coverage)', () => {
  it('fails when the CLI prints no services list', () => {
    const lock = parseLock(`supabase/postgres:17.11.0.002@sha256:${'a'.repeat(64)}\n`);
    expect(parityFindings('{}', lock)).toEqual([
      'the Supabase CLI reported no supabase/postgres version',
    ]);
  });
});

describe('parityFindings, the -o json array (B03a: CI printed no JSON without -o json)', () => {
  it('reads the array that `supabase services -o json` prints', () => {
    const lock = parseLock(`supabase/postgres:17.11.0.002@sha256:${'a'.repeat(64)}\n`);
    const array = JSON.stringify([{ local: '17.11.0.002', name: 'supabase/postgres', remote: '' }]);
    expect(parityFindings(array, lock)).toEqual([]);
  });
});
