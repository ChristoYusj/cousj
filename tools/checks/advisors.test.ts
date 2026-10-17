import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { read } from './lib/repo.ts';
import { advisorFindings, checkAllowList, type Lint } from './advisors.ts';

const lint = (name: string, level: string, cacheKey: string): Lint => ({
  name,
  level,
  detail: `${name} detail`,
  cache_key: cacheKey,
});

describe('advisorFindings (design 09 §4.14: splinter, 0 ERROR, WARNs allow-listed with reasons)', () => {
  const allow = [{ name: 'extension_in_public', cache_key: 'extension_in_public_x', reason: 'r' }];

  it('passes INFO, and a WARN that the allow-list names exactly', () => {
    const rows = [
      lint('unindexed_foreign_keys', 'INFO', 'a'),
      lint('extension_in_public', 'WARN', 'extension_in_public_x'),
    ];
    expect(advisorFindings(rows, allow)).toEqual([]);
  });

  it('fails on every ERROR, allow-listed or not', () => {
    const rows = [lint('rls_disabled_in_public', 'ERROR', 'rls_disabled_in_public_public_canary')];
    const listed = [
      {
        name: 'rls_disabled_in_public',
        cache_key: 'rls_disabled_in_public_public_canary',
        reason: 'r',
      },
    ];
    expect(advisorFindings(rows, listed)).toEqual([
      'ERROR rls_disabled_in_public (rls_disabled_in_public_public_canary): rls_disabled_in_public detail',
    ]);
  });

  it('fails on a WARN the allow-list does not name, even under the same lint name', () => {
    expect(
      advisorFindings([lint('extension_in_public', 'WARN', 'extension_in_public_y')], allow),
    ).toEqual([
      'WARN extension_in_public (extension_in_public_y): extension_in_public detail; allow-list it in security/splinter-allow.yaml with a reason, or fix it',
    ]);
  });
});

describe('checkAllowList', () => {
  it('needs a name, a cache_key and a reason for every entry', () => {
    expect(checkAllowList({ allow: [{ name: 'a', cache_key: 'b', reason: '' }] })).toEqual([
      'security/splinter-allow.yaml entry 1: reason is missing',
    ]);
    expect(checkAllowList({ allow: 'x' })).toEqual([
      'security/splinter-allow.yaml: allow must be a list',
    ]);
  });

  it('holds for the repository file', () => {
    expect(checkAllowList(parse(read('security/splinter-allow.yaml')))).toEqual([]);
  });
});
