// The shared logs only grow (CLAUDE.md, How work is built: the shared files are edited last, after the final update
// from main). Two landings lost rows of them in a hand-resolved merge: #245's own rows (restored by #247) and #254's
// rows on main (#255 dropped them, #258 restored them). This check, run by docs:check, refuses:
//   1. a row of a shared log at the merge base of the base branch and the head that the head no longer holds (a
//      pull request drops or rewords a row that main already has);
//   2. a merge commit between the base and the head that drops a row of either of its parents (an update from main,
//      or of another branch, that lost a row of one side: #247's case, where the lost rows were the branch's own).
// A row is a table row, by its cells (padding does not count), or a list item with its wrapped lines (re-wrapping
// does not count); for docs/steps-status.yaml, each step and each split part by its id (its status and notes may
// change). Headings and paragraphs are not rows. A row may be reworded (`reworded`: the same date and step, most of
// its words kept), as when an ADR or a draft migration is renumbered; it is never dropped.
// Usage: docs:check runs it (base refs/remotes/origin/main; rule 1 reads the working tree, rule 2 the merges up to
// HEAD); the base is the base branch as
// fetched, by its full refname (git reads a short "origin/main" as a tag or a local branch of that name first).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export const SHARED_LOGS = [
  'docs/decisions-log.md',
  'docs/AI-USAGE.md',
  'CHANGELOG.md',
  'docs/steps-status.yaml',
];

export interface Result {
  /** The merge base of the base branch and the head that the head was compared with. */
  base: string;
  /** The merge commits between the base and the head that were checked. */
  merges: number;
  /** One line for each dropped row: rule 1's first (in the order of SHARED_LOGS), then each merge's, oldest first. */
  violations: string[];
}

const ITEM = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/;
const SEPARATOR = /^\|[\s:|-]+\|?$/;
const squeeze = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** The rows of a Markdown log: its table rows and its list items. */
export function markdownRows(text: string): Set<string> {
  const rows = new Set<string>();
  let item: string | undefined;
  const close = (): void => {
    if (item !== undefined) rows.add(`- ${squeeze(item)}`);
    item = undefined;
  };
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    const start = ITEM.exec(line);
    if (trimmed.startsWith('|')) {
      close();
      if (!SEPARATOR.test(trimmed)) rows.add(squeeze(trimmed).replace(/\s*\|\s*/g, '|'));
    } else if (start !== null) {
      close();
      item = start[1] ?? '';
    } else if (item !== undefined && trimmed !== '' && /^\s/.test(line)) {
      item += ` ${trimmed}`;
    } else {
      close();
    }
  }
  close();
  return rows;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The rows of docs/steps-status.yaml: each split part and each step, by its id. */
export function yamlRows(text: string): Set<string> {
  const doc: unknown = parse(text);
  const rows = new Set<string>();
  if (!isRecord(doc)) return rows;
  const { split, steps } = doc;
  if (isRecord(split)) {
    for (const [parent, parts] of Object.entries(split)) {
      if (!Array.isArray(parts)) continue;
      for (const part of parts as unknown[]) {
        if (isRecord(part) && typeof part['id'] === 'string')
          rows.add(`split ${parent} ${part['id']}`);
      }
    }
  }
  if (isRecord(steps)) for (const id of Object.keys(steps)) rows.add(`step ${id}`);
  return rows;
}

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** A row's anchor and the words after it: a table row's first two cells (the date and the step or id); a list item's
 * first word; a status entry, whole. */
function split(row: string): { anchor: string; rest: string[] } {
  if (row.startsWith('|')) {
    const cells = row.split('|');
    return { anchor: cells.slice(0, 3).join('|'), rest: words(cells.slice(3).join(' ')) };
  }
  if (row.startsWith('- ')) {
    const [first = '', ...rest] = words(row);
    return { anchor: first, rest };
  }
  return { anchor: row, rest: [] };
}

/** The anchor of a row (see `split`). */
const anchorOf = (row: string): string => split(row).anchor;

/**
 * True when `after` is `before` reworded, not another row: the same anchor, and at least 70 % of the words after it in
 * common (the Dice coefficient of the two word lists). An ADR or a draft migration renumbered, or a broken row
 * repaired, stays above it; another row of the same day and step stays far below (#247's lost rows: under 0.5).
 */
export function reworded(before: string, after: string): boolean {
  const a = split(before);
  const b = split(after);
  if (a.anchor !== b.anchor) return false;
  if (a.rest.length + b.rest.length === 0) return true;
  const counts = new Map<string, number>();
  for (const word of a.rest) counts.set(word, (counts.get(word) ?? 0) + 1);
  let common = 0;
  for (const word of b.rest) {
    const left = counts.get(word) ?? 0;
    if (left > 0) {
      common += 1;
      counts.set(word, left - 1);
    }
  }
  return (2 * common) / (a.rest.length + b.rest.length) >= 0.7;
}

const rowsOf = (path: string, text: string): Set<string> =>
  path.endsWith('.yaml') ? yamlRows(text) : markdownRows(text);

const git = (root: string, args: string[]): string =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

/** A log's text at the working tree; '' when it is not there. */
function diskText(root: string, path: string): string {
  const file = join(root, path);
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
}

const quote = (row: string): string => `"${row.length > 160 ? `${row.slice(0, 159)}…` : row}"`;
const short = (sha: string): string => sha.slice(0, 12);

/**
 * The rows of the shared logs that `head` (or the working tree, when `head` is omitted) drops against the merge base
 * with `base`, and that a merge commit between them drops from one of its parents.
 */
export function checkSharedLogs(root: string, base: string, head?: string): Result {
  const tip = head ?? 'HEAD';
  try {
    git(root, ['rev-parse', '--verify', '--end-of-options', `${base}^{commit}`]);
  } catch {
    throw new Error(
      `shared-logs: cannot read the base ${base} (fetch the base branch: git fetch origin main)`,
    );
  }
  let mergeBase: string;
  try {
    mergeBase = git(root, ['merge-base', '--end-of-options', base, tip]).trim();
  } catch {
    throw new Error(
      `shared-logs: ${base} and ${tip} share no merge base (fetch more history: git fetch --unshallow)`,
    );
  }
  const violations: string[] = [];
  // The logs' blob ids at a commit (one git call per commit), and the rows of each blob, read once: a branch's merges
  // share most of their blobs.
  const trees = new Map<string, Map<string, string>>();
  const blobs = new Map<string, Set<string> | Error>();
  const blobsAt = (revision: string): Map<string, string> => {
    let tree = trees.get(revision);
    if (tree === undefined) {
      tree = new Map();
      const listing = git(root, [
        'ls-tree',
        '-z',
        '--end-of-options',
        revision,
        '--',
        ...SHARED_LOGS,
      ]);
      for (const entry of listing.split('\0').filter((item) => item !== '')) {
        const [meta = '', path = ''] = entry.split('\t');
        tree.set(path, meta.split(' ')[2] ?? '');
      }
      trees.set(revision, tree);
    }
    return tree;
  };
  const parsed = (key: string, path: string, read: () => string): Set<string> | Error => {
    let found = blobs.get(key);
    if (found === undefined) {
      try {
        found = rowsOf(path, read());
      } catch (error) {
        found = error as Error;
      }
      blobs.set(key, found);
    }
    return found;
  };
  // Rows read at one place. A log that does not parse is a violation of its own at the merge base or the head (named
  // once); on a commit between them (`quiet`), it is skipped: a broken work-in-progress commit is no lost row.
  const rows = (
    path: string,
    revision: string | undefined,
    where: string,
    quiet = false,
  ): Set<string> | undefined => {
    let found: Set<string> | Error;
    if (revision === undefined) {
      found = parsed(`disk:${path}`, path, () => diskText(root, path));
    } else {
      const blob = blobsAt(revision).get(path);
      found =
        blob === undefined
          ? new Set()
          : parsed(`${blob}:${path}`, path, () => git(root, ['cat-file', 'blob', blob]));
    }
    if (found instanceof Error) {
      const line = `${path}: cannot read its rows at ${where}: ${found.message.split('\n')[0] ?? ''}`;
      if (!quiet && !violations.includes(line)) violations.push(line);
      return undefined;
    }
    return found;
  };
  // A row is lost when `after` holds neither it nor a reworded form of it, and neither does the head (`kept`). The
  // reworded forms are looked for among the rows of the same anchor only, so a large deletion stays quick.
  const anchors = new WeakMap<Set<string>, Map<string, string[]>>();
  const byAnchor = (set: Set<string>): Map<string, string[]> => {
    let map = anchors.get(set);
    if (map === undefined) {
      map = new Map();
      for (const row of set) {
        const key = anchorOf(row);
        map.set(key, [...(map.get(key) ?? []), row]);
      }
      anchors.set(set, map);
    }
    return map;
  };
  const holds = (set: Set<string> | undefined, row: string): boolean =>
    set !== undefined &&
    (set.has(row) ||
      (byAnchor(set).get(anchorOf(row)) ?? []).some((other) => reworded(row, other)));
  const lost = (before: Set<string>, after: Set<string>, kept?: Set<string>): string[] =>
    [...before].filter((row) => !holds(after, row) && !holds(kept, row));

  // 1. The head keeps every row of the merge base.
  const final = new Map<string, Set<string> | undefined>();
  for (const path of SHARED_LOGS) {
    const before = rows(path, mergeBase, `the merge base ${short(mergeBase)}`);
    const after = rows(path, head, 'the head');
    final.set(path, after);
    if (before === undefined || after === undefined) continue;
    for (const row of lost(before, after)) {
      violations.push(
        `${path}: drops a row the base holds (merge base ${short(mergeBase)}): ${quote(row)}`,
      );
    }
  }

  // 2. Each merge between the base and the head keeps every row of both its parents, or a reworded form of it, unless
  // the head holds it again (a row lost and later put back is no loss). A merge may keep main's landed wording of a row
  // that the branch holds in an older form (a stacked branch).
  const merges = git(root, [
    'rev-list',
    '--merges',
    '--reverse',
    '--end-of-options',
    tip,
    `^${base}`,
  ])
    .split('\n')
    .filter((line) => line !== '');
  for (const merge of merges) {
    const parents = git(root, ['rev-list', '--parents', '-n', '1', '--end-of-options', merge])
      .trim()
      .split(' ')
      .slice(1);
    for (const path of SHARED_LOGS) {
      const after = rows(path, merge, short(merge), true);
      if (after === undefined) continue;
      for (const parent of parents) {
        const before = rows(path, parent, short(parent), true);
        if (before === undefined) continue;
        for (const row of lost(before, after, final.get(path))) {
          violations.push(
            `${path}: the merge ${short(merge)} drops a row of its parent ${short(parent)}: ${quote(row)}`,
          );
        }
      }
    }
  }

  return { base: mergeBase, merges: merges.length, violations };
}

export function report(result: Result): string {
  if (result.violations.length === 0) {
    return `shared-logs: ok, no row of decisions-log, AI-USAGE, CHANGELOG or steps-status dropped since ${short(result.base)} (${String(result.merges)} merges checked)`;
  }
  return [
    'shared-logs: refused. The shared logs only grow (CLAUDE.md, the shared files; #247, #258). Put each row back',
    'word for word; in a merge, keep the rows of both sides, then reword a row of your own in a later commit;',
    'an older row is never rewritten (add a dated correction row below it):',
    ...result.violations.map((line) => `  - ${line}`),
  ].join('\n');
}
