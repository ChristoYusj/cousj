import { describe, expect, it } from 'vitest';
import { DOCUMENTS, missingCharacters, outputPath, pandocArgs, type PdfDocument } from './pdf.ts';

const index = DOCUMENTS[0] as PdfDocument;
const build = { version: '0.1.0', date: '2026-10-17', sha: '01adc6f1a2b3' };

describe('docs:pdf', () => {
  it('names the index PDF as 09 §9.1 does', () => {
    expect(outputPath(index, '0.1.0')).toBe(
      'dist/docs/CoUSJ-Documentation-Index-Guide-de-lecture-v0.1.0.pdf',
    );
  });

  it('builds a cover with the English title, the French subtitle, the version, date and SHA', () => {
    const args = pandocArgs(index, build);
    expect(args[0]).toBe('docs/README.md');
    expect(args).toContain('--metadata=title=CoUSJ documentation index');
    expect(args).toContain('--metadata=subtitle=Guide de lecture');
    expect(args).toContain('--metadata=date=Version 0.1.0 · 2026-10-17 · commit 01adc6f1a2b3');
    expect(args).toContain('--variable=classoption=titlepage');
  });

  it('adds a table of contents, the font fallbacks and the output path', () => {
    const args = pandocArgs(index, build);
    expect(args).toContain('--toc');
    // pandoc's own Markdown wraps the cells of a wide table; its GFM reader lets them run off the page.
    expect(args).toContain('--from=markdown');
    expect(args).toContain('--pdf-engine=lualatex');
    expect(args).toContain('--include-in-header=tools/docs/pdf-header.tex');
    expect(args).toContain('--lua-filter=tools/docs/pdf-tables.lua');
    expect(args).toContain('--resource-path=docs');
    expect(args.at(-1)).toBe(
      '--output=dist/docs/CoUSJ-Documentation-Index-Guide-de-lecture-v0.1.0.pdf',
    );
  });

  it('keeps the sources in reading order and lists each folder once for the images', () => {
    const doc = {
      ...index,
      sources: ['docs/td/01-a.md', 'docs/td/02-b.md', 'docs/generated/c.md'],
    };
    const args = pandocArgs(doc, build);
    expect(args.slice(0, 3)).toEqual(doc.sources);
    expect(args).toContain('--resource-path=docs/td:docs/generated');
  });

  it('reports the characters no font has', () => {
    const log = [
      '[WARNING] Missing character: There is no ✗ (U+2717) in font [lmroman10-regular]',
      'Output written.',
    ].join('\r\n');
    expect(missingCharacters(log)).toEqual([
      '[WARNING] Missing character: There is no ✗ (U+2717) in font [lmroman10-regular]',
    ]);
    expect(missingCharacters('Output written.')).toEqual([]);
  });
});
