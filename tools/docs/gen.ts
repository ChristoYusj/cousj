// pnpm docs:gen (design 09 §9.3): writes the generated docs (steps.md, the FS cards, the configuration
// reference). Later steps add the ERD, the catalogues, the matrices and the screenshots.
// Usage: node tools/docs/gen.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { repoRoot } from '../checks/lib/repo.ts';
import { generatedFiles } from './check.ts';

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  // Everything is generated before anything is written, so a damaged card stops the run with no file changed.
  let files: Map<string, string>;
  try {
    files = generatedFiles();
  } catch (error) {
    console.error(`docs:gen: ${(error as Error).message}`);
    process.exit(1);
  }
  for (const [path, text] of files) {
    const absolute = join(repoRoot, path);
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, text);
  }
  console.log(`docs:gen: wrote ${String(files.size)} files`);
}
