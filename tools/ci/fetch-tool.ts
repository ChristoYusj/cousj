// The CI tool installer (design 09 §5.11): tool binaries are downloaded by version with a SHA-256 check
// from tools/ci/versions.json, never through a third-party Action. It downloads the asset for this
// platform, refuses it unless its SHA-256 matches, extracts the binary into a tools folder and, in GitHub
// Actions, adds that folder to the PATH of the next steps.
// Usage: node tools/ci/fetch-tool.ts <name>...
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { read, repoRoot } from '../checks/lib/repo.ts';

export interface Asset {
  url: string;
  sha256: string;
  archive: string;
  bin: string;
}

interface Binary {
  version?: unknown;
  assets?: Record<string, Record<string, unknown>>;
}

const PLATFORM = /^(?:linux|darwin|win32)-(?:x64|arm64)$/;
const RELEASE_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/download\//;
const ARCHIVES = ['tar.gz', 'none'];

const binariesOf = (doc: unknown): Record<string, Binary> | undefined => {
  const binaries = (doc as { binaries?: unknown } | null)?.binaries;
  return typeof binaries === 'object' && binaries !== null && !Array.isArray(binaries)
    ? (binaries as Record<string, Binary>)
    : undefined;
};

/** Every entry names an https GitHub release asset of its own version, a SHA-256 and a plain binary name. */
export function checkVersions(doc: unknown): string[] {
  if ((doc as { version?: unknown } | null)?.version !== 1)
    return ['versions.json: version must be 1'];
  const binaries = binariesOf(doc);
  if (binaries === undefined) return ['versions.json: binaries must be a mapping'];
  const findings: string[] = [];
  for (const [name, binary] of Object.entries(binaries)) {
    const version = typeof binary.version === 'string' ? binary.version : '';
    if (!/^\d+\.\d+\.\d+$/.test(version)) findings.push(`${name}: version must be x.y.z`);
    const assets = binary.assets ?? {};
    if (Object.keys(assets).length === 0) findings.push(`${name}: no assets`);
    for (const [platform, asset] of Object.entries(assets)) {
      const where = `${name} ${platform}`;
      const url = String(asset['url']);
      if (!PLATFORM.test(platform)) findings.push(`${where}: unknown platform`);
      if (!RELEASE_URL.test(url)) {
        findings.push(`${where}: url must be an https GitHub release download`);
      } else if (version !== '' && !url.includes(version)) {
        findings.push(`${where}: url does not contain the version ${version}`);
      }
      if (!/^[0-9a-f]{64}$/.test(String(asset['sha256']))) {
        findings.push(`${where}: sha256 must be 64 lowercase hex characters`);
      }
      if (!ARCHIVES.includes(String(asset['archive']))) {
        findings.push(`${where}: archive must be tar.gz or none`);
      }
      if (!/^[\w.-]+$/.test(String(asset['bin'])) || String(asset['bin']).startsWith('.')) {
        findings.push(`${where}: bin must be a plain file name`);
      }
    }
  }
  return findings;
}

export function selectAsset(doc: unknown, name: string, platform: string): Asset | undefined {
  const asset = binariesOf(doc)?.[name]?.assets?.[platform];
  return asset === undefined ? undefined : (asset as unknown as Asset);
}

export const sha256Hex = (bytes: Uint8Array): string =>
  createHash('sha256').update(bytes).digest('hex');

const loadVersions = (): unknown => JSON.parse(read('tools/ci/versions.json'));

/** The pinned version of a tool, so the doctor and CI read one source. */
export function toolVersion(name: string): string {
  const version = binariesOf(loadVersions())?.[name]?.version;
  if (typeof version !== 'string') throw new Error(`versions.json has no tool ${name}`);
  return version;
}

async function install(doc: unknown, name: string, binDir: string): Promise<string> {
  const platform = `${process.platform}-${process.arch}`;
  const asset = selectAsset(doc, name, platform);
  if (asset === undefined) throw new Error(`versions.json pins no ${name} for ${platform}`);
  const response = await fetch(asset.url, { redirect: 'follow' });
  if (!response.ok) throw new Error(`${name}: download failed, HTTP ${String(response.status)}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const actual = sha256Hex(bytes);
  if (actual !== asset.sha256) {
    throw new Error(`${name}: SHA-256 mismatch (expected ${asset.sha256}, got ${actual}); refused`);
  }
  const work = mkdtempSync(join(tmpdir(), `fetch-${name}-`));
  const target = join(binDir, asset.bin);
  if (asset.archive === 'tar.gz') {
    const archive = join(work, 'asset.tar.gz');
    writeFileSync(archive, bytes);
    execFileSync('tar', ['-xzf', archive, '-C', work, asset.bin]);
    copyFileSync(join(work, asset.bin), target);
  } else {
    writeFileSync(target, bytes);
  }
  chmodSync(target, 0o755);
  return target;
}

async function main(): Promise<void> {
  const names = process.argv.slice(2);
  if (names.length === 0) {
    console.error('usage: node tools/ci/fetch-tool.ts <name>...');
    process.exit(2);
  }
  const doc = loadVersions();
  const findings = checkVersions(doc);
  if (findings.length > 0) {
    console.error('fetch-tool: tools/ci/versions.json is malformed');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  const runnerTemp = process.env['RUNNER_TEMP'];
  const binDir =
    runnerTemp === undefined
      ? join(repoRoot, 'node_modules', '.cache', 'tools', 'bin')
      : join(runnerTemp, 'cousj-tools');
  mkdirSync(binDir, { recursive: true });
  for (const name of names) {
    const path = await install(doc, name, binDir);
    console.log(`fetch-tool: ${name} ${toolVersion(name)} verified and installed at ${path}`);
  }
  const githubPath = process.env['GITHUB_PATH'];
  if (githubPath !== undefined) appendFileSync(githubPath, `${binDir}\n`);
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(`fetch-tool: ${(error as Error).message}`);
    process.exit(1);
  });
}

export function extractTarGz(_archive: Uint8Array, _member: string, _dir: string): void {
  // stub until the tests are written
}
