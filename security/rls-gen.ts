// pnpm rls:gen [--check] (design 08 §7.2, 09 §4.3; B10): writes supabase/tests/rls/ and supabase/tests/rpc/
// from security/rls-matrix.yaml and rpc-matrix.yaml; --check writes nothing and fails on a stale, missing or
// extra generated file. The generator and its tests are tools/security/rls-gen.ts and rls-gen.test.ts.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { repoRoot } from '../tools/checks/lib/repo.ts';
import {
  loadMatrixPersonas,
  loadRls,
  loadRpc,
  validateRls,
  validateRpc,
} from '../tools/security/matrix.ts';
import { generate, readGenerated, staleFindings } from '../tools/security/rls-gen.ts';

function main(argv: string[]): number {
  const personas = loadMatrixPersonas();
  const codes = personas.map((persona) => persona.code);
  const rls = loadRls();
  const rpc = loadRpc();
  const invalid = [...validateRls(rls, codes), ...validateRpc(rpc, codes)];
  if (invalid.length > 0) {
    console.error('rls:gen: the matrices are invalid');
    for (const finding of invalid) console.error(`  - ${finding}`);
    return 1;
  }
  const expected = generate(rls, rpc, personas);
  const onDisk = readGenerated();
  if (argv.includes('--check')) {
    const findings = staleFindings(expected, onDisk);
    if (findings.length > 0) {
      console.error('rls:gen --check: the generated pgTAP is out of date');
      for (const finding of findings) console.error(`  - ${finding}`);
      return 1;
    }
    console.log(`rls:gen --check: OK (${String(expected.size)} generated files up to date)`);
    return 0;
  }
  for (const path of onDisk.keys()) if (!expected.has(path)) rmSync(join(repoRoot, path));
  for (const [path, text] of expected) {
    mkdirSync(dirname(join(repoRoot, path)), { recursive: true });
    writeFileSync(join(repoRoot, path), text);
  }
  console.log(`rls:gen: wrote ${String(expected.size)} files`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
