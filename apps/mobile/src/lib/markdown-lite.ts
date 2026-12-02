// The legal texts' Markdown reader (design 05 §2, M66): get_legal_document's stored Markdown (`bodyMd`) in,
// blocks of spans out, for a renderer of plain React Native text with no WebView (M66 builds it). The text
// is the server's, so it is read as untrusted input, and only this small part of Markdown is read:
// - a block is a heading (`#`, `##`, `###` and a space), a bullet (`-` or `*` and a space) or a paragraph.
//   Lines are trimmed (so there is no code block, and a nested bullet is a plain one); a blank line ends a
//   block, and a plain line that follows a paragraph or a bullet joins it with one space;
// - a span is text, bold (`**x**`, nothing read inside it, the inner text neither starting nor ending with
//   a space) or a link `[text](url)` whose text is not blank. A link is kept only when its URL is written
//   `https://`, in printable ASCII, with a host and no user name or password, and parses as a URL (08
//   BR-10.2); it then carries the parsed URL and its host, so the renderer can name where it leads. Any
//   other link is kept as text, written as it came, so a legal text never loses a word;
// - nothing else is read: raw HTML, an image (`![alt](url)`), an autolink, italics, an escape or an
//   unclosed marker is the text it is, which a React Native `<Text>` shows and never runs.
// Each opener searches only up to the next character that could open or close something, so a long
// hostile text (02: at most 100,000 characters) is read in linear time. Nothing here throws or logs.

/** A run of a block's text. */
export type MarkdownSpan =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'link'; text: string; url: string; host: string };

/** A block of a legal text, its spans in reading order. */
export type MarkdownBlock =
  | { kind: 'heading'; level: 1 | 2 | 3; spans: MarkdownSpan[] }
  | { kind: 'paragraph'; spans: MarkdownSpan[] }
  | { kind: 'bullet'; spans: MarkdownSpan[] };

const LINE_END = /\r\n|\r|\n/u;
const HEADING = /^(#{1,3})[ \t]+(\S.*)$/u;
const BULLET = /^[-*][ \t]+(\S.*)$/u;
const HTTPS = /^https:\/\//iu;
const NOT_PRINTABLE_ASCII = /[^!-~]/u;
// A link's URL ends at its ')'; any of these first means there is no link here.
const URL_STOP = /[()[\]<>\s]/u;

/** The positions of a `[text](url)` that starts at `open`, or null when it is not one. */
interface LinkShape {
  /** The position of the ']'. */
  close: number;
  /** The position of the ')'. */
  end: number;
}

function linkShapeAt(source: string, open: number): LinkShape | null {
  let close = open + 1;
  while (close < source.length && source[close] !== ']') {
    if (source[close] === '[') return null;
    close += 1;
  }
  if (close >= source.length || source[close + 1] !== '(') return null;
  let end = close + 2;
  while (end < source.length && !URL_STOP.test(source.charAt(end))) end += 1;
  return source[end] === ')' ? { close, end } : null;
}

/** The parsed https URL, or null for any other link (08 BR-10.2). */
function httpsUrl(raw: string): URL | null {
  if (!HTTPS.test(raw) || NOT_PRINTABLE_ASCII.test(raw)) return null;
  try {
    const url = new URL(raw);
    const plain = url.protocol === 'https:' && url.username === '' && url.password === '';
    return plain && url.hostname !== '' ? url : null;
  } catch {
    return null;
  }
}

/** The spans of one block's text, adjacent text merged. */
function parseSpans(source: string): MarkdownSpan[] {
  const spans: MarkdownSpan[] = [];
  let pending = '';
  const flush = (): void => {
    if (pending !== '') spans.push({ kind: 'text', text: pending });
    pending = '';
  };
  // Once a '**' finds no closer, no later one can: the search is not made again.
  let boldCloses = true;
  let at = 0;
  while (at < source.length) {
    const char = source.charAt(at);
    if (char === '*' && source[at + 1] === '*' && boldCloses) {
      const close = source.indexOf('**', at + 2);
      if (close === -1) boldCloses = false;
      const inner = close === -1 ? '' : source.slice(at + 2, close);
      if (inner !== '' && inner.trim() === inner) {
        flush();
        spans.push({ kind: 'bold', text: inner });
        at = close + 2;
        continue;
      }
      pending += '**';
      at += 2;
      continue;
    }
    if (char === '!' && source[at + 1] === '[') {
      const image = linkShapeAt(source, at + 1);
      if (image !== null) {
        pending += source.slice(at, image.end + 1);
        at = image.end + 1;
        continue;
      }
    }
    if (char === '[') {
      const shape = linkShapeAt(source, at);
      if (shape !== null) {
        const label = source.slice(at + 1, shape.close);
        const url = httpsUrl(source.slice(shape.close + 2, shape.end));
        if (url !== null && label.trim() !== '') {
          flush();
          spans.push({ kind: 'link', text: label, url: url.href, host: url.host });
        } else {
          pending += source.slice(at, shape.end + 1);
        }
        at = shape.end + 1;
        continue;
      }
    }
    pending += char;
    at += 1;
  }
  flush();
  return spans;
}

interface Open {
  kind: 'paragraph' | 'bullet';
  lines: string[];
}

const LEVELS = { '#': 1, '##': 2, '###': 3 } as const;

/** Never throws. `source` is a legal document's `bodyMd`; the blocks hold all of its words. */
export function parseMarkdownLite(source: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let open: Open | null = null;
  for (const raw of source.split(LINE_END)) {
    const line = raw.trim();
    const heading = HEADING.exec(line);
    const bullet = BULLET.exec(line);
    if (open !== null && (line === '' || heading !== null || bullet !== null)) {
      blocks.push({ kind: open.kind, spans: parseSpans(open.lines.join(' ')) });
      open = null;
    }
    if (heading !== null) {
      const marks = (heading[1] ?? '#') as keyof typeof LEVELS;
      blocks.push({ kind: 'heading', level: LEVELS[marks], spans: parseSpans(heading[2] ?? '') });
    } else if (bullet !== null) {
      open = { kind: 'bullet', lines: [bullet[1] ?? ''] };
    } else if (line !== '') {
      if (open === null) open = { kind: 'paragraph', lines: [line] };
      else open.lines.push(line);
    }
  }
  if (open !== null) blocks.push({ kind: open.kind, spans: parseSpans(open.lines.join(' ')) });
  return blocks;
}
