// The pre-commit hook's format check (design 09 §2.7): Prettier judges the staged content itself
// (the blob in Git's index), not the working-tree file, so a partly staged or unformatted change
// cannot slip through.
// Usage: node tools/checks/staged-format.ts
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';

/** A staged file with its content, or with a reader called only if Prettier will check it. */
export type StagedFile = { path: string; text: string } | { path: string; read: () => string };

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

/** The repo-relative paths whose staged content Prettier would change. */
export async function checkStagedFormat(files: StagedFile[]): Promise<string[]> {
  const ignorePath = join(repoRoot, '.prettierignore');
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

async function main(): Promise<void> {
  const paths = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'])
    .split('\0')
    .filter((path) => path !== '');
  // Lazy: a blob is read only when Prettier will check it, so large binaries are never loaded.
  const files = paths.map((path) => ({ path, read: () => git(['show', `:${path}`]) }));
  const unformatted = await checkStagedFormat(files);
  if (unformatted.length > 0) {
    console.error('pre-commit: refused. The staged content of these files is not formatted:');
    for (const path of unformatted) console.error(`  - ${path}`);
    console.error("Run 'pnpm format', then stage the result.");
    process.exit(1);
  }
}

if (import.meta.main) await main();
