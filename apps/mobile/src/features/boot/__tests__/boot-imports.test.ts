// 05 §2: "A feature imports another feature only through its index.ts." The boot feature's files reach
// another feature (auth's Provider type) only through that feature's index (issue #121). Every source
// file under features/boot is read, nested folders included, and each relative specifier is resolved
// against its file's own folder: only a path that lands inside another features/<x>/ at something other
// than that feature's index breaks the rule (lib, theme, ui, assets and boot's own files do not).
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const featuresDir = resolve(__dirname, '..', '..');
const bootDir = join(featuresDir, 'boot');
const sources = readdirSync(bootDir, { recursive: true, encoding: 'utf8' })
  .map((path) => path.split(sep).join('/'))
  .filter(
    (path) =>
      /\.tsx?$/u.test(path) &&
      !/\.test\.tsx?$/u.test(path) &&
      !path.split('/').includes('__tests__'),
  )
  .sort();

/** Every specifier of a file: `from '…'` (import and re-export), side-effect `import '…'`, `import('…')`, `require('…')`. */
function specifiers(text: string): string[] {
  return [
    ...text.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])([^'"]+)\1/gu),
  ].map((match) => match[2] ?? '');
}

/** The relative specifiers of `file` that land inside another feature somewhere other than its index. */
function deepImports(file: string, text: string): string[] {
  return specifiers(text)
    .filter((spec) => spec.startsWith('.'))
    .filter((spec) => {
      const parts = relative(featuresDir, resolve(dirname(file), spec)).split(sep);
      const [feature, ...rest] = parts;
      if (feature === undefined || feature === '..' || feature === 'boot') return false;
      return !(rest.length === 0 || (rest.length === 1 && /^index(\.tsx?)?$/u.test(rest[0] ?? '')));
    })
    .map((spec) => `${relative(bootDir, file).split(sep).join('/')}: ${spec}`);
}

describe('the scanner', () => {
  const screen = join(bootDir, 'screens', 'Planted.tsx');
  const top = join(bootDir, 'planted.ts');

  it('flags a deep import of another feature from a nested folder', () => {
    expect(deepImports(screen, "import type { P } from '../../auth/sign-in';")).toEqual([
      'screens/Planted.tsx: ../../auth/sign-in',
    ]);
  });

  it('flags side-effect, dynamic, require and re-export forms', () => {
    const text = [
      "import '../auth/sign-in';",
      "const a = await import('../auth/sign-in');",
      "const b = require('../auth/sign-in');",
      "export * from '../auth/sign-in';",
    ].join('\n');
    expect(deepImports(top, text)).toHaveLength(4);
  });

  it("allows another feature's index", () => {
    const text = "import type { P } from '../auth';\nimport type { Q } from '../auth/index';";
    expect(deepImports(top, text)).toEqual([]);
    expect(deepImports(screen, "import type { P } from '../../auth';")).toEqual([]);
  });

  it('allows paths outside the features folder and inside boot', () => {
    const text = [
      "import { a } from '../../lib/large-secure-store';",
      "import { b } from '../../theme/theme';",
    ].join('\n');
    expect(deepImports(top, text)).toEqual([]);
    expect(
      deepImports(
        screen,
        "import { useAppTheme } from '../../../theme/theme';\nimport { x } from '../index';",
      ),
    ).toEqual([]);
  });
});

describe('the boot feature imports another feature only through its index (05 §2)', () => {
  it('reads the source files of features/boot, nested folders included', () => {
    expect(sources).toEqual(
      expect.arrayContaining([
        'boot-machine.ts',
        'public-config.ts',
        'index.ts',
        'screens/NotFoundScreen.tsx',
        'screens/UpdateRequiredScreen.tsx',
      ]),
    );
  });

  it('imports auth from boot-machine.ts', () => {
    const text = readFileSync(join(bootDir, 'boot-machine.ts'), 'utf8');
    expect(specifiers(text).some((spec) => spec.startsWith('../auth'))).toBe(true);
  });

  it('reaches no other feature past its index', () => {
    const deep = sources.flatMap((path) => {
      const file = join(bootDir, path);
      return deepImports(file, readFileSync(file, 'utf8'));
    });
    expect(deep).toEqual([]);
  });
});
