// Note files instead of hand-edited shared logs (CLAUDE.md, Checks and paperwork; the student, Wed 16 Dec 2026). Every
// pull request wrote its rows into CHANGELOG.md, docs/AI-USAGE.md, docs/decisions-log.md and docs/steps-status.yaml,
// so parallel pull requests conflicted there and a merge queue would eject them. Now a pull request writes its own
// docs/notes/<name>.md (the towncrier and changesets pattern; the format is in docs/notes/README.md), and:
//   - `pnpm docs:fold` (a small fold pull request, now and then) appends the landed notes' rows to the logs, in landing
//     order, applies their status fragments, formats the logs and deletes the notes;
//   - docs:check (`checkNotes`) refuses a note that does not parse or does not fit its log, two notes that disagree on
//     a status, a landed note edited, and any log row or status written by hand: against the merge base, a log may
//     only gain the rows of the notes the head deleted (a fold), or reword a row it held (as shared-logs.ts allows);
//   - `pnpm docs:adopt <name>` turns a branch's hand-written rows (against its merge base) into a note.
// Rows that existed are never rewritten: a fold only appends, and shared-logs.ts still refuses a dropped row.
// Usage: node tools/docs/notes.ts --adopt <name>   (docs:check and `docs:gen --fold` call the rest)
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { isScalar, parse, parseDocument, stringify } from 'yaml';
import { reworded } from './shared-logs.ts';

export const NOTES_DIR = 'docs/notes';
const DECISIONS = 'docs/decisions-log.md';
const USAGE = 'docs/AI-USAGE.md';
const CHANGES = 'CHANGELOG.md';
const STATUS = 'docs/steps-status.yaml';
/** The Markdown logs a note appends to, in the order their findings are listed. */
export const LOGS = [DECISIONS, USAGE, CHANGES];
const LOG_NAMES = ['CHANGELOG', 'AI-USAGE', 'decisions-log', 'steps-status'];
const KINDS = ['Added', 'Changed', 'Deprecated', 'Removed', 'Fixed', 'Security'];
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const FIELDS = ['status', 'pr', 'notes'];

type Kind = 'table' | 'item';
interface Target {
  log: string;
  sub: string | null;
  path: string;
  h2: string | null;
  h3: string | null;
  kind: Kind;
}
/** Where each note section goes: its log, the section of the log, and the kind of row. */
const TARGETS: Target[] = [
  { log: 'decisions-log', sub: null, path: DECISIONS, h2: null, h3: null, kind: 'table' },
  {
    log: 'decisions-log',
    sub: 'Answer-triggered steps',
    path: DECISIONS,
    h2: 'Answer-triggered steps',
    h3: null,
    kind: 'item',
  },
  { log: 'AI-USAGE', sub: null, path: USAGE, h2: 'Sessions', h3: null, kind: 'table' },
  ...KINDS.map((kind): Target => ({
    log: 'CHANGELOG',
    sub: kind,
    path: CHANGES,
    h2: '[Unreleased]',
    h3: kind,
    kind: 'item',
  })),
];

export interface Entry {
  path: string;
  h2: string | null;
  h3: string | null;
  kind: Kind;
  /** The row's lines as written (a list item with its wrapped lines). */
  raw: string[];
  /** The row as shared-logs.ts compares it: cells without padding, a list item on one line. */
  key: string;
}
export interface StatusFragment {
  steps?: Record<string, Record<string, unknown>>;
  split?: Record<string, { id: string; title: string }[]>;
}
export interface Note {
  name: string;
  entries: Entry[];
  status?: StatusFragment;
}

interface Block {
  kind: Kind | 'text' | 'heading' | 'fence';
  h2: string | null;
  h3: string | null;
  raw: string[];
  start: number;
  end: number;
  key: string;
  /** A heading's level; 0 for any other block. */
  level: number;
  header?: boolean;
}

const HEADING = /^(#{1,6})\s+(.*?)\s*$/;
const ITEM = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/;
/** A table's delimiter row, with or without its outer pipes. */
const isSeparator = (trimmed: string): boolean =>
  /^[\s|:-]+$/.test(trimmed) && trimmed.includes('-') && trimmed.includes('|');
/** A table row as shared-logs.ts compares it: its cells without padding, between single pipes. */
const tableKey = (trimmed: string): string =>
  `|${squeeze(trimmed.replace(/^\|/, '').replace(/\|$/, '')).replace(/\s*\|\s*/g, '|')}|`;
const squeeze = (text: string): string => text.replace(/\s+/g, ' ').trim();
const cellsOf = (key: string): number => key.split('|').length - 2;
const quote = (row: string): string => `"${row.length > 160 ? `${row.slice(0, 159)}…` : row}"`;
const where = (name: string): string => `${NOTES_DIR}/${name}.md`;

/** The blocks of a Markdown text, each with the level-2 and level-3 headings above it; rows as markdownRows reads them. */
function blocks(text: string): Block[] {
  const out: Block[] = [];
  let h2: string | null = null;
  let h3: string | null = null;
  let item: Block | undefined;
  let fence: Block | undefined;
  // GitHub renders every line after a table row as a row of that table until a blank line or another block starts,
  // with or without pipes; so does this, so that no row hides as text.
  let inTable = false;
  const push = (block: Omit<Block, 'h2' | 'h3' | 'level'>, level = 0): Block => {
    const full = { ...block, level, h2, h3 };
    out.push(full);
    return full;
  };
  text.split(/\r?\n/).forEach((line, index) => {
    const trimmed = line.trim();
    if (fence !== undefined) {
      fence.end = index;
      if (trimmed.startsWith('```')) fence = undefined;
      else fence.raw.push(line);
      return;
    }
    const heading = HEADING.exec(line);
    const start = ITEM.exec(line);
    if (item !== undefined && trimmed !== '' && heading === null && start === null) {
      if (/^\s/.test(line) && !trimmed.startsWith('|')) {
        item.raw.push(line);
        item.end = index;
        item.key = `${item.key} ${squeeze(trimmed)}`;
        return;
      }
    }
    item = undefined;
    const wasTable = inTable;
    inTable = false;
    const breaksTable = heading !== null || start !== null || /^(?:```|~~~|>|<)/.test(trimmed);
    if (trimmed !== '' && isSeparator(trimmed)) {
      const last = out.at(-1);
      if (last?.kind === 'text' && last.end === index - 1 && last.key.includes('|')) {
        last.kind = 'table';
        last.key = tableKey(last.key);
      }
      if (last?.kind === 'table') last.header = true;
      inTable = true;
    } else if (trimmed.startsWith('|') || (wasTable && trimmed !== '' && !breaksTable)) {
      push({ kind: 'table', raw: [line], start: index, end: index, key: tableKey(trimmed) });
      inTable = true;
    } else if (trimmed.startsWith('```')) {
      fence = push({ kind: 'fence', raw: [], start: index, end: index, key: trimmed.slice(3) });
    } else if (heading !== null) {
      const [, hashes = '', title = ''] = heading;
      const level = hashes.length;
      if (level <= 2) h3 = null;
      if (level === 1) h2 = null;
      push({ kind: 'heading', raw: [line], start: index, end: index, key: title }, level);
      if (level === 2) h2 = title;
      if (level === 3) h3 = title;
    } else if (start !== null) {
      item = push({
        kind: 'item',
        raw: [line],
        start: index,
        end: index,
        key: `- ${squeeze(start[1] ?? '')}`,
      });
    } else if (trimmed !== '') {
      push({ kind: 'text', raw: [line], start: index, end: index, key: trimmed });
    }
  });
  return out;
}

const isRows = (block: Block): boolean => block.kind === 'table' || block.kind === 'item';
const rowKeys = (text: string): string[] =>
  blocks(text)
    .filter(isRows)
    .map((b) => b.key);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The status fragment of a note, or the reasons it is refused. */
function readFragment(text: string, at: string): { status?: StatusFragment; errors: string[] } {
  let doc: unknown;
  try {
    doc = parse(text);
  } catch (error) {
    return { errors: [`${at}: steps-status: ${(error as Error).message.split('\n')[0] ?? ''}`] };
  }
  const errors: string[] = [];
  if (!isRecord(doc)) return { errors: [`${at}: steps-status: the fragment is a mapping`] };
  const { steps, split } = doc;
  if (steps !== undefined && !isRecord(steps))
    errors.push(`${at}: steps-status: steps is a mapping of step ids`);
  for (const [id, fields] of Object.entries(isRecord(steps) ? steps : {})) {
    if (!isRecord(fields)) {
      errors.push(`${at}: steps-status: ${id} is a mapping of ${FIELDS.join(', ')}`);
      continue;
    }
    for (const field of Object.keys(fields))
      if (!FIELDS.includes(field))
        errors.push(
          `${at}: steps-status: ${id} has an unknown field "${field}" (${FIELDS.join(', ')})`,
        );
  }
  if (split !== undefined && !isRecord(split))
    errors.push(`${at}: steps-status: split is a mapping of step ids`);
  for (const [parent, parts] of Object.entries(isRecord(split) ? split : {})) {
    const good =
      Array.isArray(parts) &&
      parts.every(
        (part: unknown) =>
          isRecord(part) &&
          Object.keys(part).sort().join() === 'id,title' &&
          typeof part['id'] === 'string' &&
          typeof part['title'] === 'string',
      );
    if (!good) errors.push(`${at}: steps-status: split ${parent} is a list of { id, title }`);
  }
  for (const key of Object.keys(doc))
    if (key !== 'steps' && key !== 'split')
      errors.push(`${at}: steps-status: only steps and split go in the fragment, not "${key}"`);
  return errors.length > 0 ? { errors } : { status: doc, errors };
}

/** A note file's rows for each log and its status fragment, or the reasons it is refused. */
export function parseNote(name: string, text: string): { note: Note; errors: string[] } {
  const at = where(name);
  const errors: string[] = [];
  const entries: Entry[] = [];
  let status: StatusFragment | undefined;
  let fragments = 0;
  for (const block of blocks(text)) {
    const line = `${at}: line ${String(block.start + 1)}`;
    if (block.kind === 'heading') {
      if (block.level === 2 && !LOG_NAMES.includes(block.key)) {
        errors.push(`${line}: "${block.key}" is not a log (${LOG_NAMES.join(', ')})`);
      } else if (block.level === 3 && block.h2 === 'CHANGELOG' && !KINDS.includes(block.key)) {
        errors.push(`${line}: "${block.key}" is not a kind of change (${KINDS.join(', ')})`);
      } else if (block.level === 3 && block.h2 !== null && block.h2 !== 'CHANGELOG') {
        const subs = TARGETS.filter((t) => t.log === block.h2 && t.sub !== null).map((t) => t.sub);
        if (!subs.includes(block.key))
          errors.push(
            `${line}: "${block.key}" is not a part of ${block.h2} (${subs.join(', ') || 'none'})`,
          );
      } else if (block.level > 3 && block.h2 !== null) {
        errors.push(`${line}: no heading below level 3 in a note`);
      }
      continue;
    }
    // A title and a description may come before the first log; a section that was refused above is skipped.
    if (block.h2 === null || !LOG_NAMES.includes(block.h2)) continue;
    if (block.h2 === 'steps-status') {
      if (block.kind !== 'fence') {
        errors.push(`${line}: only a yaml fragment goes under steps-status`);
      } else if (++fragments > 1) {
        errors.push(`${line}: one yaml fragment per note`);
      } else {
        const read = readFragment(block.raw.join('\n'), at);
        errors.push(...read.errors);
        status = read.status;
      }
      continue;
    }
    if (block.kind === 'text' || block.kind === 'fence') {
      errors.push(`${line}: only rows go under a log (a table row or a list item)`);
      continue;
    }
    const target = TARGETS.find((t) => t.log === block.h2 && t.sub === block.h3);
    if (target === undefined) {
      if (block.h2 === 'CHANGELOG' && block.h3 === null)
        errors.push(`${line}: a CHANGELOG line goes under its kind of change (### Added, …)`);
      continue;
    }
    if (target.kind !== block.kind) {
      const what = (kind: Kind): string => (kind === 'table' ? 'table rows' : 'list items');
      errors.push(`${line}: ${block.h2} takes ${what(target.kind)} here, not ${what(block.kind)}`);
      continue;
    }
    if (block.header === true) continue;
    entries.push({
      path: target.path,
      h2: target.h2,
      h3: target.h3,
      kind: target.kind,
      raw: block.raw,
      key: block.key,
    });
  }
  if (entries.length === 0 && status === undefined && errors.length === 0)
    errors.push(`${at}: holds no row and no status change`);
  return { note: { name, entries, ...(status === undefined ? {} : { status }) }, errors };
}

/** `text` (a Markdown log at `path`) with the notes' rows for it appended, each after the last row of its place. */
export function foldLog(path: string, text: string, notes: Note[]): string {
  const lines = text.split('\n');
  for (const note of notes) {
    for (const entry of note.entries.filter((e) => e.path === path)) {
      const parsed = blocks(lines.join('\n'));
      const place = parsed.filter(
        (b) => b.kind === entry.kind && b.h2 === entry.h2 && b.h3 === entry.h3,
      );
      const last = place.at(-1);
      if (last === undefined) {
        const section = parsed.find(
          (b) => b.kind === 'heading' && b.level === 2 && b.key === entry.h2,
        );
        if (path !== CHANGES || section === undefined) {
          const what = entry.kind === 'table' ? 'table' : 'list';
          throw new Error(
            `${where(note.name)}: ${path} has no ${what} under "${entry.h2 ?? 'its title'}" to append to`,
          );
        }
        // A kind of change that [Unreleased] does not have yet starts at its end.
        const next = parsed.find(
          (b) => b.kind === 'heading' && b.level <= 2 && b.start > section.start,
        );
        let at = next?.start ?? lines.length;
        if (next === undefined && lines[at - 1] === '') at -= 1;
        const head = next === undefined ? [''] : [];
        const tail = next === undefined ? [] : [''];
        lines.splice(at, 0, ...head, `### ${entry.h3 ?? ''}`, '', ...entry.raw, ...tail);
        continue;
      }
      const header = place[0];
      if (entry.kind === 'table' && header !== undefined) {
        const want = cellsOf(header.key);
        const got = cellsOf(entry.key);
        if (want !== got)
          throw new Error(
            `${where(note.name)}: a row of ${path} has ${String(got)} cells, its table ${String(want)}`,
          );
      }
      lines.splice(last.end + 1, 0, ...entry.raw);
    }
  }
  return lines.join('\n');
}

/** docs/steps-status.yaml with the fragments applied: fields set, parts added; comments and other entries kept. */
export function applyStatus(text: string, fragments: (StatusFragment | undefined)[]): string {
  const doc = parseDocument(text);
  for (const fragment of fragments) {
    for (const [parent, parts] of Object.entries(fragment?.split ?? {})) {
      for (const part of parts) {
        if (doc.hasIn(['split', parent])) doc.addIn(['split', parent], doc.createNode(part));
        else doc.setIn(['split', parent], doc.createNode([part]));
      }
    }
    for (const [id, fields] of Object.entries(fragment?.steps ?? {})) {
      for (const [field, value] of Object.entries(fields)) {
        const node = doc.getIn(['steps', id, field], true);
        if (isScalar(node)) node.value = value;
        else doc.setIn(['steps', id, field], value);
      }
    }
  }
  return doc.toString({ lineWidth: 0 });
}

/** Two notes that set one field of a step to different values, or a part named twice. */
function conflicts(notes: Note[], statusText: string): string[] {
  const found: string[] = [];
  const fields = new Map<string, { value: unknown; by: string }>();
  const parts = new Map<string, string>();
  let doc: unknown;
  try {
    doc = parse(statusText);
  } catch {
    doc = undefined;
  }
  const split = isRecord(doc) && isRecord(doc['split']) ? doc['split'] : {};
  for (const list of Object.values(split))
    for (const part of Array.isArray(list) ? (list as unknown[]) : [])
      if (isRecord(part) && typeof part['id'] === 'string') parts.set(part['id'], STATUS);
  for (const note of notes) {
    const by = where(note.name);
    for (const [id, set] of Object.entries(note.status?.steps ?? {})) {
      for (const [field, value] of Object.entries(set)) {
        const before = fields.get(`${id} ${field}`);
        if (before === undefined) fields.set(`${id} ${field}`, { value, by });
        else if (!isDeepStrictEqual(before.value, value))
          found.push(
            `${by}: steps-status: ${id} ${field} ${JSON.stringify(value)}, but ${before.by} says ${JSON.stringify(before.value)}`,
          );
      }
    }
    for (const list of Object.values(note.status?.split ?? {})) {
      for (const part of list) {
        const before = parts.get(part.id);
        if (before === undefined) parts.set(part.id, by);
        else found.push(`${by}: steps-status: the part ${part.id} is already a part (${before})`);
      }
    }
  }
  return found;
}

type Git = (args: string[]) => string;
const gitIn =
  (root: string, env: NodeJS.ProcessEnv): Git =>
  (args) =>
    execFileSync('git', args, {
      cwd: root,
      env,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

interface NoteFiles {
  texts: Map<string, string>;
  problems: string[];
}
const notAllowed = (file: string): string =>
  `${NOTES_DIR}/${file}: only note files go under ${NOTES_DIR}/`;
const badName = (file: string): string =>
  `${NOTES_DIR}/${file}: a note is named in kebab-case: ${NOTES_DIR}/<name>.md`;
/** Names are unique in a folder, so two are never equal. */
const byName = (a: string, b: string): number => (a < b ? -1 : 1);

/** The note files of the working tree, by name, and anything else under docs/notes. */
function workingNotes(root: string): NoteFiles {
  const files: NoteFiles = { texts: new Map(), problems: [] };
  const dir = join(root, NOTES_DIR);
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    byName(a.name, b.name),
  )) {
    if (!entry.isFile()) files.problems.push(notAllowed(entry.name));
    else if (entry.name === 'README.md') continue;
    else if (!NAME.test(entry.name)) files.problems.push(badName(entry.name));
    else files.texts.set(entry.name.slice(0, -3), readFileSync(join(dir, entry.name), 'utf8'));
  }
  return files;
}

/** The note files of a commit, as workingNotes reads the working tree. */
function revisionNotes(git: Git, revision: string): NoteFiles {
  const files: NoteFiles = { texts: new Map(), problems: [] };
  const listing = git(['ls-tree', '-z', '--end-of-options', revision, '--', `${NOTES_DIR}/`]);
  const entries = listing
    .split('\0')
    .filter((item) => item !== '')
    .map((item) => {
      const [meta = '', path = ''] = item.split('\t');
      const [mode = '', , blob = ''] = meta.split(' ');
      return { mode, blob, file: path.slice(NOTES_DIR.length + 1) };
    })
    .sort((a, b) => byName(a.file, b.file));
  for (const { mode, blob, file } of entries) {
    if (mode !== '100644' && mode !== '100755') files.problems.push(notAllowed(file));
    else if (file === 'README.md') continue;
    else if (!NAME.test(file)) files.problems.push(badName(file));
    else files.texts.set(file.slice(0, -3), git(['cat-file', 'blob', blob]));
  }
  return files;
}

const diskText = (root: string, path: string): string =>
  existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : '';
const commitText = (git: Git, revision: string, path: string): string => {
  try {
    return git(['cat-file', 'blob', `${revision}:${path}`]);
  } catch {
    return '';
  }
};

function mergeBaseOf(git: Git, base: string, tip: string): string {
  try {
    git(['rev-parse', '--verify', '--end-of-options', `${base}^{commit}`]);
  } catch {
    throw new Error(
      `notes: cannot read the base ${base} (fetch the base branch: git fetch origin main)`,
    );
  }
  try {
    return git(['merge-base', '--end-of-options', base, tip]).trim();
  } catch {
    throw new Error(
      `notes: ${base} and ${tip} share no merge base (fetch more history: git fetch --unshallow)`,
    );
  }
}

/** The rows of `head` that `expected` lacks (written by hand), and the folded notes' rows that `head` lacks. */
function handEdits(
  path: string,
  baseKeys: string[],
  expected: string[],
  head: string[],
  owners: Map<string, string>,
  notes: Map<string, number>,
): string[] {
  const left = new Map<string, number>();
  for (const key of expected) left.set(key, (left.get(key) ?? 0) + 1);
  const extra: string[] = [];
  for (const key of head) {
    const count = left.get(key) ?? 0;
    if (count > 0) left.set(key, count - 1);
    else extra.push(key);
  }
  const missing = [...left].flatMap(([key, count]) => Array<string>(count).fill(key));
  const base = new Set(baseKeys);
  const found: string[] = [];
  for (const key of extra) {
    // A row the base holds may be reworded in place (a renumbered ADR), as shared-logs.ts allows; a note's row may not.
    const index = missing.findIndex((old) => base.has(old) && reworded(old, key));
    if (index >= 0) missing.splice(index, 1);
    else
      found.push(
        `${path}: a row written by hand (write it in a note under ${NOTES_DIR}/): ${quote(key)}`,
      );
  }
  // A folded note's row is owed in full, even when the base held the same row (a dropped base row is shared-logs.ts's).
  const owed = new Map<string, number>();
  for (const key of missing) owed.set(key, (owed.get(key) ?? 0) + 1);
  for (const [key, count] of owed)
    for (let lost = Math.min(count, notes.get(key) ?? 0); lost > 0; lost -= 1)
      found.push(
        `${path}: loses a row of the folded note ${owners.get(key) ?? '?'}: ${quote(key)}`,
      );
  return found;
}

/**
 * The findings of the notes rule for `head` (the working tree when omitted) against its merge base with `base`.
 * A dropped row of a log the base holds is shared-logs.ts's finding, not repeated here.
 */
export function checkNotes(
  root: string,
  base: string,
  head?: string,
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const git = gitIn(root, env);
  const mergeBase = mergeBaseOf(git, base, head ?? 'HEAD');
  const headText = (path: string): string =>
    head === undefined ? diskText(root, path) : commitText(git, head, path);
  const found: string[] = [];

  const now = head === undefined ? workingNotes(root) : revisionNotes(git, head);
  found.push(...now.problems);
  const notes: Note[] = [];
  for (const [name, text] of now.texts) {
    const { note, errors } = parseNote(name, text);
    found.push(...errors);
    if (errors.length === 0) notes.push(note);
  }
  found.push(...conflicts(notes, headText(STATUS)));
  for (const note of notes) {
    for (const path of LOGS) {
      try {
        foldLog(path, headText(path), [note]);
      } catch (error) {
        found.push((error as Error).message);
      }
    }
  }

  // A note that landed is kept as it is, or folded: deleted, with its rows in the logs.
  const folded: Note[] = [];
  for (const [name, text] of revisionNotes(git, mergeBase).texts) {
    const kept = now.texts.get(name);
    if (kept === undefined) {
      const { note, errors } = parseNote(name, text);
      found.push(...errors.map((error) => `${error} (at the merge base)`));
      if (errors.length === 0) folded.push(note);
    } else if (kept !== text) {
      found.push(
        `${where(name)}: a landed note is never edited (write a new note); only \`pnpm docs:fold\` deletes it`,
      );
    }
  }
  const owners = new Map<string, string>();
  for (const note of folded)
    for (const entry of note.entries) owners.set(entry.key, where(note.name));
  const fences = (text: string): number => blocks(text).filter((b) => b.kind === 'fence').length;
  for (const path of LOGS) {
    const before = commitText(git, mergeBase, path);
    let expected: string;
    try {
      expected = foldLog(path, before, folded);
    } catch (error) {
      found.push((error as Error).message);
      continue;
    }
    const after = headText(path);
    if (fences(after) > fences(expected))
      found.push(
        `${path}: a code block written by hand (the logs hold rows; write them in a note under ${NOTES_DIR}/)`,
      );
    const counts = new Map<string, number>();
    for (const note of folded)
      for (const entry of note.entries.filter((e) => e.path === path))
        counts.set(entry.key, (counts.get(entry.key) ?? 0) + 1);
    found.push(
      ...handEdits(path, rowKeys(before), rowKeys(expected), rowKeys(after), owners, counts),
    );
  }
  try {
    const want: unknown = parse(
      applyStatus(
        commitText(git, mergeBase, STATUS),
        folded.map((note) => note.status),
      ),
    );
    if (!isDeepStrictEqual(want, parse(headText(STATUS))))
      found.push(
        `${STATUS}: changed by hand (put the change in the steps-status fragment of a note); only \`pnpm docs:fold\` writes it`,
      );
  } catch (error) {
    found.push(`${STATUS}: cannot read it: ${(error as Error).message.split('\n')[0] ?? ''}`);
  }
  return found;
}

/** The note names in landing order (the commit that added each, oldest first), then the others by name. */
export function noteOrder(
  root: string,
  names: string[],
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  let landed: string[];
  try {
    landed = gitIn(
      root,
      env,
    )([
      'log',
      '--reverse',
      '--diff-filter=A',
      '--format=',
      '--name-only',
      'HEAD',
      '--',
      `${NOTES_DIR}/`,
    ])
      .split('\n')
      .filter((line) => line.startsWith(`${NOTES_DIR}/`) && line.endsWith('.md'))
      .map((line) => line.slice(NOTES_DIR.length + 1, -3));
  } catch {
    landed = [];
  }
  const wanted = new Set(names);
  const order: string[] = [];
  for (const name of [...landed, ...[...names].sort(byName)])
    if (wanted.has(name) && !order.includes(name)) order.push(name);
  return order;
}

/** The notes of the working tree that parse, by name. */
export function readNotes(root: string): Note[] {
  return [...workingNotes(root).texts]
    .map(([name, text]) => parseNote(name, text))
    .filter((read) => read.errors.length === 0)
    .map((read) => read.note);
}

/** docs/steps-status.yaml as it reads with the open notes applied: the step ids and statuses the checks know. */
export function statusWithNotes(root: string): Record<string, unknown> & {
  split?: Record<string, unknown>;
} {
  const text = applyStatus(
    diskText(root, STATUS),
    readNotes(root).map((note) => note.status),
  );
  const doc: unknown = parse(text);
  return isRecord(doc) ? doc : {};
}

async function formatted(root: string, path: string, text: string): Promise<string> {
  const prettier = await import('prettier');
  const file = join(root, path);
  const options = (await prettier.resolveConfig(file)) ?? {};
  return prettier.format(text, { ...options, filepath: file });
}

/**
 * `pnpm docs:fold`: every note's rows appended to the logs in landing order, the status fragments applied, the logs
 * formatted and the notes deleted. Everything is built before anything is written. Returns the paths written.
 */
export async function foldAll(
  root: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string[]> {
  const files = workingNotes(root);
  const errors = [...files.problems];
  const parsed = new Map<string, Note>();
  for (const [name, text] of files.texts) {
    const read = parseNote(name, text);
    errors.push(...read.errors);
    parsed.set(name, read.note);
  }
  errors.push(...conflicts([...parsed.values()], diskText(root, STATUS)));
  if (errors.length > 0) throw new Error(`docs:fold: refused:\n  - ${errors.join('\n  - ')}`);
  if (parsed.size === 0) return [];
  const notes = noteOrder(root, [...parsed.keys()], env).map((name) => parsed.get(name) as Note);
  const out = new Map<string, string>();
  for (const path of LOGS)
    out.set(path, await formatted(root, path, foldLog(path, diskText(root, path), notes)));
  out.set(
    STATUS,
    await formatted(
      root,
      STATUS,
      applyStatus(
        diskText(root, STATUS),
        notes.map((n) => n.status),
      ),
    ),
  );
  for (const [path, text] of out) writeFileSync(join(root, path), text);
  const deleted = notes.map((note) => where(note.name));
  for (const path of deleted) rmSync(join(root, path));
  return [...out.keys(), ...deleted];
}

/** The note section a hand-written log row belongs to, by the place it was written. */
const targetOfRow = (path: string, block: Block): Target | undefined =>
  TARGETS.find(
    (t) => t.path === path && t.kind === block.kind && t.h2 === block.h2 && t.h3 === block.h3,
  );

/**
 * `pnpm docs:adopt <name>`: the rows a branch wrote into the logs by hand (against its merge base with `base`) moved
 * into docs/notes/<name>.md, and its status changes into the note's fragment; the logs lose those rows, the status
 * file goes back to the merge base's. Nothing is written when a row cannot be placed.
 */
export async function adopt(
  root: string,
  base: string,
  name: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ path: string; rows: number; status: boolean }> {
  if (!NAME.test(`${name}.md`)) throw new Error(badName(`${name}.md`));
  const file = where(name);
  if (existsSync(join(root, file))) throw new Error(`${file} already exists`);
  const git = gitIn(root, env);
  const mergeBase = mergeBaseOf(git, base, 'HEAD');
  const sections = new Map<Target, { header: string; rows: string[] }>();
  const writes = new Map<string, string>();
  let rows = 0;
  for (const path of LOGS) {
    const left = new Map<string, number>();
    for (const key of rowKeys(commitText(git, mergeBase, path)))
      left.set(key, (left.get(key) ?? 0) + 1);
    const text = diskText(root, path);
    const all = blocks(text);
    const taken: Block[] = [];
    for (const block of all.filter(isRows)) {
      const count = left.get(block.key) ?? 0;
      if (count > 0) {
        left.set(block.key, count - 1);
        continue;
      }
      const target = targetOfRow(path, block);
      if (target === undefined)
        throw new Error(
          `${path}: cannot place the row ${quote(block.key)} in a note; move it by hand`,
        );
      const header = all.find((b) => isRows(b) && targetOfRow(path, b) === target);
      const section = sections.get(target) ?? { header: header?.raw[0] ?? '', rows: [] };
      section.rows.push(...block.raw);
      sections.set(target, section);
      taken.push(block);
      rows += 1;
    }
    if (taken.length > 0) {
      const lines = text.split('\n');
      for (const block of taken.reverse()) lines.splice(block.start, block.end - block.start + 1);
      writes.set(path, await formatted(root, path, lines.join('\n')));
    }
  }

  const before: unknown = parse(commitText(git, mergeBase, STATUS));
  const after: unknown = parse(diskText(root, STATUS));
  const fragment: Required<StatusFragment> = { steps: {}, split: {} };
  const record = (value: unknown, key: string): Record<string, unknown> =>
    isRecord(value) && isRecord(value[key]) ? value[key] : {};
  const [oldSteps, newSteps] = [record(before, 'steps'), record(after, 'steps')];
  for (const id of new Set([...Object.keys(oldSteps), ...Object.keys(newSteps)])) {
    const [was, now] = [record(oldSteps, id), record(newSteps, id)];
    for (const field of new Set([...Object.keys(was), ...Object.keys(now)])) {
      if (isDeepStrictEqual(was[field], now[field])) continue;
      if (!(field in now))
        throw new Error(
          `${STATUS}: ${id} lost its ${field}; a note cannot remove a field, so fix it by hand`,
        );
      fragment.steps[id] = { ...fragment.steps[id], [field]: now[field] };
    }
  }
  const [oldSplit, newSplit] = [record(before, 'split'), record(after, 'split')];
  const ids = (list: unknown): string[] =>
    (Array.isArray(list) ? (list as unknown[]) : []).map((p) =>
      isRecord(p) ? String(p['id']) : '',
    );
  for (const parent of new Set([...Object.keys(oldSplit), ...Object.keys(newSplit)])) {
    const was = ids(oldSplit[parent]);
    if (was.some((id) => !ids(newSplit[parent]).includes(id)))
      throw new Error(
        `${STATUS}: split ${parent} lost a part; a note cannot remove one, so fix it by hand`,
      );
    for (const part of (newSplit[parent] as { id: string; title: string }[] | undefined) ?? [])
      if (!was.includes(part.id))
        fragment.split[parent] = [
          ...(fragment.split[parent] ?? []),
          { id: part.id, title: part.title },
        ];
  }
  const status: StatusFragment = {
    ...(Object.keys(fragment.steps).length > 0 ? { steps: fragment.steps } : {}),
    ...(Object.keys(fragment.split).length > 0 ? { split: fragment.split } : {}),
  };
  const hasStatus = Object.keys(status).length > 0;
  if (rows === 0 && !hasStatus)
    throw new Error(
      'docs:adopt: nothing to adopt: the logs hold no row and no status the merge base lacks',
    );
  if (hasStatus) writes.set(STATUS, commitText(git, mergeBase, STATUS));

  const text: string[] = [`# ${name}`, '', 'Moved from the logs by `pnpm docs:adopt`.', ''];
  for (const log of LOG_NAMES.filter((l) => l !== 'steps-status').sort(
    (a, b) => TARGETS.findIndex((t) => t.log === a) - TARGETS.findIndex((t) => t.log === b),
  )) {
    const own = TARGETS.filter((t) => t.log === log && sections.has(t));
    if (own.length === 0) continue;
    text.push(`## ${log}`, '');
    for (const target of own) {
      const section = sections.get(target) as { header: string; rows: string[] };
      if (target.sub !== null) text.push(`### ${target.sub}`, '');
      if (target.kind === 'table') {
        const cells = cellsOf(squeeze(section.header).replace(/\s*\|\s*/g, '|'));
        text.push(section.header, `|${' --- |'.repeat(cells)}`);
      }
      text.push(...section.rows, '');
    }
  }
  if (hasStatus)
    text.push('## steps-status', '', '```yaml', stringify(status).trimEnd(), '```', '');
  writes.set(file, await formatted(root, file, text.join('\n')));
  for (const [path, body] of writes) writeFileSync(join(root, path), body);
  return { path: file, rows, status: hasStatus };
}

/* v8 ignore start -- @preserve */
if (import.meta.main) {
  const [flag, name] = process.argv.slice(2);
  if (flag !== '--adopt' || name === undefined) {
    console.error('usage: node tools/docs/notes.ts --adopt <name>');
    process.exit(2);
  }
  const { repoRoot } = await import('../checks/lib/repo.ts');
  const { DEFAULT_BASE } = await import('../checks/migrations-immutable.ts');
  try {
    const result = await adopt(repoRoot, DEFAULT_BASE, name);
    console.log(
      `docs:adopt: wrote ${result.path} (${String(result.rows)} rows${result.status ? ', a status change' : ''}); the logs lost those rows`,
    );
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}
/* v8 ignore stop -- @preserve */
