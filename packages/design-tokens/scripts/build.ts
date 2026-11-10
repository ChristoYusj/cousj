// `pnpm tokens:build` and `pnpm tokens:check` (design 07 §3.1): tokens.json becomes the three committed
// files of dist/: tokens.ts for the app (07 §11.1), tokens.css for the console (07 §10) and map-colors.json
// for the map style build (07 §6.2). `--check` writes nothing and fails when dist/ differs from a fresh
// build or holds anything else. No dependency; plain `node` runs it (Node 24 type stripping). The output
// has LF line endings and no date, so two builds are the same bytes on Windows and on Linux.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** tokens.json, or a group of it (DTCG shape: a token is a group that holds a `$value`). */
export type TokenTree = Record<string, unknown>;
/** The files of dist/, by name. */
export type Outputs = Record<'tokens.ts' | 'tokens.css' | 'map-colors.json', string>;

const REFERENCE = /^\{(.+)\}$/;
// `px` means dp in the app (07 §3.1); the app's animation calls take milliseconds as numbers.
const UNIT = /^-?\d+(?:\.\d+)?(?:px|ms)$/;
// Where the app expects a number: a DTCG dimension is a number of px and a duration a number of ms, and
// so are the lengths inside a typography or a shadow value.
const UNITS: Record<string, string> = { dimension: 'px', duration: 'ms' };
const LENGTHS = ['fontSize', 'lineHeight', 'letterSpacing', 'offsetX', 'offsetY', 'blur', 'spread'];
const GENERATED =
  'Generated from tokens.json by scripts/build.ts. Do not edit: run `pnpm tokens:build`.';

export function isGroup(node: unknown): node is TokenTree {
  return typeof node === 'object' && node !== null && !Array.isArray(node);
}

function tokenAt(tokens: TokenTree, path: string): TokenTree {
  let node: unknown = tokens;
  for (const part of path.split('.')) {
    if (!isGroup(node) || !Object.hasOwn(node, part)) throw new Error(`unknown token: ${path}`);
    node = node[part];
  }
  if (!isGroup(node) || !('$value' in node)) throw new Error(`not a token: ${path}`);
  return node;
}

/** A token's value with every "{a.b.c}" reference followed, inside a composite value too. */
export function resolved(tokens: TokenTree, path: string, trail: readonly string[] = []): unknown {
  if (trail.includes(path)) throw new Error(`reference cycle at ${path}`);
  const follow = (value: unknown): unknown => {
    if (typeof value === 'string') {
      const reference = REFERENCE.exec(value)?.[1];
      return reference === undefined ? value : resolved(tokens, reference, [...trail, path]);
    }
    if (Array.isArray(value)) return value.map(follow);
    if (isGroup(value)) {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, follow(item)]));
    }
    return value;
  };
  return follow(tokenAt(tokens, path)['$value']);
}

/**
 * A resolved value as the app takes it: `px` and `ms` values are numbers. `type` is the token's `$type`:
 * a dimension, a duration or a length inside a typography or shadow value in any other spelling ("0",
 * "16PX", "0.1s", "1.5") throws and names the token, because the app would get a string where it expects
 * a number.
 */
function plain(value: unknown, path: string, type?: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => plain(item, path, type));
  if (isGroup(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        plain(item, `${path}.${key}`, LENGTHS.includes(key) ? 'dimension' : undefined),
      ]),
    );
  }
  const unit = typeof type === 'string' && Object.hasOwn(UNITS, type) ? UNITS[type] : undefined;
  const number = typeof value === 'string' && UNIT.test(value);
  if (unit !== undefined && !(number && value.endsWith(unit))) {
    throw new Error(`${path}: ${JSON.stringify(value)} is not a number of ${unit}`);
  }
  return number ? Number.parseFloat(value) : value;
}

/**
 * A typography token as a React Native text style. It names no font family: app text is in the phone's
 * own face, which React Native gives when none is set, and the brand face gets its family name where the
 * app embeds it (07 §3.3). The weight is a string, as React Native Paper types it.
 */
function textStyle(tokens: TokenTree, path: string): TokenTree {
  const value = plain(resolved(tokens, path), path);
  if (!isGroup(value)) throw new Error(`not a typography token: ${path}`);
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== 'fontFamily')
      .map(([key, item]) => [
        key,
        key === 'fontWeight' && typeof item === 'number' ? String(item) : item,
      ]),
  );
}

/** The `$extensions.cousj` values of a token and of the token it refers to; the token's own win. */
function extensions(tokens: TokenTree, path: string): TokenTree {
  const token = tokenAt(tokens, path);
  const value = token['$value'];
  const reference = typeof value === 'string' ? REFERENCE.exec(value)?.[1] : undefined;
  const all = token['$extensions'];
  const own = isGroup(all) ? all['cousj'] : undefined;
  return {
    ...(reference === undefined ? {} : extensions(tokens, reference)),
    ...(isGroup(own) ? own : {}),
  };
}

// What AppText applies beside a role's style (07 §3.3): the iOS text style that scales it, and tabular
// figures. `mockupTracking` is for the mock-ups only, so it is not listed.
const ROLE_EXTENSIONS = ['dynamicTypeRamp', 'fontVariant'];

/** A text role's style on one platform, with the role extensions it or its style carries. */
function roleStyle(tokens: TokenTree, path: string): TokenTree {
  const style = textStyle(tokens, path);
  const extra = extensions(tokens, path);
  for (const key of ROLE_EXTENSIONS) if (key in extra) style[key] = extra[key];
  return style;
}

/** A group of tokens.json as plain values: `leaf` gives each token's value; no DTCG field is kept. */
function group(tokens: TokenTree, path: string, leaf: (path: string) => unknown): TokenTree {
  let node: unknown = tokens;
  for (const part of path.split('.')) node = isGroup(node) ? node[part] : undefined;
  if (!isGroup(node)) throw new Error(`unknown group: ${path}`);
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => !key.startsWith('$'))
      .map(([key, child]) => {
        const at = `${path}.${key}`;
        return [key, isGroup(child) && '$value' in child ? leaf(at) : group(tokens, at, leaf)];
      }),
  );
}

// 07 §3.3, "How code uses them": in Paper's fonts on iOS, each MD3 key takes the iOS style of the role
// that uses it (headlineSmall is the large title since S0-62; labelMedium is the chip's). The six keys
// no role uses (the two larger headlines, the displays, labelSmall) take the style of the same rank,
// which the design marks as inferred: nothing in iOS is larger than Large Title, and labelSmall is 11
// like Caption 2. Spike S-UI-1 checks them.
const PAPER_IOS: Record<string, string> = {
  displayLarge: 'font.ios.largeTitle',
  displayMedium: 'font.ios.largeTitle',
  displaySmall: 'font.ios.largeTitle',
  headlineLarge: 'font.ios.largeTitle',
  headlineMedium: 'font.ios.largeTitle',
  headlineSmall: 'font.iosEmphasized.largeTitle',
  titleLarge: 'font.ios.headline',
  titleMedium: 'font.ios.headline',
  titleSmall: 'font.iosEmphasized.subhead',
  bodyLarge: 'font.ios.body',
  bodyMedium: 'font.ios.subhead',
  bodySmall: 'font.ios.caption1',
  labelLarge: 'font.ios.headline',
  labelMedium: 'font.iosEmphasized.caption1',
  labelSmall: 'font.ios.caption2',
};

// 07 §10: the console's shadcn variables, each with the token it takes its value from.
const CONSOLE: [string, string][] = [
  ['--background', 'color.sys.light.surface'],
  ['--foreground', 'color.sys.light.onSurface'],
  ['--card', 'white'],
  ['--card-foreground', 'color.sys.light.onSurface'],
  ['--popover', 'white'],
  ['--popover-foreground', 'color.sys.light.onSurface'],
  ['--primary', 'color.sys.light.primary'],
  ['--primary-foreground', 'color.sys.light.onPrimary'],
  ['--secondary', 'color.sys.light.secondaryContainer'],
  ['--secondary-foreground', 'color.sys.light.onSecondaryContainer'],
  ['--muted', 'color.sys.light.surfaceVariant'],
  ['--muted-foreground', 'color.sys.light.onSurfaceVariant'],
  ['--accent', 'color.sys.light.primaryContainer'],
  ['--accent-foreground', 'color.sys.light.onPrimaryContainer'],
  ['--destructive', 'color.sys.light.error'],
  ['--border', 'color.sys.light.outlineVariant'],
  ['--input', 'color.sys.light.outline'],
  ['--ring', 'color.sys.light.primary'],
  ['--radius', 'radius.md'],
  ['--chart-1', 'color.sys.light.primary'],
  ['--chart-2', 'color.sys.light.tertiary'],
  ['--chart-3', 'color.sys.light.secondary'],
  ['--chart-4', 'color.ext.warning'],
  ['--chart-5', 'color.map.myLocation'],
];

/**
 * The three files of dist/ for a tokens.json; it throws on a reference that does not resolve and on a
 * dimension or a duration it cannot give the app as a number.
 */
export function buildOutputs(tokens: TokenTree): Outputs {
  const value = (path: string): unknown =>
    plain(resolved(tokens, path), path, tokenAt(tokens, path)['$type']);
  const style = (path: string): TokenTree => textStyle(tokens, path);
  const map = group(tokens, 'color.map', value);
  const android = group(tokens, 'font.md3', style);

  const app = {
    color: {
      // The 33 keys of Paper's MD3Colors, flat: v1 has the light scheme only (07 §3.9).
      sys: group(tokens, 'color.sys.light', value),
      ext: group(tokens, 'color.ext', value),
      map,
    },
    font: {
      paper: {
        android,
        ios: Object.fromEntries(
          Object.keys(android).map((key) => {
            const ios = PAPER_IOS[key];
            if (ios === undefined) throw new Error(`no iOS style for font.md3.${key}`);
            return [key, style(ios)];
          }),
        ),
      },
      role: group(tokens, 'font.role', (path) => roleStyle(tokens, path)),
      brand: group(tokens, 'font.brand', style),
    },
    space: group(tokens, 'space', value),
    layout: group(tokens, 'layout', value),
    size: group(tokens, 'size', value),
    radius: group(tokens, 'radius', value),
    elevation: group(tokens, 'elevation', value),
    motion: group(tokens, 'motion', value),
  };

  const variables = CONSOLE.map(([variable, path]) => {
    const css = path === 'white' ? '#FFFFFF' : resolved(tokens, path);
    if (typeof css !== 'string') throw new Error(`not a CSS value: ${path}`);
    return `  ${variable}: ${css};`;
  });

  // The base style's colours apart from our overlay colours on it (07 §3.2.4).
  const { base, ...overlay } = map;

  return {
    'tokens.ts': `// ${GENERATED}\nexport const tokens = ${JSON.stringify(app, null, 2)} as const;\n`,
    'tokens.css': `/* ${GENERATED} */\n:root {\n${variables.join('\n')}\n}\n`,
    'map-colors.json': `${JSON.stringify({ overlay, base }, null, 2)}\n`,
  };
}

/**
 * The files of `dir` that are missing or differ, byte for byte, from `outputs`, then every other entry of
 * `dir` in name order: the folder holds what the generator writes and nothing else.
 */
export function drift(dir: string, outputs: Outputs): string[] {
  const changed = Object.entries(outputs)
    .filter(([name, text]) => {
      const path = join(dir, name);
      return !existsSync(path) || !readFileSync(path).equals(Buffer.from(text));
    })
    .map(([name]) => name);
  const others = existsSync(dir)
    ? readdirSync(dir)
        .filter((name) => !Object.hasOwn(outputs, name))
        .sort()
    : [];
  return [...changed, ...others];
}

function main(): void {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const dist = join(root, 'dist');
  const outputs = buildOutputs(
    JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8')) as TokenTree,
  );
  if (process.argv.includes('--check')) {
    const changed = drift(dist, outputs);
    for (const name of changed) {
      console.error(
        Object.hasOwn(outputs, name)
          ? `tokens: packages/design-tokens/dist/${name} differs from a fresh build: run pnpm tokens:build`
          : `tokens: packages/design-tokens/dist/${name} is not a file the generator writes: remove it`,
      );
    }
    if (changed.length === 0) console.log('tokens: OK (dist/ is what tokens.json builds)');
    process.exitCode = changed.length > 0 ? 1 : 0;
    return;
  }
  mkdirSync(dist, { recursive: true });
  for (const [name, text] of Object.entries(outputs)) {
    writeFileSync(join(dist, name), text);
    console.log(`tokens: wrote packages/design-tokens/dist/${name}`);
  }
}

if (import.meta.main) main();
