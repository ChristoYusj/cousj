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

const isMapping = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const SOURCE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/;
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Every entry has an x.y.z version, a licence and a GitHub source; every asset is an https release
 * download of that source whose path names the exact version, with a SHA-256 and a plain binary name.
 */
export function checkVersions(doc: unknown): string[] {
  if ((doc as { version?: unknown } | null)?.version !== 1)
    return ['versions.json: version must be 1'];
  const binaries = binariesOf(doc);
  if (binaries === undefined) return ['versions.json: binaries must be a mapping'];
  const findings: string[] = [];
  for (const [name, entry] of Object.entries(binaries as Record<string, unknown>)) {
    if (!isMapping(entry)) {
      findings.push(`${name}: must be a mapping`);
      continue;
    }
    const version = typeof entry['version'] === 'string' ? entry['version'] : '';
    if (!/^\d+\.\d+\.\d+$/.test(version)) findings.push(`${name}: version must be x.y.z`);
    const licence = entry['licence'];
    if (typeof licence !== 'string' || licence.trim() === '') {
      findings.push(`${name}: licence is missing`);
    }
    const source = typeof entry['source'] === 'string' ? entry['source'] : '';
    if (!SOURCE.test(source)) findings.push(`${name}: source must be an https GitHub repository`);
    const assets = isMapping(entry['assets']) ? entry['assets'] : {};
    if (Object.keys(assets).length === 0) findings.push(`${name}: no assets`);
    for (const [platform, asset] of Object.entries(assets)) {
      const where = `${name} ${platform}`;
      if (!isMapping(asset)) {
        findings.push(`${where}: must be a mapping`);
        continue;
      }
      const url = String(asset['url']);
      if (!PLATFORM.test(platform)) findings.push(`${where}: unknown platform`);
      if (!RELEASE_URL.test(url) || url.includes('..')) {
        findings.push(`${where}: url must be an https GitHub release download`);
      } else if (SOURCE.test(source) && !url.startsWith(`${source}/releases/download/`)) {
        findings.push(`${where}: url is not a release of ${source}`);
      } else if (version !== '' && !new RegExp(`/v?${escapeRegExp(version)}/`).test(url)) {
        findings.push(`${where}: url does not contain the version ${version}`);
      }
      if (!/^[0-9a-f]{64}$/.test(String(asset['sha256']))) {
        findings.push(`${where}: sha256 must be 64 lowercase hex characters`);
      }
      if (!ARCHIVES.includes(String(asset['archive']))) {
        findings.push(`${where}: archive must be tar.gz or none`);
      }
      // No path, and no leading dot or dash: tar must never read it as an option.
      if (!/^[\w.-]+$/.test(String(asset['bin'])) || /^[.-]/.test(String(asset['bin']))) {
        findings.push(`${where}: bin must be a plain file name`);
      }
    }
  }
  return [...findings, ...checkImages(doc)];
}

const imagesOf = (doc: unknown): Record<string, unknown> => {
  const images = (doc as { images?: unknown } | null)?.images;
  return isMapping(images) ? images : {};
};

/** Container images (design 09 §5.11): pinned by a sha256 digest, with a version, a licence and a source. */
function checkImages(doc: unknown): string[] {
  const findings: string[] = [];
  for (const [name, entry] of Object.entries(imagesOf(doc))) {
    const where = `image ${name}`;
    if (!isMapping(entry)) {
      findings.push(`${where}: must be a mapping`);
      continue;
    }
    if (!/^[\w.-]+(?:\/[\w.-]+)+$/.test(String(entry['image']))) {
      findings.push(`${where}: image must be a registry path such as docker.io/owner/name`);
    }
    if (!/^\d+\.\d+\.\d+$/.test(String(entry['version']))) {
      findings.push(`${where}: version must be x.y.z`);
    }
    if (!/^sha256:[0-9a-f]{64}$/.test(String(entry['digest']))) {
      findings.push(`${where}: digest must be sha256:<64 hex characters>`);
    }
    const licence = entry['licence'];
    if (typeof licence !== 'string' || licence.trim() === '') {
      findings.push(`${where}: licence is missing`);
    }
    if (!SOURCE.test(String(entry['source']))) {
      findings.push(`${where}: source must be an https GitHub repository`);
    }
  }
  return findings;
}

/** The pinned reference of an image, `<image>@sha256:…`, for docker run. */
export function imageRef(doc: unknown, name: string): string {
  const entry = imagesOf(doc)[name];
  if (!isMapping(entry)) throw new Error(`versions.json pins no image ${name}`);
  return `${String(entry['image'])}@${String(entry['digest'])}`;
}

/** The pinned image reference from tools/ci/versions.json. */
export const pinnedImage = (name: string): string => imageRef(loadVersions(), name);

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

/**
 * Extracts one member of a .tar.gz into `dir`. tar runs inside a temporary folder on relative names only:
 * Git for Windows' GNU tar reads `C:\…` as a remote host, and a member name never leaves the folder.
 */
export function extractTarGz(archive: Uint8Array, member: string, dir: string): void {
  const work = mkdtempSync(join(tmpdir(), 'extract-'));
  writeFileSync(join(work, 'asset.tar.gz'), archive);
  execFileSync('tar', ['-xzf', 'asset.tar.gz', '--', member], { cwd: work });
  copyFileSync(join(work, member), join(dir, member));
}

const platform = `${process.platform}-${process.arch}`;

/** Downloads one pinned tool into binDir; a SHA-256 that differs from the pin is refused before any write. */
export async function install(doc: unknown, name: string, binDir: string): Promise<string> {
  const asset = selectAsset(doc, name, platform);
  if (asset === undefined) throw new Error(`versions.json pins no ${name} for ${platform}`);
  const response = await fetch(asset.url, { redirect: 'follow' });
  if (!response.ok) throw new Error(`${name}: download failed, HTTP ${String(response.status)}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const actual = sha256Hex(bytes);
  if (actual !== asset.sha256) {
    throw new Error(`${name}: SHA-256 mismatch (expected ${asset.sha256}, got ${actual}); refused`);
  }
  const target = join(binDir, asset.bin);
  if (asset.archive === 'tar.gz') {
    extractTarGz(bytes, asset.bin, binDir);
  } else {
    writeFileSync(target, bytes);
  }
  chmodSync(target, 0o755);
  return target;
}

/* v8 ignore next -- @preserve */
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
  // Every tool must have an asset for this platform before anything is created.
  const missing = names.filter((name) => selectAsset(doc, name, platform) === undefined);
  if (missing.length > 0) {
    console.error(`fetch-tool: versions.json pins no ${missing.join(', ')} for ${platform}`);
    process.exit(1);
  }
  mkdirSync(binDir, { recursive: true });
  for (const name of names) {
    const path = await install(doc, name, binDir);
    console.log(`fetch-tool: ${name} ${toolVersion(name)} verified and installed at ${path}`);
  }
  const githubPath = process.env['GITHUB_PATH'];
  if (githubPath !== undefined) appendFileSync(githubPath, `${binDir}\n`);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(`fetch-tool: ${(error as Error).message}`);
    process.exit(1);
  });
}
