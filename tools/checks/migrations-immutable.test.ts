// A merged migration file never changes (design 02 §13.1 rule 2; 09 §6.2; the audit of Mon 23 Nov 2026, M8).
// Every case runs the check on a real temporary repository: a `main` with the merged migrations, then a branch.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkMigrations, DEFAULT_BASE, report } from './migrations-immutable.ts';

const FIRST = 'supabase/migrations/20261018013000_b03a_baseline.sql';
const SECOND = 'supabase/migrations/20261112090000_b09_identity_roles_hooks.sql';
const NEW = 'supabase/migrations/20261201090000_b14_new_table.sql';

// Each case starts 10 to 20 git processes. Alone a case takes 0.4 to 1.2 s on the Windows PC; with the 55 files of
// `pnpm test` running together, the file took 41 s for 18 cases and one case passed Vitest's 5 s default.
const GIT_CASE_MS = 30_000;

let root = '';
let env: NodeJS.ProcessEnv = {};
/** Every temporary directory a case made, removed after it. */
let dirs: string[] = [];
const isGitVariable = (name: string): boolean => /^GIT_/i.test(name);
/** This process's own GIT_* variables (a hook exports GIT_DIR and the like), put back after each case. */
const saved = Object.fromEntries(
  Object.keys(process.env)
    .filter(isGitVariable)
    .map((name) => [name, process.env[name]]),
);

/** git in the temporary repository, isolated from this PC's global and system configuration (hooks, signing). */
const git = (...args: string[]): string =>
  execFileSync('git', args, { cwd: root, env, encoding: 'utf8' }).trim();

function write(path: string, text: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

function commit(message: string): string {
  git('add', '--all');
  git('commit', '--quiet', '--allow-empty', '-m', message);
  return git('rev-parse', 'HEAD');
}

/** `main` with two merged migrations and a README in the folder, then the branch `step` cut from it. */
function mergedMain(): string {
  write(FIRST, 'create schema if not exists private;\n');
  write(SECOND, 'create table private.identity_links (id uuid primary key);\n');
  write('supabase/migrations/README.md', '# Migrations\n');
  const base = commit('feat(db): the merged migrations');
  git('checkout', '--quiet', '-b', 'step');
  return base;
}

/** A new empty repository in a new temporary directory; `root` and `env` point at it. */
function openRepo(): void {
  const dir = mkdtempSync(join(tmpdir(), 'cousj-migrations-'));
  dirs.push(dir);
  const empty = join(dir, '.gitconfig-empty');
  writeFileSync(empty, '');
  // No GIT_* variable of this process reaches git, here or in the check: GIT_DIR, GIT_INDEX_FILE and the like
  // (which a hook exports) would point every command at another repository.
  for (const name of Object.keys(process.env).filter(isGitVariable)) {
    Reflect.deleteProperty(process.env, name);
  }
  env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: empty,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Maya Test',
    GIT_AUTHOR_EMAIL: 'maya@example.test',
    GIT_COMMITTER_NAME: 'Maya Test',
    GIT_COMMITTER_EMAIL: 'maya@example.test',
  };
  root = join(dir, 'repo');
  mkdirSync(root);
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'core.autocrlf', 'false');
  // The check runs git itself, with the process's environment: give it the same isolated configuration.
  Object.assign(process.env, {
    GIT_CONFIG_GLOBAL: empty,
    GIT_CONFIG_NOSYSTEM: '1',
  });
}

beforeEach(() => {
  dirs = [];
  openRepo();
});

afterEach(() => {
  for (const name of Object.keys(process.env).filter(isGitVariable)) {
    Reflect.deleteProperty(process.env, name);
  }
  Object.assign(process.env, saved);
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe(
  'checkMigrations: a merged migration never changes (02 §13.1 rule 2)',
  { timeout: GIT_CASE_MS },
  () => {
    it('accepts a new migration added on the branch', () => {
      const base = mergedMain();
      write(NEW, 'create table public.x (id uuid primary key);\n');
      commit('feat(db): a new migration');
      const result = checkMigrations(root, base, 'HEAD');
      expect(result.violations).toEqual([]);
      expect(result.merged).toBe(2);
      expect(result.mergeBase).toBe(base);
    });

    it('refuses a change to the content of a merged migration', () => {
      const base = mergedMain();
      write(FIRST, 'create schema if not exists private;\ncreate schema svc;\n');
      commit('fix(db): edit the baseline');
      expect(checkMigrations(root, base, 'HEAD').violations).toEqual([`${FIRST}: modified`]);
    });

    it('refuses the deletion of a merged migration', () => {
      const base = mergedMain();
      git('rm', '--quiet', SECOND);
      commit('fix(db): drop a migration');
      expect(checkMigrations(root, base, 'HEAD').violations).toEqual([
        `${SECOND}: deleted (a rename shows as this deletion and a new file)`,
      ]);
    });

    it('refuses a rename, even when git would pair the two names up (-M is never used)', () => {
      const base = mergedMain();
      git('config', 'diff.renames', 'copies');
      git('mv', SECOND, 'supabase/migrations/20261112090001_b09_identity_roles_hooks.sql');
      commit('fix(db): rename a migration');
      expect(checkMigrations(root, base, 'HEAD').violations).toEqual([
        `${SECOND}: deleted (a rename shows as this deletion and a new file)`,
      ]);
    });

    it('refuses a mode change alone (the content is the same)', () => {
      const base = mergedMain();
      git('update-index', '--chmod=+x', FIRST);
      git('commit', '--quiet', '-m', 'chore(db): make it executable');
      expect(checkMigrations(root, base, 'HEAD').violations).toEqual([
        `${FIRST}: modified (mode 100644 -> 100755)`,
      ]);
    });

    it('refuses a type change: the file replaced by a symbolic link', () => {
      const base = mergedMain();
      const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], {
        cwd: root,
        env,
        input: '20261112090000_b09_identity_roles_hooks.sql',
        encoding: 'utf8',
      }).trim();
      git('update-index', '--cacheinfo', `120000,${blob},${FIRST}`);
      git('commit', '--quiet', '-m', 'chore(db): link it');
      expect(checkMigrations(root, base, 'HEAD').violations).toEqual([
        `${FIRST}: type changed (mode 100644 -> 120000)`,
      ]);
    });

    it('accepts a file added on the branch and then edited on the branch: it is not merged yet', () => {
      const base = mergedMain();
      write(NEW, 'create table public.x (id uuid primary key);\n');
      commit('feat(db): a new migration');
      write(NEW, 'create table public.x (id uuid primary key, name text not null);\n');
      commit('feat(db): the new migration, edited');
      expect(checkMigrations(root, base, 'HEAD').violations).toEqual([]);
    });

    it('accepts a repository with no migrations folder', () => {
      write('README.md', '# A repository\n');
      const base = commit('docs(docs): readme');
      write('docs/notes.md', 'notes\n');
      commit('docs(docs): notes');
      expect(checkMigrations(root, base, 'HEAD')).toEqual({
        mergeBase: base,
        merged: 0,
        violations: [],
      });
    });

    it('checks every .sql file under the folder, at any depth and in any case, and nothing else', () => {
      write('supabase/migrations/sub/20261001000000_b03a_nested.SQL', 'select 1;\n');
      const base = mergedMain();
      write('supabase/migrations/sub/20261001000000_b03a_nested.SQL', 'select 2;\n');
      write('supabase/migrations/README.md', '# Migrations\n\nForward-only.\n');
      write('supabase/seed.sql', 'select 3;\n');
      commit('fix(db): nested edit');
      const result = checkMigrations(root, base, 'HEAD');
      expect(result.violations).toEqual([
        'supabase/migrations/sub/20261001000000_b03a_nested.SQL: modified',
      ]);
      expect(result.merged).toBe(3);
    });

    it('compares from the merge base: a migration merged on main after the branch was cut is no deletion', () => {
      mergedMain();
      git('checkout', '--quiet', 'main');
      write(NEW, 'create table public.x (id uuid primary key);\n');
      const tip = commit('feat(db): merged later on main');
      git('checkout', '--quiet', 'step');
      write('docs/notes.md', 'notes\n');
      commit('docs(docs): notes');
      const result = checkMigrations(root, tip, 'HEAD');
      expect(result.violations).toEqual([]);
      expect(result.mergeBase).not.toBe(tip);
    });

    it('with no head, also reads the working tree: a staged or unstaged edit counts', () => {
      const base = mergedMain();
      write(FIRST, 'create schema if not exists private;\n-- edited, not committed\n');
      write(SECOND, 'create table private.identity_links (id uuid);\n');
      git('add', SECOND);
      expect(checkMigrations(root, base).violations).toEqual([
        `${FIRST}: modified`,
        `${SECOND}: modified`,
      ]);
      expect(checkMigrations(root, base, 'HEAD').violations).toEqual([]);
    });

    it('with no head, a merged migration deleted from the disk only counts too', () => {
      const base = mergedMain();
      rmSync(join(root, FIRST));
      expect(checkMigrations(root, base).violations).toEqual([
        `${FIRST}: deleted (a rename shows as this deletion and a new file)`,
      ]);
    });

    // Round 1 review: the branch commits nothing to the file, so only the conflict in the working tree can change it.
    it('with no head, a merged migration left unmerged by a conflict counts too', () => {
      mergedMain();
      git('checkout', '--quiet', '-b', 'side');
      write(NEW, 'create table public.x (id uuid primary key); -- side\n');
      commit('feat(db): the side version');
      git('checkout', '--quiet', 'main');
      write(NEW, 'create table public.x (id uuid primary key); -- main\n');
      commit('feat(db): merged on main');
      git('checkout', '--quiet', 'step');
      git('merge', '--quiet', '--ff-only', 'main');
      expect(checkMigrations(root, 'main', 'HEAD').violations).toEqual([]);
      expect(() => git('merge', '--quiet', 'side')).toThrow();
      expect(git('status', '--porcelain', '--', NEW)).toBe(`AA ${NEW}`);
      expect(checkMigrations(root, 'main').violations).toEqual([`${NEW}: modified`]);
    });

    // Round 1 review: `git diff <commit>` reads the working tree only, and a commit records the index.
    it('with no head, an edit staged and then undone on the disk counts too', () => {
      const base = mergedMain();
      write(FIRST, 'create schema if not exists private;\n-- staged\n');
      git('add', FIRST);
      write(FIRST, 'create schema if not exists private;\n');
      expect(git('status', '--porcelain', '--', FIRST)).toBe(`MM ${FIRST}`);
      expect(checkMigrations(root, base).violations).toEqual([`${FIRST}: modified`]);
    });

    // Round 1 review: the base decides what counts as merged, which is why CI passes the base branch as fetched.
    it('counts as merged what the base holds: an older base lets an edit of a later merged migration through', () => {
      const cut = mergedMain();
      git('checkout', '--quiet', 'main');
      write(NEW, 'create table public.x (id uuid primary key);\n');
      commit('feat(db): merged on main after the branch was cut');
      git('checkout', '--quiet', 'step');
      git('merge', '--quiet', '--ff-only', 'main');
      write(NEW, 'create table public.x (id uuid primary key, name text);\n');
      commit('fix(db): edit the migration main merged');
      expect(checkMigrations(root, 'main', 'HEAD').violations).toEqual([`${NEW}: modified`]);
      expect(checkMigrations(root, cut, 'HEAD').violations).toEqual([]);
    });

    // Round 2 review: git reads a short name as refs/tags/<name>, then refs/heads/<name>, before refs/remotes/<name>.
    it('takes the default base by its full refname: a tag or a branch named origin/main cannot shadow it', () => {
      const cut = mergedMain();
      git('checkout', '--quiet', 'main');
      write(NEW, 'create table public.x (id uuid primary key);\n');
      git(
        'update-ref',
        'refs/remotes/origin/main',
        commit('feat(db): merged on main after the cut'),
      );
      git('checkout', '--quiet', 'step');
      git('merge', '--quiet', '--ff-only', 'main');
      write(NEW, 'create table public.x (id uuid primary key, name text);\n');
      commit('fix(db): edit the migration main merged');
      const refused = [`${NEW}: modified`];
      expect(DEFAULT_BASE).toBe('refs/remotes/origin/main');
      expect(checkMigrations(root, DEFAULT_BASE, 'HEAD').violations).toEqual(refused);
      git('tag', 'origin/main', cut);
      expect(git('rev-parse', '--quiet', 'origin/main')).toBe(cut);
      expect(checkMigrations(root, 'origin/main', 'HEAD').violations).toEqual([]);
      expect(checkMigrations(root, DEFAULT_BASE, 'HEAD').violations).toEqual(refused);
      git('tag', '--delete', 'origin/main');
      git('branch', 'origin/main', cut);
      expect(checkMigrations(root, 'origin/main', 'HEAD').violations).toEqual([]);
      expect(checkMigrations(root, DEFAULT_BASE, 'HEAD').violations).toEqual(refused);
      expect(checkMigrations(root, DEFAULT_BASE).violations).toEqual(refused);
    });

    it('reports every changed file, in path order', () => {
      const base = mergedMain();
      write(SECOND, 'edited\n');
      git('rm', '--quiet', FIRST);
      commit('fix(db): two edits');
      expect(checkMigrations(root, base, 'HEAD').violations).toEqual([
        `${FIRST}: deleted (a rename shows as this deletion and a new file)`,
        `${SECOND}: modified`,
      ]);
    });

    it('throws, naming the base, when there is no merge base to compare with', () => {
      mergedMain();
      expect(() => checkMigrations(root, 'no-such-ref', 'HEAD')).toThrow(
        /migrations-immutable: no merge base between no-such-ref and HEAD/,
      );
    });

    it('takes a base or a head that starts with "-" as a revision, never as a git option', () => {
      const base = mergedMain();
      const out = join(dirname(root), 'written.txt');
      expect(() => checkMigrations(root, `--output=${out}`)).toThrow(/no merge base/);
      expect(() => checkMigrations(root, base, `--output=${out}`)).toThrow(/no merge base/);
      expect(existsSync(out)).toBe(false);
    });

    // Round 1 review: git merge-base rejects --output by itself; --independent is an option it accepts, and as one
    // it would print HEAD, so the check would compare HEAD with HEAD and hide the edit.
    it('takes "--independent" as a revision too, as base or as head', () => {
      const base = mergedMain();
      write(FIRST, 'create schema if not exists private;\ncreate schema svc;\n');
      commit('fix(db): edit the baseline');
      expect(checkMigrations(root, base, 'HEAD').violations).toEqual([`${FIRST}: modified`]);
      expect(() => checkMigrations(root, '--independent')).toThrow(
        /no merge base between --independent and HEAD/,
      );
      expect(() => checkMigrations(root, base, '--independent')).toThrow(
        /no merge base between [0-9a-f]+ and --independent/,
      );
    });

    // Round 1 review: a hook exports GIT_DIR, GIT_INDEX_FILE and the like, and `pnpm test` runs in the pre-push hook.
    it('works in its own repository even when GIT_DIR and the like point at another one', () => {
      const decoy = mkdtempSync(join(tmpdir(), 'cousj-decoy-'));
      dirs.push(decoy);
      const decoyGit = (...args: string[]): string =>
        execFileSync('git', args, { cwd: decoy, env, encoding: 'utf8' }).trim();
      decoyGit('init', '--quiet', '--initial-branch=main');
      writeFileSync(join(decoy, 'kept.txt'), 'kept\n');
      decoyGit('add', '--all');
      decoyGit('commit', '--quiet', '-m', 'docs(docs): the decoy');
      const dotGit = join(decoy, '.git');
      const state = (): Record<string, string> => ({
        head: readFileSync(join(dotGit, 'refs', 'heads', 'main'), 'utf8'),
        config: readFileSync(join(dotGit, 'config'), 'utf8'),
        index: readFileSync(join(dotGit, 'index')).toString('base64'),
      });
      const before = state();
      const pointers = {
        GIT_DIR: dotGit,
        GIT_WORK_TREE: decoy,
        GIT_INDEX_FILE: join(dotGit, 'index'),
        GIT_OBJECT_DIRECTORY: join(dotGit, 'objects'),
        GIT_COMMON_DIR: dotGit,
      };
      // afterEach puts this process's own GIT_* variables back, whatever happens here.
      Object.assign(process.env, pointers);
      openRepo();
      const base = mergedMain();
      write(FIRST, 'create schema if not exists private;\ncreate schema svc;\n');
      commit('fix(db): edit the baseline');
      const { violations } = checkMigrations(root, base, 'HEAD');
      expect(state()).toEqual(before);
      expect(existsSync(join(dotGit, 'refs', 'heads', 'step'))).toBe(false);
      expect(existsSync(join(root, '.git'))).toBe(true);
      expect(violations).toEqual([`${FIRST}: modified`]);
    });
  },
);

describe('report', () => {
  it('names each file and the rule when it refuses', () => {
    const text = report({
      mergeBase: '0123456789abcdef0123456789abcdef01234567',
      merged: 2,
      violations: [
        `${FIRST}: modified`,
        `${SECOND}: deleted (a rename shows as this deletion and a new file)`,
      ],
    });
    expect(text).toContain('migrations-immutable: refused.');
    expect(text).toContain(
      'A merged migration file never changes (design 02 §13.1 rule 2, 09 §6.2)',
    );
    expect(text).toContain('a fix is a new migration');
    expect(text).toContain(`  - ${FIRST}: modified`);
    expect(text).toContain(`  - ${SECOND}: deleted`);
    expect(text).toContain('0123456789ab');
  });

  it('says how many merged migrations it checked when it accepts', () => {
    expect(
      report({ mergeBase: '0123456789abcdef0123456789abcdef01234567', merged: 2, violations: [] }),
    ).toBe(
      'migrations-immutable: ok, the 2 merged migration files are unchanged since the merge base 0123456789ab',
    );
  });
});
