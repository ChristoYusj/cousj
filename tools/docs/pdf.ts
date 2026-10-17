// pnpm docs:pdf (design 09 §9.1, §9.4): each deliverable's PDF, built by pandoc in the pinned container with
// one template: a cover with the English title, the French subtitle, the version, the date and the commit
// SHA; a table of contents; page numbers. B01b builds the docs index; the step that writes each other
// deliverable adds it to DOCUMENTS, with its « Synthèse » page (09 §9.4). Needs Docker running.
// Usage: node tools/docs/pdf.ts
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { read, repoRoot } from '../checks/lib/repo.ts';

/** pandoc 3.11 with TeX Live, pinned by digest (09 §5.11): a build tool, never shipped (ADR 0001). */
export const PANDOC_IMAGE =
  'pandoc/latex@sha256:cdbf139f607237498b412b3aa051008311d69b88006ab47550efba357af3b277';

export interface PdfDocument {
  /** Repo-relative Markdown files, in reading order. */
  sources: string[];
  /** The English title and the French subtitle of the cover. */
  title: string;
  subtitle: string;
  /** The file name before `-v<version>.pdf`, as 09 §9.1's Output column names it. */
  output: string;
}

export const DOCUMENTS: PdfDocument[] = [
  {
    sources: ['docs/README.md'],
    title: 'CoUSJ documentation index',
    subtitle: 'Guide de lecture',
    output: 'CoUSJ-Documentation-Index-Guide-de-lecture',
  },
];

export interface Build {
  version: string;
  /** The commit date, YYYY-MM-DD, so a commit always gives the same cover. */
  date: string;
  sha: string;
}

export const outputPath = (doc: PdfDocument, version: string): string =>
  `dist/docs/${doc.output}-v${version}.pdf`;

/** pandoc's arguments; every path is repo-relative, since the container sees the repository as its work folder. */
export function pandocArgs(doc: PdfDocument, build: Build): string[] {
  const folders = [...new Set(doc.sources.map((source) => posix.dirname(source)))];
  return [
    ...doc.sources,
    '--from=markdown',
    '--pdf-engine=lualatex',
    '--include-in-header=tools/docs/pdf-header.tex',
    '--lua-filter=tools/docs/pdf-tables.lua',
    `--resource-path=${folders.join(':')}`,
    '--toc',
    '--toc-depth=2',
    `--metadata=title=${doc.title}`,
    `--metadata=subtitle=${doc.subtitle}`,
    `--metadata=date=Version ${build.version} · ${build.date} · commit ${build.sha}`,
    '--variable=classoption=titlepage',
    '--variable=papersize=a4',
    '--variable=geometry=margin=2.5cm',
    '--variable=colorlinks=true',
    `--output=${outputPath(doc, build.version)}`,
  ];
}

/** The lines where LaTeX dropped a character no font has: the PDF would show a gap. */
export const missingCharacters = (log: string): string[] =>
  log.split(/\r?\n/).filter((line) => line.includes('Missing character'));

function git(args: string[]): string {
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();
}

function currentBuild(): Build {
  const { version } = JSON.parse(read('package.json')) as { version: string };
  const dirty = git(['status', '--porcelain']) !== '';
  const sha = git(['rev-parse', '--short=12', 'HEAD']);
  return {
    version,
    date: git(['log', '-1', '--format=%cs']),
    sha: dirty ? `${sha} (with uncommitted changes)` : sha,
  };
}

/* v8 ignore next -- @preserve */
function main(): void {
  const build = currentBuild();
  mkdirSync(join(repoRoot, 'dist', 'docs'), { recursive: true });
  // On Linux the container writes as the caller, not as root; TeX keeps its font cache in /tmp.
  const user =
    process.getuid === undefined || process.getgid === undefined
      ? []
      : ['--user', `${String(process.getuid())}:${String(process.getgid())}`];
  let failed = false;
  for (const doc of DOCUMENTS) {
    const run = spawnSync(
      'docker',
      [
        'run',
        '--rm',
        ...user,
        '--network=none',
        '--env=TEXMFVAR=/tmp/texmf-var',
        `--volume=${repoRoot.replace(/[\\/]$/, '')}:/data`,
        '--workdir=/data',
        PANDOC_IMAGE,
        ...pandocArgs(doc, build),
      ],
      { encoding: 'utf8' },
    );
    const log = `${run.stdout}${run.stderr}`;
    const missing = missingCharacters(log);
    const output = outputPath(doc, build.version);
    if (run.error !== undefined || run.status !== 0) {
      failed = true;
      console.error(`docs:pdf: ${output} failed (is Docker running?)`);
      console.error(run.error?.message ?? log);
    } else if (missing.length > 0) {
      failed = true;
      console.error(`docs:pdf: ${output} lacks characters no font has (tools/docs/pdf-header.tex)`);
      for (const line of [...new Set(missing)]) console.error(`  ${line}`);
    } else {
      const kb = Math.round(statSync(join(repoRoot, output)).size / 1024);
      console.log(`docs:pdf: ${output} (${String(kb)} KB, commit ${build.sha})`);
    }
  }
  if (failed) process.exit(1);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
