// node security/inventory-check.ts (design 02 §11, 08 P1.5 T-INV-01, 09 §2.3; B11c): reads the local
// database's catalog and fails when a column of a table in a schema we own has no docs/data-inventory.yaml
// entry, or the reverse, or when an entry breaks 02 §11's rules. Local stack only. The check and its tests are
// tools/security/inventory-check.ts and its test file.
import { parse } from 'yaml';
import { read } from '../tools/checks/lib/repo.ts';
import { psqlJson } from '../tools/security/db.ts';
import {
  INVENTORY_CATALOG_SQL,
  INVENTORY_FILE,
  inventoryFindings,
  type InventoryCatalog,
} from '../tools/security/inventory-check.ts';

function main(): number {
  const catalog = psqlJson(INVENTORY_CATALOG_SQL) as InventoryCatalog;
  const findings = inventoryFindings(catalog, parse(read(INVENTORY_FILE)));
  if (findings.length > 0) {
    console.error(
      `inventory-check: refused (design 02 §11: one ${INVENTORY_FILE} entry per column, and the reverse)`,
    );
    for (const finding of findings) console.error(`  - ${finding}`);
    return 1;
  }
  console.log(
    `inventory-check: OK (${String(catalog.columns.length)} columns, each with its ${INVENTORY_FILE} entry)`,
  );
  return 0;
}

process.exitCode = main();
