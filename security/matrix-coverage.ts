// node security/matrix-coverage.ts (design 08 §7.5, 09 §4.3; B10): reads the local database's catalog and fails
// when a table, a column restriction, a public/svc function or a Realtime topic prefix (B12) is missing from
// the matrices, or the reverse.
// Local stack only. The check and its tests are tools/security/matrix-coverage.ts and its test file.
import { psqlJson } from '../tools/security/db.ts';
import { loadRls, loadRpc } from '../tools/security/matrix.ts';
import { CATALOG_SQL, coverageFindings, type Catalog } from '../tools/security/matrix-coverage.ts';

function main(): number {
  const catalog = psqlJson(CATALOG_SQL) as Catalog;
  const findings = coverageFindings(catalog, loadRls(), loadRpc());
  if (findings.length > 0) {
    console.error(
      'matrix-coverage: refused (design 08 §7.5: every table, column restriction and function in the matrices)',
    );
    for (const finding of findings) console.error(`  - ${finding}`);
    return 1;
  }
  console.log(
    `matrix-coverage: OK (${String(catalog.tables.length)} tables, ${String(catalog.restrictedColumns.length)} column restrictions, ${String(catalog.functions.length)} public/svc functions, ${String(catalog.topics?.select.length ?? 0)} topic prefixes)`,
  );
  return 0;
}

process.exitCode = main();
