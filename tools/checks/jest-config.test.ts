// The mobile Jest config is lighter on a PC than in CI (CI unset: two workers and a memory limit).
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it } from 'vitest';
import { repoRoot } from './lib/repo.ts';

const require = createRequire(import.meta.url);
const path = `${repoRoot}/apps/mobile/jest.config.js`;
const forget = (): void => {
  Reflect.deleteProperty(require.cache, require.resolve(path));
};
const load = (ci: string | undefined): Record<string, unknown> => {
  const saved = process.env['CI'];
  if (ci === undefined) Reflect.deleteProperty(process.env, 'CI');
  else process.env['CI'] = ci;
  forget();
  try {
    return require(path) as Record<string, unknown>;
  } finally {
    if (saved === undefined) Reflect.deleteProperty(process.env, 'CI');
    else process.env['CI'] = saved;
  }
};

afterEach(forget);

describe('apps/mobile/jest.config.js workers', () => {
  it('caps workers at 2 and sets a memory limit when CI is unset', () => {
    const config = load(undefined);
    expect(config['maxWorkers']).toBe(2);
    expect(config['workerIdleMemoryLimit']).toBe('1GB');
  });

  it('keeps CI as it was: 50 % of the cores, no memory limit', () => {
    const config = load('true');
    expect(config['maxWorkers']).toBe('50%');
    expect(config).not.toHaveProperty('workerIdleMemoryLimit');
  });
});
