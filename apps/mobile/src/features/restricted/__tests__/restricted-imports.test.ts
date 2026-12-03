// 05 §2's module rules: "Screens never call `supabase` directly; they call hooks from `queries.ts`, which
// call `api.ts`." Every file under features/restricted/screens is read: none reaches lib/supabase or a
// @supabase package; the restricted feature's calls live in its queries.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const screensDir = resolve(__dirname, '..', 'screens');
const supabaseModule = resolve(__dirname, '..', '..', '..', 'lib', 'supabase');
const screens = readdirSync(screensDir)
  .filter((file) => /\.tsx?$/u.test(file))
  .sort();

/** Every specifier of a file: `from '…'` (import and re-export), side-effect `import '…'`, `import('…')`, `require('…')`. */
function specifiers(text: string): string[] {
  return [
    ...text.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])([^'"]+)\1/gu),
  ].map((match) => match[2] ?? '');
}

/** The specifiers of `file` that reach Supabase: lib/supabase (with or without its extension) or @supabase/*. */
function supabaseImports(file: string): string[] {
  return specifiers(readFileSync(file, 'utf8')).filter(
    (spec) =>
      spec.startsWith('@supabase/') ||
      (spec.startsWith('.') &&
        resolve(dirname(file), spec).replace(/\.tsx?$/u, '') === supabaseModule),
  );
}

describe('the restricted screens never call Supabase directly (05 §2)', () => {
  it('reads the screens, the route among them', () => {
    expect(screens).toEqual(
      expect.arrayContaining(['RestrictedRoute.tsx', 'RestrictedScreen.tsx']),
    );
  });

  it.each(screens)('%s imports neither lib/supabase nor @supabase', (file) => {
    expect(supabaseImports(join(screensDir, file))).toEqual([]);
  });
});
