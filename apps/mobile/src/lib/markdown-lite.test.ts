// The legal texts' Markdown reader (design 05 §2, M66): headings, paragraphs, bullets, bold and https links,
// as blocks of spans for a later renderer, with no WebView. The text is the server's (get_legal_document's
// body_md), so every case here is untrusted input: a link is kept only as https (08 BR-10.2), and HTML, an
// image or an unclosed marker stays the text it is. Every host and address is fictitious (`.test`).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseMarkdownLite, type MarkdownBlock, type MarkdownSpan } from './markdown-lite';

const text = (value: string): MarkdownSpan => ({ kind: 'text', text: value });
const bold = (value: string): MarkdownSpan => ({ kind: 'bold', text: value });
const link = (value: string, url: string, host: string): MarkdownSpan => ({
  kind: 'link',
  text: value,
  url,
  host,
});
const paragraph = (...spans: MarkdownSpan[]): MarkdownBlock => ({ kind: 'paragraph', spans });
const bullet = (...spans: MarkdownSpan[]): MarkdownBlock => ({ kind: 'bullet', spans });
/** One paragraph's spans, for the inline cases. */
const inline = (source: string): MarkdownSpan[] => {
  const blocks = parseMarkdownLite(source);
  expect(blocks).toHaveLength(1);
  return blocks[0]?.spans ?? [];
};

describe('parseMarkdownLite: the blocks', () => {
  it('reads the three heading levels', () => {
    expect(parseMarkdownLite('# Charter\n## Be on time\n### Waiting')).toStrictEqual([
      { kind: 'heading', level: 1, spans: [text('Charter')] },
      { kind: 'heading', level: 2, spans: [text('Be on time')] },
      { kind: 'heading', level: 3, spans: [text('Waiting')] },
    ]);
  });

  it.each(['#### Deeper', '#NoSpace', '#', '##   '])(
    'keeps %j as the text of a paragraph',
    (source) => {
      expect(parseMarkdownLite(source)).toStrictEqual([paragraph(text(source.trim()))]);
    },
  );

  it('joins the lines of a paragraph with one space and splits paragraphs at a blank line', () => {
    expect(
      parseMarkdownLite('Wait five minutes  \n  at the pickup point.\n\n \t\nBe kind.'),
    ).toStrictEqual([
      paragraph(text('Wait five minutes at the pickup point.')),
      paragraph(text('Be kind.')),
    ]);
  });

  it('reads Windows and old Mac line ends as line ends', () => {
    expect(parseMarkdownLite('## Title\r\nFirst.\r\n\r\nSecond.\rStill second.')).toStrictEqual([
      { kind: 'heading', level: 2, spans: [text('Title')] },
      paragraph(text('First.')),
      paragraph(text('Second. Still second.')),
    ]);
  });

  it('reads a bullet after "-" or "*" and joins a following plain line to it', () => {
    expect(
      parseMarkdownLite('- Be on time\n  at the pickup point.\n*\tStay polite.\n\n- Last one'),
    ).toStrictEqual([
      bullet(text('Be on time at the pickup point.')),
      bullet(text('Stay polite.')),
      bullet(text('Last one')),
    ]);
  });

  it('reads a heading or a bullet whose text holds a Unicode line or paragraph separator', () => {
    // Only CR, LF and CRLF end a line (as in CommonMark), so U+2028 and U+2029 are characters of the line.
    expect(
      parseMarkdownLite('## Rules\u2028for drivers\n\n- Be on time\u2029at the pickup'),
    ).toStrictEqual([
      { kind: 'heading', level: 2, spans: [text('Rules\u2028for drivers')] },
      bullet(text('Be on time\u2029at the pickup')),
    ]);
  });

  it.each(['-No space', '- ', '*', '---'])('keeps %j as the text of a paragraph', (source) => {
    expect(parseMarkdownLite(source)).toStrictEqual([paragraph(text(source.trim()))]);
  });

  it('ends a paragraph at a heading or a bullet', () => {
    expect(parseMarkdownLite('Intro line\n## Rules\nFirst rule\n- one\n- two')).toStrictEqual([
      paragraph(text('Intro line')),
      { kind: 'heading', level: 2, spans: [text('Rules')] },
      paragraph(text('First rule')),
      bullet(text('one')),
      bullet(text('two')),
    ]);
  });

  it('reads an indented line as if it were not indented (no code block)', () => {
    expect(parseMarkdownLite('    ## Indented\n   - item')).toStrictEqual([
      { kind: 'heading', level: 2, spans: [text('Indented')] },
      bullet(text('item')),
    ]);
  });

  it.each(['', '\n\n', '  \t \r\n '])('gives no block for %j', (source) => {
    expect(parseMarkdownLite(source)).toStrictEqual([]);
  });
});

describe('parseMarkdownLite: bold', () => {
  it('reads **x** in a paragraph, a heading and a bullet', () => {
    expect(
      parseMarkdownLite('Be **on time** today.\n\n## The **rules**\n* **Note:** be kind'),
    ).toStrictEqual([
      paragraph(text('Be '), bold('on time'), text(' today.')),
      { kind: 'heading', level: 2, spans: [text('The '), bold('rules')] },
      bullet(bold('Note:'), text(' be kind')),
    ]);
  });

  it.each(['Be **on time', '** spaced **', '****', 'a ** b', 'end **'])(
    'keeps %j as text',
    (source) => {
      expect(inline(source)).toStrictEqual([text(source)]);
    },
  );

  it('keeps an unclosed marker as text and still reads a later pair', () => {
    expect(inline('** a **b**')).toStrictEqual([text('** a '), bold('b')]);
  });

  it('keeps what is inside the bold as text, a link among it', () => {
    expect(inline('**[notice](https://cousj.test/privacy)**')).toStrictEqual([
      bold('[notice](https://cousj.test/privacy)'),
    ]);
  });
});

describe('parseMarkdownLite: links', () => {
  it('keeps an https link with its normalised URL and its host', () => {
    expect(inline('Read [the notice](https://cousj.test/privacy#data) first.')).toStrictEqual([
      text('Read '),
      link('the notice', 'https://cousj.test/privacy#data', 'cousj.test'),
      text(' first.'),
    ]);
  });

  it('reads the scheme and the host in any case, and keeps a port in the host', () => {
    expect(inline('[docs](HTTPS://Docs.CoUSJ.test:8443/a)')).toStrictEqual([
      link('docs', 'https://docs.cousj.test:8443/a', 'docs.cousj.test:8443'),
    ]);
  });

  it('reads two links in a row, and a link in a bullet beside bold', () => {
    expect(
      parseMarkdownLite(
        '[one](https://a.test/1)[two](https://b.test/2)\n\n- **Contact:** [support](https://cousj.test/help)',
      ),
    ).toStrictEqual([
      paragraph(
        link('one', 'https://a.test/1', 'a.test'),
        link('two', 'https://b.test/2', 'b.test'),
      ),
      bullet(bold('Contact:'), text(' '), link('support', 'https://cousj.test/help', 'cousj.test')),
    ]);
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:void(0)',
    'http://cousj.test/privacy',
    'mailto:privacy@cousj.test',
    'data:text/html;base64,PHNjcmlwdD4=',
    'ftp://cousj.test/file',
    '/legal/privacy',
    'privacy.html',
    '//cousj.test/privacy',
    'https:cousj.test/privacy',
    'https:/cousj.test/privacy',
    'https://',
    'https://cousj.test@other.test/',
    'https://:secret@cousj.test/',
    'https://cousj.test/[x]',
    'https://cousj.test/[x',
    'https://cousj.test/x]',
    'https://cousj.test/a(b',
    'https://cousj.test/<x>',
    'https://cousj.test/<x',
    'https://cousj.test/x>',
    'https://exämple.test/',
    ' https://cousj.test/',
    'https://cousj.test/a b',
  ])('keeps a link to %j as text, written as it came', (url) => {
    const source = `See [the notice](${url}) here.`;
    expect(inline(source)).toStrictEqual([text(source)]);
  });

  it('ends a link at a space, so a bold after the space is still read', () => {
    expect(inline('See [a](https://x.test/ **b**) here.')).toStrictEqual([
      text('See [a](https://x.test/ '),
      bold('b'),
      text(') here.'),
    ]);
  });

  it.each([
    '[](https://cousj.test/)',
    '[   ](https://cousj.test/)',
    '[the notice](https://cousj.test/privacy',
    '[the notice]',
    '[the notice] (https://cousj.test/privacy)',
    '[the notice(https://cousj.test/privacy)',
    'the notice](https://cousj.test/privacy)',
  ])('keeps %j as text', (source) => {
    expect(inline(source)).toStrictEqual([text(source)]);
  });

  it('reads the inner link when a bracket opens before it', () => {
    expect(inline('[a [b](https://cousj.test/b)')).toStrictEqual([
      text('[a '),
      link('b', 'https://cousj.test/b', 'cousj.test'),
    ]);
  });
});

describe('parseMarkdownLite: HTML and images stay text', () => {
  it.each([
    '<a href="https://cousj.test/">tap</a>',
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<https://cousj.test/>',
    '![logo](https://cousj.test/logo.png)',
    '![](https://cousj.test/pixel.png)',
    '![logo](javascript:alert(1))',
  ])('keeps %j as text', (source) => {
    expect(inline(source)).toStrictEqual([text(source)]);
  });

  it('reads a link after a "!" that opens no image', () => {
    expect(inline('Wow! ![alt] [b](https://cousj.test/b)')).toStrictEqual([
      text('Wow! ![alt] '),
      link('b', 'https://cousj.test/b', 'cousj.test'),
    ]);
  });
});

describe('parseMarkdownLite: a long hostile text', () => {
  // 02: `char_length(body_md) <= 100000`. Each opener without its closer must not search the rest of the
  // text again, or this takes seconds.
  it.each([
    ['open brackets', '['.repeat(100_000)],
    ['bold markers that close nothing', '** '.repeat(33_333).trim()],
    ['open links', '[a]('.repeat(25_000)],
    ['open images', '![a](x'.repeat(16_666)],
  ])('keeps a text of %s as one paragraph of text', (_name, source) => {
    const started = Date.now();
    expect(parseMarkdownLite(source)).toStrictEqual([paragraph(text(source))]);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe('markdown-lite.ts imports nothing', () => {
  // 05 §2: a pure module, read by M66's renderer later; no React, React Native or other import, and no
  // re-export (`export … from` loads its module as an import does).
  it('has no import, require or re-export', () => {
    const source = readFileSync(join(__dirname, 'markdown-lite.ts'), 'utf8');
    expect(source).not.toMatch(/^\s*import\s|\brequire\(|\bimport\(|\bfrom\s*['"]/mu);
  });
});
