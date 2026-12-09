// The mobile Jest config is lighter on a PC than in CI (CI unset: two workers and a memory limit).
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it } from 'vitest';
import { repoRoot } from './lib/repo.ts';

const require = createRequire(import.meta.url);
const path = `${repoRoot}/apps/mobile/jest.config.js`;
const forget = (): void => {
  Reflect.deleteProperty(require.cache, require.resolve(path));
};
const setEnv = (name: string, value: string | undefined): void => {
  if (value === undefined) Reflect.deleteProperty(process.env, name);
  else process.env[name] = value;
};
const load = (ci: string | undefined, actions?: string): Record<string, unknown> => {
  const saved = [process.env['CI'], process.env['GITHUB_ACTIONS']];
  setEnv('CI', ci);
  setEnv('GITHUB_ACTIONS', actions);
  forget();
  try {
    return require(path) as Record<string, unknown>;
  } finally {
    setEnv('CI', saved[0]);
    setEnv('GITHUB_ACTIONS', saved[1]);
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

  it('treats GitHub Actions as CI even when CI is unset', () => {
    const config = load(undefined, 'true');
    expect(config['maxWorkers']).toBe('50%');
    expect(config).not.toHaveProperty('workerIdleMemoryLimit');
  });
});
