// 05 §2: a feature imports another feature only through its index.ts. Each specifier of the find feature's
// sources (`from '…'`, `import('…')`, `require('…')`) is resolved against its file's folder; when it lands
// inside another feature, it must be that feature's folder or its index, never a file deeper in it. The
// features are read from the folder, so one added later is checked too.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const ROOT = join(__dirname, '..');
const FEATURES = dirname(ROOT);
const OTHERS = readdirSync(FEATURES)
  .map((name) => join(FEATURES, name))
  .filter((path) => path !== ROOT && statSync(path).isDirectory());

/** The feature's source files, tests left out. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

/** The relative specifiers of a source, in `from`, `import()` and `require()`. */
function specifiers(text: string): string[] {
  const pattern = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*)['"](\.[^'"]*)['"]/g;
  return [...text.matchAll(pattern)].map((match) => match[1] ?? '');
}

/** The specifiers of a file that reach inside another feature, past its folder and its index. */
function deepImports(file: string, text: string): string[] {
  return specifiers(text).filter((spec) => {
    const target = resolve(dirname(file), spec);
    return OTHERS.some((feature) => {
      const inside = relative(feature, target);
      if (inside === '' || inside.startsWith('..')) return false;
      return !/^index(\.tsx?)?$/.test(inside);
    });
  });
}

describe('the find feature imports other features through their index', () => {
  it('has sources and other features to check', () => {
    expect(sources(ROOT).length).toBeGreaterThan(0);
    expect(OTHERS.map((path) => path.slice(FEATURES.length + 1))).toContain('publish');
  });

  it('catches a deep import however it is written, and lets the index through', () => {
    const file = join(ROOT, 'screens', 'Planted.tsx');
    const planted = [
      "import { a } from '../../publish/when';",
      "import { b } from '../../../features/publish/when';",
      "const c = import('../../publish/form');",
      "const d = require('../../settings/screens/AboutScreen');",
      "import { e } from '../../publish';",
      "import { f } from '../../publish/index';",
      "import { g } from '../form';",
    ].join('\n');
    expect(deepImports(file, planted)).toEqual([
      '../../publish/when',
      '../../../features/publish/when',
      '../../publish/form',
      '../../settings/screens/AboutScreen',
    ]);
  });

  it.each(sources(ROOT).map((path) => [path.slice(ROOT.length + 1), path]))(
    '%s reaches no file inside another feature',
    (_name, path) => {
      expect(deepImports(path, readFileSync(path, 'utf8'))).toEqual([]);
    },
  );
});
