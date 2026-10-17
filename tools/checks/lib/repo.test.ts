import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { repoRoot, walk } from './repo.ts';

describe('repoRoot', () => {
  it('is the repository root whatever the working directory (Vitest runs in tools/)', () => {
    expect(existsSync(join(repoRoot, 'pnpm-workspace.yaml'))).toBe(true);
  });
});

describe('walk', () => {
  let root = '';
  const files = [
    'apps/mobile/src/ios/kept.ts',
    'apps/mobile/src/features/build/kept.ts',
    'apps/mobile/ios/generated.m',
    'apps/mobile/android/generated.kt',
    'packages/net/build/generated.js',
    'packages/net/dist/generated.js',
    'packages/net/src/kept.ts',
    'packages/net/node_modules/dep/index.js',
    'coverage/report.json',
  ];

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'cousj-walk-'));
    for (const path of files) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), '');
    }
    // A directory link back to the root: the walk must not follow it.
    symlinkSync(root, join(root, 'packages', 'loop'), 'junction');
  });

  afterAll(() => {
    rmSync(join(root, 'packages', 'loop'), { recursive: false, force: true });
    rmSync(root, { recursive: true, force: true });
  });

  it('skips generated folders only where they are generated, not source folders of the same name', () => {
    expect(walk('.', root).sort()).toEqual([
      'apps/mobile/src/features/build/kept.ts',
      'apps/mobile/src/ios/kept.ts',
      'packages/net/src/kept.ts',
    ]);
  });
});
