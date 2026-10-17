import { describe, expect, it } from 'vitest';
import { osvVerdict } from './osv.ts';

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
