// pnpm docs:gen (design 09 §9.3): writes the generated docs (steps.md, the FS cards, the configuration
// reference). Later steps add the ERD, the catalogues, the matrices and the screenshots.
// Usage: node tools/docs/gen.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { repoRoot } from '../checks/lib/repo.ts';
import { generatedFiles } from './check.ts';

let written = 0;
for (const [path, text] of generatedFiles()) {
  const absolute = join(repoRoot, path);
  mkdirSync(dirname(absolute), { recursive: true });
  writeFileSync(absolute, text);
  written += 1;
}
console.log(`docs:gen: wrote ${String(written)} files`);
