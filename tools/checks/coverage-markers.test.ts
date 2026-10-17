// The coverage floor counts the logic (design 09 §4.12: "a floor, not a target to game"). Only a launcher
// may be left out of it: a `main()` function or an `if (import.meta.main)` block, which CI and `pnpm verify`
// run for real on every pull request. It carries exactly MARKER on the line above; any other coverage-ignore
// comment in tools/ fails here (B02c).
import { describe, expect, it } from 'vitest';
import { read, walk } from './lib/repo.ts';

const MARKER = '/* v8 ignore next -- @preserve */';
const LAUNCHER = /^(?:async function main\(|function main\(|if \(import\.meta\.main\))/;
const IGNORE = /\b(?:v8|c8|istanbul)\s+ignore\b/;

/** Each coverage-ignore comment of a source file that does not sit right above a launcher. */
function strayMarkers(path: string, text: string): string[] {
  const lines = text.split(/\r?\n/);
  return lines.flatMap((line, index) =>
    IGNORE.test(line) && !(line.trim() === MARKER && LAUNCHER.test(lines[index + 1] ?? ''))
      ? [`${path}:${String(index + 1)}: ${line.trim()}`]
      : [],
  );
}

describe('coverage-ignore markers (design 09 §4.12)', () => {
  it('accepts the marker above a launcher only', () => {
    const ok = `${MARKER}\nfunction main(): void {}\n${MARKER}\nif (import.meta.main) main();\n`;
    expect(strayMarkers('a.ts', ok)).toEqual([]);
    expect(strayMarkers('a.ts', `${MARKER}\nexport function logic(): void {}\n`)).toEqual([
      `a.ts:1: ${MARKER}`,
    ]);
    expect(strayMarkers('a.ts', '/* istanbul ignore next */\nfunction main(): void {}\n')).toEqual([
      'a.ts:1: /* istanbul ignore next */',
    ]);
    expect(strayMarkers('a.ts', '/* v8 ignore start */\nif (import.meta.main) {}\n')).toEqual([
      'a.ts:1: /* v8 ignore start */',
    ]);
  });

  it('finds no other coverage-ignore comment in the sources of tools/', () => {
    const sources = walk('tools').filter(
      (path) => path.endsWith('.ts') && !path.endsWith('.test.ts'),
    );
    expect(sources.length).toBeGreaterThan(10);
    expect(sources.flatMap((path) => strayMarkers(path, read(path)))).toEqual([]);
  });
});
