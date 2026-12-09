// pnpm setup:tools (B02a setup-tools; audit of 26 Nov 2026, T5 and T6): makes a build folder ready. Every
// tool that tools/ci/versions.json pins for this platform lives once per user (fetch-tool's sharedToolDir),
// so a new build folder (a git worktree) downloads nothing. A tool that is missing, or that is no longer its
// pin, is installed by fetch-tool's install(): the pinned URL only, refused unless its SHA-256 is the pin.
// It prints one line per tool: present, installed, skipped (no pin for this platform) or FAILED with the reason.
// Usage: node tools/ci/setup-tools.ts
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  type Asset,
  checkVersions,
  extractTarGz,
  install,
  loadVersions,
  pinFindings,
  selectAsset,
  sharedToolDir,
} from './fetch-tool.ts';

export interface Line {
  name: string;
  state: 'present' | 'installed' | 'skipped' | 'failed';
  detail: string;
}

/** What setupTools does to the machine; the unit test gives its own. */
export interface Deps {
  exists: (path: string) => boolean;
  readBinary: (path: string) => Uint8Array;
  mkdir: (dir: string) => void;
  install: (doc: unknown, name: string, dir: string) => Promise<string>;
}

type Env = Record<string, string | undefined>;

interface Pinned {
  name: string;
  label: string;
  dir: string;
  asset: Asset | undefined;
}

/** Every tool of versions.json, with its shared folder and its asset for this platform. */
function pinnedTools(doc: unknown, platform: string, env: Env): Pinned[] {
  const binaries = (doc as { binaries: Record<string, { version: string }> }).binaries;
  return Object.entries(binaries).map(([name, { version }]) => ({
    name,
    label: `${name} ${version}`,
    dir: sharedToolDir(name, version, env),
    asset: selectAsset(doc, name, platform),
  }));
}

/** Why the shared install of a tool cannot run: it is not there, or it is not its pin. */
function problems(
  tool: Pinned & { asset: Asset },
  platform: string,
  exists: Deps['exists'],
  readBinary: Deps['readBinary'],
): string[] {
  const binary = join(tool.dir, tool.asset.bin);
  if (!exists(binary)) return [`not in ${tool.dir} (run pnpm setup:tools)`];
  return pinFindings(tool.name, binary, readBinary, tool.asset, platform, undefined, tool.dir);
}

/** Installs what the shared folder lacks; one line per tool. A failed tool does not stop the others. */
export async function setupTools(
  doc: unknown,
  platform: string,
  env: Env,
  deps: Deps,
): Promise<Line[]> {
  const malformed = checkVersions(doc);
  if (malformed.length > 0) {
    return [{ name: 'tools/ci/versions.json', state: 'failed', detail: malformed.join('; ') }];
  }
  const lines: Line[] = [];
  for (const tool of pinnedTools(doc, platform, env)) {
    const { name, label, dir, asset } = tool;
    if (asset === undefined) {
      const detail = `tools/ci/versions.json pins no ${name} for ${platform}`;
      lines.push({ name: label, state: 'skipped', detail });
      continue;
    }
    const pinned = { ...tool, asset };
    const binary = join(dir, asset.bin);
    try {
      // Inside the try: a file that cannot be read (EACCES, a locked file) fails this tool alone.
      if (problems(pinned, platform, deps.exists, deps.readBinary).length === 0) {
        lines.push({ name: label, state: 'present', detail: binary });
        continue;
      }
      deps.mkdir(dir);
      await deps.install(doc, name, dir);
      // The install is checked again as the gates will check it, so "installed" means it will run.
      const after = problems(pinned, platform, deps.exists, deps.readBinary);
      lines.push(
        after.length === 0
          ? { name: label, state: 'installed', detail: binary }
          : { name: label, state: 'failed', detail: after.join('; ') },
      );
    } catch (error) {
      lines.push({ name: label, state: 'failed', detail: (error as Error).message });
    }
  }
  return lines;
}

export const formatLine = (line: Line): string =>
  `setup:tools: ${(line.state === 'failed' ? 'FAILED' : line.state).padEnd(10)} ${line.name}  ${line.detail}`;

/** The doctor's lines (T6): each tool pinned for this platform is in the shared folder, with its pin. */
export function toolChecks(
  doc: unknown = loadVersions(),
  platform = `${process.platform}-${process.arch}`,
  env: Env = process.env,
  exists: Deps['exists'] = existsSync,
  readBinary: Deps['readBinary'] = readFileSync,
): { name: string; ok: boolean; detail: string }[] {
  // The doctor prints every line, so a check that cannot be made is a FAIL line, never a throw.
  let tools: Pinned[];
  try {
    tools = pinnedTools(doc, platform, env);
  } catch (error) {
    return [{ name: 'shared tool folder', ok: false, detail: (error as Error).message }];
  }
  return tools.flatMap((tool) => {
    const { asset } = tool;
    if (asset === undefined) return [];
    let found: string[];
    try {
      found = problems({ ...tool, asset }, platform, exists, readBinary);
    } catch (error) {
      return [{ name: `${tool.label} (shared)`, ok: false, detail: (error as Error).message }];
    }
    return [
      {
        name: `${tool.label} (shared)`,
        ok: found.length === 0,
        detail: found.length === 0 ? join(tool.dir, asset.bin) : found.join('; '),
      },
    ];
  });
}

/* v8 ignore next -- @preserve */
async function main(): Promise<void> {
  const lines = await setupTools(
    loadVersions(),
    `${process.platform}-${process.arch}`,
    process.env,
    {
      exists: existsSync,
      readBinary: readFileSync,
      mkdir: (dir) => void mkdirSync(dir, { recursive: true }),
      // The archive is kept beside the binary, so the gates and the doctor can check the install (T12).
      install: (doc, name, dir) => install(doc, name, dir, extractTarGz, true),
    },
  );
  for (const line of lines) console.log(formatLine(line));
  if (lines.some((line) => line.state === 'failed')) process.exit(1);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(`setup:tools: ${(error as Error).message}`);
    process.exit(1);
  });
}
