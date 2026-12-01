// 05 §2: "A feature imports another feature only through its index.ts." The boot feature's files reach
// another feature (auth's Provider type) only through that feature's index (issue #121).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const bootDir = join(__dirname, '..');
const sources = readdirSync(bootDir)
  .filter((name) => /\.tsx?$/u.test(name) && !/\.test\.tsx?$/u.test(name))
  .sort();

/** Every `from '../<feature>…'` specifier of a file: an import from another feature. */
function otherFeatureImports(text: string): string[] {
  return [...text.matchAll(/from\s+'(\.\.\/[^']+)'/gu)].map((match) => match[1] ?? '');
}

describe('the boot feature imports another feature only through its index (05 §2)', () => {
  it('reads the source files of features/boot', () => {
    expect(sources).toEqual(expect.arrayContaining(['boot-machine.ts', 'public-config.ts']));
  });

  it('imports auth from boot-machine.ts', () => {
    const text = readFileSync(join(bootDir, 'boot-machine.ts'), 'utf8');
    expect(otherFeatureImports(text).some((spec) => spec.startsWith('../auth'))).toBe(true);
  });

  it('reaches no other feature past its index', () => {
    const deep = sources.flatMap((name) => {
      const text = readFileSync(join(bootDir, name), 'utf8');
      return otherFeatureImports(text)
        .filter((spec) => !/^\.\.\/[^/]+(\/index)?$/u.test(spec))
        .map((spec) => `${name}: ${spec}`);
    });
    expect(deep).toEqual([]);
  });
});
