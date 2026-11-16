import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { osvArgs, osvBinary, osvVerdict, osvVersionMatches } from './osv.ts';

describe('osvVerdict (design 08 §18.1: known-vulnerable dependencies)', () => {
  it('passes a clean scan', () => {
    expect(osvVerdict(0, 'Scanned /src/pnpm-lock.yaml file and found 169 packages\n')).toEqual([]);
  });

  it('fails when vulnerabilities are found', () => {
    expect(osvVerdict(1, '')).toEqual(['osv-scanner found known vulnerabilities (exit 1)']);
  });

  it('fails a scan that could not reach its database, though osv-scanner exits 0', () => {
    const stderr =
      'Error during extraction: (extracting as vulnmatch/osvdev) max retries exceeded: request failed\n';
    expect(osvVerdict(0, stderr)).toEqual([
      'osv-scanner reported an error, so the result cannot be trusted: Error during extraction: (extracting as vulnmatch/osvdev) max retries exceeded: request failed',
    ]);
  });
});

// B02a local-ci: pnpm verify runs the same osv-scanner, with the same arguments, as the static job.
describe('the local osv-scanner run (B02a local-ci)', () => {
  it('uses fetch-tool’s local binary when it exists, else the one on the PATH', () => {
    expect(osvBinary('win32', () => true)).toMatch(
      /node_modules[\\/]\.cache[\\/]tools[\\/]bin[\\/]osv-scanner\.exe$/,
    );
    expect(osvBinary('linux', () => true)).toMatch(/bin[\\/]osv-scanner$/);
    expect(osvBinary('linux', () => false)).toBe('osv-scanner');
  });

  it('accepts only the pinned version', () => {
    const output = 'osv-scanner version: 2.6.0\nosv-scalibr version: 0.4.1\ncommit: abc\n';
    expect(osvVersionMatches(output, '2.6.0')).toBe(true);
    expect(osvVersionMatches('osv-scanner version: 2.6.01\n', '2.6.0')).toBe(false);
    expect(osvVersionMatches('osv-scanner version: 2.5.0\n', '2.6.0')).toBe(false);
    expect(osvVersionMatches('', '2.6.0')).toBe(false);
  });

  it('scans pnpm-lock.yaml alone, as CI does (the design-time tools never ship, B02b)', () => {
    expect(osvArgs()).toEqual(['scan', 'source', '--lockfile=pnpm-lock.yaml']);
  });

  it('pins osv-scanner for the Linux runner and the Windows PC, from the same release', () => {
    const osv = (
      JSON.parse(
        readFileSync(fileURLToPath(new URL('./versions.json', import.meta.url)), 'utf8'),
      ) as {
        binaries: Record<
          string,
          { version: string; assets: Record<string, { url: string; archive: string; bin: string }> }
        >;
      }
    ).binaries['osv-scanner'];
    expect(Object.keys(osv?.assets ?? {}).sort()).toEqual(['linux-x64', 'win32-x64']);
    const windows = osv?.assets['win32-x64'];
    expect(windows?.url).toBe(
      `https://github.com/google/osv-scanner/releases/download/v${osv?.version ?? ''}/osv-scanner_windows_amd64.exe`,
    );
    expect(windows?.archive).toBe('none');
    expect(windows?.bin).toBe('osv-scanner.exe');
  });
});
