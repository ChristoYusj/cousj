// The i18n check (design 05 §13.2, 07 §8.3, §8.5, 09 §2.6; B04a): packages/i18n/en.json and the keys the
// apps use stay in step. It fails on a key an app uses that the catalogue lacks, on a catalogue key no app
// uses, on a key name outside 05 §13.2's form, and on a banned word of 07 §8.3 in any value. It reads the
// apps' code with the TypeScript compiler the repository already has, in place of i18next-cli (decisions
// log, B04a). A key is used where it is a literal in t(), i18n.t() or tk(), or an i18nKey attribute; a
// template key with a fixed start (t(`errors.${code}`)) uses every key under that start. A key held in a
// variable counts where tk() marked it. Test files do not keep a key alive.
// Usage: node tools/checks/i18n.ts
import ts from 'typescript';
import { read, walk } from './lib/repo.ts';

const CATALOGUE = 'packages/i18n/en.json';
const BANNED = 'packages/i18n/banned-words.json';

export interface KeyUses {
  /** Each key, with the first place (path:line) that uses it. */
  keys: Map<string, string>;
  /** The fixed start of each template key, with the first place that uses it. */
  prefixes: Map<string, string>;
  problems: string[];
}

export interface BannedWord {
  pattern: RegExp;
  /** Phrases removed before the match ("fuel price"). */
  except: string[];
  source: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** `t` and `tk` called by name, and any `.t` method (`i18n.t`). */
function keyFunction(callee: ts.Expression): string | undefined {
  if (ts.isIdentifier(callee) && (callee.text === 't' || callee.text === 'tk')) return callee.text;
  if (ts.isPropertyAccessExpression(callee) && callee.name.text === 't') return 't';
  return undefined;
}

function literalText(node: ts.Node | undefined): string | undefined {
  return node !== undefined &&
    (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : undefined;
}

/** The keys and key prefixes one source file asks for. */
export function findKeyUses(path: string, text: string): KeyUses {
  const uses: KeyUses = { keys: new Map(), prefixes: new Map(), problems: [] };
  const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  const where = (node: ts.Node): string =>
    `${path}:${String(source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1)}`;
  const add = (map: Map<string, string>, key: string, node: ts.Node): void => {
    if (!map.has(key)) map.set(key, where(node));
  };

  const visit = (node: ts.Node): void => {
    const name = ts.isCallExpression(node) ? keyFunction(node.expression) : undefined;
    if (name !== undefined && ts.isCallExpression(node)) {
      const [argument] = node.arguments;
      const key = literalText(argument);
      if (argument === undefined) uses.problems.push(`${where(node)}: ${name}() has no key`);
      else if (key !== undefined) add(uses.keys, key, node);
      else if (name === 'tk') uses.problems.push(`${where(node)}: tk() needs a literal key`);
      else if (ts.isTemplateExpression(argument) && argument.head.text !== '') {
        add(uses.prefixes, argument.head.text, node);
      }
    }
    if (ts.isJsxAttribute(node) && node.name.getText(source) === 'i18nKey') {
      const value = node.initializer;
      const key =
        literalText(value) ??
        (value !== undefined && ts.isJsxExpression(value)
          ? literalText(value.expression)
          : undefined);
      if (key === undefined) uses.problems.push(`${where(node)}: i18nKey needs a literal key`);
      else add(uses.keys, key, node);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return uses;
}

/** Every file's uses as one, keeping the first place each key and prefix is used. */
export function mergeUses(all: KeyUses[]): KeyUses {
  const merged: KeyUses = { keys: new Map(), prefixes: new Map(), problems: [] };
  for (const uses of all) {
    for (const [key, at] of uses.keys) if (!merged.keys.has(key)) merged.keys.set(key, at);
    for (const [prefix, at] of uses.prefixes) {
      if (!merged.prefixes.has(prefix)) merged.prefixes.set(prefix, at);
    }
    merged.problems.push(...uses.problems);
  }
  return merged;
}

/** packages/i18n/banned-words.json, each pattern compiled case-insensitively. */
export function loadBannedWords(json: string): BannedWord[] {
  const parsed: unknown = JSON.parse(json);
  const list = isRecord(parsed) ? parsed['patterns'] : undefined;
  if (!Array.isArray(list)) throw new Error(`${BANNED}: "patterns" must be a list`);
  return list.map((entry: unknown, index): BannedWord => {
    const at = `${BANNED}: entry ${String(index)}`;
    if (
      !isRecord(entry) ||
      typeof entry['pattern'] !== 'string' ||
      typeof entry['source'] !== 'string'
    ) {
      throw new Error(`${at} needs a pattern and a source`);
    }
    const except: unknown = entry['except'] ?? [];
    if (!Array.isArray(except) || !except.every((phrase) => typeof phrase === 'string')) {
      throw new Error(`${at}: except must be a list of phrases`);
    }
    try {
      return { pattern: new RegExp(entry['pattern'], 'i'), except, source: entry['source'] };
    } catch {
      throw new Error(`${at}: the pattern "${entry['pattern']}" does not compile`);
    }
  });
}

// 05 §13.2: feature.screen.element[.state], lowerCamel segments; an error code keeps its snake_case
// (`errors.seat_unavailable`, 07 §8.5) and a plural its i18next suffix (`trip.seatsLeft_one`).
const KEY_NAME = /^[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*(?:_[a-z0-9]+)*)+$/;
const PLURAL = /_(?:zero|one|two|few|many|other)$/;

/** en.json on its own: shape, key names, empty values and the banned words. */
export function checkCatalogue(catalogue: unknown, banned: BannedWord[]): string[] {
  if (!isRecord(catalogue))
    return [`${CATALOGUE}: must be a flat JSON object of key → English string`];
  const problems: string[] = [];
  for (const [key, value] of Object.entries(catalogue)) {
    if (!KEY_NAME.test(key)) {
      problems.push(
        `${CATALOGUE}: "${key}" is not a key name of 05 §13.2 (lowerCamel segments joined by dots)`,
      );
    }
    if (typeof value !== 'string') {
      problems.push(`${CATALOGUE}: "${key}" must be a string`);
      continue;
    }
    if (value.trim() === '') {
      problems.push(`${CATALOGUE}: "${key}" is empty`);
      continue;
    }
    for (const word of banned) {
      const text = word.except.reduce(
        (rest, phrase) =>
          rest.replace(new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' '),
        value,
      );
      const match = word.pattern.exec(text);
      if (match !== null) {
        problems.push(`${CATALOGUE}: "${key}" uses the banned word "${match[0]}" (07 §8.3)`);
      }
    }
  }
  return problems;
}

/** The catalogue against the apps' keys: none missing, none unused (05 §13.2). */
export function compareKeys(catalogue: Record<string, unknown>, uses: KeyUses): string[] {
  const keys = Object.keys(catalogue);
  const present = new Set([...keys, ...keys.map((key) => key.replace(PLURAL, ''))]);
  const prefixes = [...uses.prefixes.keys()];
  const problems: string[] = [];
  for (const [key, at] of uses.keys) {
    if (!present.has(key)) problems.push(`${at}: the key "${key}" is not in ${CATALOGUE}`);
  }
  for (const [prefix, at] of uses.prefixes) {
    if (!keys.some((key) => key.startsWith(prefix))) {
      problems.push(`${at}: no key in ${CATALOGUE} starts with "${prefix}"`);
    }
  }
  for (const key of keys) {
    const used =
      uses.keys.has(key) ||
      uses.keys.has(key.replace(PLURAL, '')) ||
      prefixes.some((prefix) => key.startsWith(prefix));
    if (!used) {
      problems.push(`${CATALOGUE}: "${key}" is not used by any app (05 §13.2: unused keys fail)`);
    }
  }
  return problems;
}

const SOURCE = /^apps\/[^/]+\/src\/.+\.tsx?$/;
const TEST = /\.test\.tsx?$|\/__tests__\//;

/** The apps' source files the check reads (tests excluded). */
export function sourceFiles(): string[] {
  return walk('apps').filter((path) => SOURCE.test(path) && !TEST.test(path));
}

/** The whole check on the repository: every problem, or none. */
export function checkRepo(): string[] {
  const catalogue: unknown = JSON.parse(read(CATALOGUE));
  const uses = mergeUses(sourceFiles().map((path) => findKeyUses(path, read(path))));
  const problems = [...checkCatalogue(catalogue, loadBannedWords(read(BANNED))), ...uses.problems];
  return isRecord(catalogue) ? [...problems, ...compareKeys(catalogue, uses)] : problems;
}

/* v8 ignore next -- @preserve */
function main(): void {
  const problems = checkRepo();
  if (problems.length > 0) {
    console.error('i18n: refused (design 05 §13.2, 07 §8.3)');
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exitCode = 1;
    return;
  }
  const keys = Object.keys(JSON.parse(read(CATALOGUE)) as object).length;
  console.log(`i18n: OK (${String(keys)} keys, ${String(sourceFiles().length)} source files)`);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
