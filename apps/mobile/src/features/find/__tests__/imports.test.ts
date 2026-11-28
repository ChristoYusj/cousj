// 05 §2: a feature imports another feature only through its index.ts. The find feature's sources may reach
// the publish feature as `../publish` or `../../publish`, never one of its files.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');

/** The feature's source files, tests left out. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('the find feature imports other features through their index', () => {
  it('has sources to check', () => {
    expect(sources(ROOT).length).toBeGreaterThan(0);
  });

  it.each(sources(ROOT).map((path) => [path.slice(ROOT.length + 1), path]))(
    '%s reaches no file inside another feature',
    (_name, path) => {
      const specifiers = [...readFileSync(path, 'utf8').matchAll(/from '([^']+)'/g)].map(
        (match) => match[1] ?? '',
      );
      const deep = specifiers.filter((spec) =>
        /^(\.\.\/)+(publish|auth|boot|settings)\/./.test(spec),
      );
      expect(deep).toEqual([]);
    },
  );
});
