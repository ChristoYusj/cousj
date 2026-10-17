// The pre-commit hook's format check (design 09 §2.7): Prettier judges the staged content itself
// (the blob in Git's index), not the working-tree file, so a partly staged or unformatted change
// cannot slip through. The files that decide formatting must have no unstaged changes, so the rules
// applied are the staged ones.
// Usage: node tools/checks/staged-format.ts
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import * as prettier from 'prettier';
import { repoRoot } from './lib/repo.ts';

/** A staged file with its content, or with a reader called only if Prettier will check it. */
export type StagedFile = { path: string; text: string } | { path: string; read: () => string };

// Read from the working tree by Prettier: what it ignores and how it formats.
const FORMAT_CONFIG = [
  '.prettierignore',
  '.gitignore',
  '.editorconfig',
  'prettier.config.js',
  'packages/config/prettier.config.js',
  'package.json',
];

/** The formatter's own files among the paths with unstaged changes. */
export function checkConfigClean(unstagedPaths: string[]): string[] {
  return unstagedPaths.filter((path) => FORMAT_CONFIG.includes(path));
}

/** The repo-relative paths whose staged content Prettier would change. */
export async function checkStagedFormat(files: StagedFile[]): Promise<string[]> {
  // The same ignore files as `prettier --check .`, so the hook and format:check agree.
  const ignorePath = [join(repoRoot, '.gitignore'), join(repoRoot, '.prettierignore')];
  const unformatted: string[] = [];
  for (const file of files) {
    const absolute = join(repoRoot, file.path);
    const info = await prettier.getFileInfo(absolute, { ignorePath });
    if (info.ignored || info.inferredParser === null) continue;
    const options = (await prettier.resolveConfig(absolute)) ?? {};
    const text = 'text' in file ? file.text : file.read();
    if (!(await prettier.check(text, { ...options, filepath: absolute }))) {
      unformatted.push(file.path);
    }
  }
  return unformatted;
}

function git(args: string[]): string {
  return execFileSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

const paths = (output: string): string[] => output.split('\0').filter((path) => path !== '');

/* v8 ignore next -- @preserve */
async function main(): Promise<void> {
  const dirtyConfig = checkConfigClean(paths(git(['diff', '--name-only', '-z'])));
  if (dirtyConfig.length > 0) {
    console.error(
      'pre-commit: refused. These formatter files have unstaged changes; stage or revert them:',
    );
    for (const path of dirtyConfig) console.error(`  - ${path}`);
    process.exit(1);
  }
  const staged = paths(git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']));
  // Lazy: a blob is read only when Prettier will check it, so large binaries are never loaded.
  const files = staged.map((path) => ({ path, read: () => git(['show', `:${path}`]) }));
  const unformatted = await checkStagedFormat(files);
  if (unformatted.length > 0) {
    console.error('pre-commit: refused. The staged content of these files is not formatted:');
    for (const path of unformatted) console.error(`  - ${path}`);
    console.error("Run 'pnpm format', then stage the result.");
    process.exit(1);
  }
}

/* v8 ignore next -- @preserve */
if (import.meta.main) await main();
