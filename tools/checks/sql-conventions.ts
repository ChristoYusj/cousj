// The SQL conventions of design 09's SQL row and CLAUDE.md, checked on every migration (B03a): every table
// created in our schemas (public, private, svc) enables row level security in the same migration; every
// SECURITY DEFINER function has `set search_path = ''` and the `revoke … from public, anon` pair; no
// dynamic SQL is built with `||` (use format() with %I and %L); every public and svc function has a
// `comment on function`. A scan with no database: comments are dropped and function bodies are set aside.
// Usage: node tools/checks/sql-conventions.ts
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { read, repoRoot } from './lib/repo.ts';

const OURS = new Set(['public', 'private', 'svc']);
const COMMENTED = new Set(['public', 'svc']);
const NAME = String.raw`((?:"?\w+"?\.)?"?\w+"?)`;

/** The text with comments removed and every dollar-quoted body replaced by `$body<n>$`, and the bodies. */
function split(sql: string): { code: string; bodies: string[] } {
  const bodies: string[] = [];
  let code = '';
  let index = 0;
  while (index < sql.length) {
    const rest = sql.slice(index);
    if (rest.startsWith('--')) {
      const end = sql.indexOf('\n', index);
      index = end < 0 ? sql.length : end;
    } else if (rest.startsWith('/*')) {
      const end = sql.indexOf('*/', index + 2);
      index = end < 0 ? sql.length : end + 2;
    } else if (rest.startsWith("'")) {
      const literal = /^'(?:[^']|'')*'?/.exec(rest)?.[0] ?? "'";
      code += literal;
      index += literal.length;
    } else {
      const tag = /^\$(\w*)\$/.exec(rest)?.[0];
      if (tag === undefined) {
        code += sql.charAt(index);
        index += 1;
      } else {
        const end = sql.indexOf(tag, index + tag.length);
        const stop = end < 0 ? sql.length : end;
        bodies.push(sql.slice(index + tag.length, stop));
        code += `$body${String(bodies.length - 1)}$`;
        index = end < 0 ? sql.length : end + tag.length;
      }
    }
  }
  return { code, bodies };
}

/** A schema-qualified, lower-case name without quotes; an unqualified name is in public. */
function qualify(raw: string): { schema: string; name: string; full: string } {
  const parts = raw.replace(/"/g, '').toLowerCase().split('.');
  const [schema, name] =
    parts.length === 2 ? [parts[0] ?? '', parts[1] ?? ''] : ['public', parts[0] ?? ''];
  return { schema, name, full: `${schema}.${name}` };
}

/** How a qualified name may be written in another statement: public's may drop the schema. */
const written = (schema: string, name: string): string =>
  schema === 'public'
    ? String.raw`(?:"?public"?\.)?"?${name}"?`
    : String.raw`"?${schema}"?\."?${name}"?`;

export function checkSql(path: string, sql: string): string[] {
  const { code, bodies } = split(sql);
  const findings: string[] = [];

  for (const match of code.matchAll(
    new RegExp(
      String.raw`\bcreate\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?${NAME}`,
      'gi',
    ),
  )) {
    const table = qualify(match[1] ?? '');
    if (!OURS.has(table.schema)) continue;
    const rls = new RegExp(
      String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${written(table.schema, table.name)}\s+enable\s+row\s+level\s+security`,
      'i',
    );
    if (!rls.test(code)) {
      findings.push(
        `${path}: table ${table.full} has no "alter table ${table.full} enable row level security" in this migration`,
      );
    }
  }

  for (const match of code.matchAll(
    new RegExp(String.raw`\bcreate\s+(?:or\s+replace\s+)?function\s+${NAME}\s*\(`, 'gi'),
  )) {
    const fn = qualify(match[1] ?? '');
    const end = code.indexOf(';', match.index);
    const statement = code.slice(match.index, end < 0 ? code.length : end);
    const name = written(fn.schema, fn.name);
    if (/\bsecurity\s+definer\b/i.test(statement)) {
      if (!/\bset\s+search_path\s*(?:=|to)\s*''/i.test(statement)) {
        findings.push(
          `${path}: function ${fn.full} is SECURITY DEFINER without set search_path = ''`,
        );
      }
      const revoke = new RegExp(
        String.raw`\brevoke\s+(?:all(?:\s+privileges)?|execute)\s+on\s+function\s+${name}\s*(?:\([^)]*\))?\s+from\s+public\s*,\s*anon\b`,
        'i',
      );
      if (!revoke.test(code)) {
        findings.push(
          `${path}: function ${fn.full} is SECURITY DEFINER without "revoke … on function ${fn.full} … from public, anon"`,
        );
      }
    }
    // String literals are emptied first, so a `||` inside format()'s text is not counted.
    const body = [...statement.matchAll(/\$body(\d+)\$/g)]
      .map((ref) => bodies[Number(ref[1])] ?? '')
      .join('\n')
      .replace(/'(?:[^']|'')*'/g, "''");
    if (/\bexecute\b[^;]*\|\|/i.test(body)) {
      findings.push(
        `${path}: function ${fn.full} builds dynamic SQL with || (use format() with %I and %L)`,
      );
    }
    if (
      COMMENTED.has(fn.schema) &&
      !new RegExp(String.raw`\bcomment\s+on\s+function\s+${name}\b`, 'i').test(code)
    ) {
      findings.push(`${path}: function ${fn.full} has no "comment on function"`);
    }
  }
  return findings;
}

/* v8 ignore next -- @preserve */
function main(): void {
  const dir = join(repoRoot, 'supabase', 'migrations');
  const files = readdirSync(dir)
    .filter((file) => file.endsWith('.sql'))
    .sort();
  const findings = files.flatMap((file) =>
    checkSql(`supabase/migrations/${file}`, read(`supabase/migrations/${file}`)),
  );
  if (findings.length > 0) {
    console.error('sql-conventions: refused (design 09 §2.4, CLAUDE.md database rules)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(`sql-conventions: OK (${String(files.length)} migrations)`);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
