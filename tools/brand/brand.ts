// The app icon and the splash (design 07 §7.2, §7.3; S0-147, S0-51). The icon is U3: USJ's "USJ" letters with
// our car on a taupe road, on a white tile. USJ has no vector files, so the letters and the French colour logo
// are SVG redraws of its public images (apps/mobile/assets/brand/src; S0-147 (4)). This script composes U3 for
// each build profile (production as is; staging and e2e with the yellow TEST ribbon; development with the ribbon
// on a grey tile, 07 §7.2 "Build variants") in the five forms Expo takes (iOS light, dark and tinted; the Android
// adaptive foreground and monochrome layers), exports the splash logo, and writes them as PNGs with resvg. The
// committed PNGs are only ever this output: `pnpm test` re-renders them and compares (checkBrand).
// Usage: node tools/brand/brand.ts           (writes the PNGs)
//        node tools/brand/brand.ts --check   (fails if a committed PNG is missing or differs)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { repoRoot } from '../checks/lib/repo.ts';

interface ResvgClass {
  new (
    svg: string,
    options: { fitTo: { mode: 'width'; value: number }; font: { loadSystemFonts: boolean } },
  ): { render(): { asPng(): Buffer } };
}
const { Resvg } = createRequire(import.meta.url)('@resvg/resvg-js') as { Resvg: ResvgClass };

export const BRAND_DIR = 'apps/mobile/assets/brand';
export const PROFILES = ['production', 'test', 'development'] as const;
export const VARIANTS = [
  'ios-light',
  'ios-dark',
  'ios-tinted',
  'android-foreground',
  'android-monochrome',
] as const;
export type Profile = (typeof PROFILES)[number];
export type Variant = (typeof VARIANTS)[number];

const tokens = JSON.parse(
  readFileSync(join(repoRoot, 'packages/design-tokens/tokens.json'), 'utf8'),
) as Record<string, unknown>;

/** A colour token's value (07 §3), following "{a.b.c}" references. */
export function tokenColour(path: string): string {
  let node: unknown = tokens;
  for (const key of path.split('.')) node = (node as Record<string, unknown> | undefined)?.[key];
  const value = (node as { $value?: unknown } | undefined)?.$value;
  if (typeof value !== 'string') throw new Error(`no colour token ${path}`);
  const reference = /^\{(.+)\}$/.exec(value);
  return reference?.[1] === undefined ? value.toUpperCase() : tokenColour(reference[1]);
}

const NAVY = tokenColour('color.ref.usj.blue');
const TAUPE = tokenColour('color.ref.usj.taupe');
const WHITE = tokenColour('color.ref.neutral.100');
const DARK_TILE = tokenColour('color.sys.light.onPrimaryContainer'); // 07 §7.2: dark, the mark on #111A55
const DEV_TILE = tokenColour('color.ref.neutral.90'); // 07 §7.2: development uses a grey background
// iOS tinted: a light mark on black, opaque, because Expo 57 flattens the tinted icon onto white and iOS
// tints by brightness (B04c review round 1)
const TINT_TILE = tokenColour('color.ref.neutral.0');
const RIBBON = tokenColour('color.ext.testMode');
const RIBBON_INK = tokenColour('color.ext.onTestMode');
const RIBBON_EDGE = tokenColour('color.ext.testModeBorder');
// The one drawn colour with no token: U3's burgundy tail-light (07 §7.1, S0-51), as the canvas draws it.
const TAIL = '#AB1D38';
const MONO = '#000000'; // Android draws the monochrome layer's alpha in the theme's colour

/** The tile colour behind the mark in light form, which the Android background layer repeats. */
export const backgroundOf = (profile: Profile): string =>
  profile === 'development' ? DEV_TILE : WHITE;

/** Refuses anything that would not render the same everywhere: a raster image or an outside reference. */
function assertSelfContained(svg: string, name: string): void {
  if (/<image\b/.test(svg)) throw new Error(`${name}: a raster image is not allowed`);
  if (/href="(?!#)/.test(svg)) throw new Error(`${name}: an outside reference is not allowed`);
}

export interface Letters {
  viewBox: [number, number, number, number];
  /** The letter paths, without their fill, which the composition sets. */
  paths: string;
}

/** The "USJ" letters SVG: its viewBox and its paths. */
export function readLetters(svg: string): Letters {
  assertSelfContained(svg, 'the letters');
  const viewBox = /viewBox="([^"]+)"/
    .exec(svg)?.[1]
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  if (viewBox?.length !== 4 || viewBox.some(Number.isNaN)) {
    throw new Error('the letters SVG has no viewBox');
  }
  const paths = [...svg.matchAll(/<path\b[^>]*\/>/g)]
    .map((match) => match[0].replace(/\s+fill="[^"]*"/g, ''))
    .join('');
  if (paths === '') throw new Error('the letters SVG has no self-closing <path/>');
  // This reader keeps self-closing paths and sets their fill; refuse what it would silently misread
  if (/<path\b[^>]*[^/]>/.test(svg))
    throw new Error('the letters SVG has a <path> that is not self-closing');
  if (/<g\b|\btransform\s*=/.test(svg)) {
    throw new Error('the letters SVG has a group or a transform, which this reader does not apply');
  }
  if (/\sstyle\s*=/.test(svg))
    throw new Error('the letters SVG has a style attribute, which would override the ink');
  return { viewBox: viewBox as Letters['viewBox'], paths };
}

const grey = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ];
  const level = Math.round(0.299 * r + 0.587 * g + 0.114 * b)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  return `#${level}${level}${level}`;
};

// A compact hatchback, side view facing right, in a 120 x 48 box (wheel bottoms at y 48): logo-lab's car.
const BODY =
  'M8 39 L6 37.6 Q4.6 36.6 4.6 34.6 V27.6 Q4.6 24.6 6.4 22.6 L18.2 8.4 Q20.6 5.6 25 5.3 L58.6 4.7 Q64.8 4.5 69.4 8.4 L84.4 20 L104.6 23 Q113.8 24.8 115.8 30 L116.4 34.6 Q116.4 39 112.2 39 H105 A11 11 0 0 0 83 39 H35 A11 11 0 0 0 13 39 Z';
const GLASS =
  'M21.4 10 Q22.8 8.4 25.6 8.2 L44.2 7.8 V19.6 H11.6 Z M47.8 7.7 L58.2 7.5 Q63 7.4 66.4 10.4 L76.8 19.6 H47.8 Z';
const MIRROR = 'M75.8 18.6 L80.4 16.8 Q81.8 16.4 81.8 17.8 V20.6 H76.8 Z';
const DOOR = 'M46 21.6 V35.4';
const LAMP = 'M107.4 25.4 L114.2 27.2 Q115.4 27.6 115.2 28.8 L113.8 29 L107 27.2 Z';
const TAIL_LIGHT = 'M4.6 23.2 H8.2 V28.8 H4.4 Z';
const WHEELS = [24, 94];

interface Ink {
  ink: string;
  road: string;
  body: string;
  glass: string;
  rim: string;
  lamp: string;
  tail: string;
  ribbon: string;
  ribbonInk: string;
  ribbonEdge: string;
}

function inkFor(variant: Variant, profile: Profile): Ink {
  const light: Ink = {
    ink: NAVY,
    road: TAUPE,
    body: NAVY,
    glass: backgroundOf(profile),
    rim: TAUPE,
    lamp: TAUPE,
    tail: TAIL,
    ribbon: RIBBON,
    ribbonInk: RIBBON_INK,
    ribbonEdge: RIBBON_EDGE,
  };
  if (variant === 'ios-dark') return { ...light, ink: WHITE, body: WHITE, glass: DARK_TILE };
  if (variant === 'ios-tinted') {
    const keys = Object.keys(light) as (keyof Ink)[];
    const tinted = Object.fromEntries(keys.map((key) => [key, grey(light[key])])) as unknown as Ink;
    return { ...tinted, ink: WHITE, body: WHITE, glass: TINT_TILE };
  }
  return light;
}

/** A number for an SVG attribute, to two decimals (four for a scale). */
const n = (value: number, decimals = 2): string => String(Number(value.toFixed(decimals)));

/** Where U3's parts sit in its 100-unit tile (logo-lab's u3Tile, k = 1). */
function layout(letters: Letters): {
  x: number;
  road: number;
  lettersY: number;
  lh: number;
  car: string;
} {
  const [, , vw, vh] = letters.viewBox;
  const carWidth = 64;
  const carHeight = (carWidth * 48) / 120;
  const lh = (LETTERS_WIDTH * vh) / vw;
  const top = (100 - (carHeight + 6 + lh)) / 2 - 1;
  return {
    x: 50 - LETTERS_WIDTH / 2,
    road: top + carHeight,
    lettersY: top + carHeight + 6,
    lh,
    car: `translate(${n(50 - carWidth / 2)} ${n(top)}) scale(${n(carWidth / 120, 4)})`,
  };
}
const LETTERS_WIDTH = 72;

// The ribbon: a band across the lower right, inside the circle that every Android launcher shape shows.
const RIBBON_AT = 'translate(65 70) rotate(-32)';
const BAND = 'x="-21" y="-6.4" width="42" height="12.8"';
/** "TEST" in block letters, 5 x 7 each, centred on the band's origin. */
function testLetters(): string {
  const s = 1.5;
  const rect = (x: number, y: number, w: number, h: number) =>
    `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/>`;
  const glyphs: Record<'T' | 'E' | 'S', (x: number) => string> = {
    T: (x) => rect(x, 0, 5, s) + rect(x + 2.5 - s / 2, 0, s, 7),
    E: (x) =>
      rect(x, 0, s, 7) + rect(x, 0, 5, s) + rect(x, 3.5 - s / 2, 4.2, s) + rect(x, 7 - s, 5, s),
    S: (x) =>
      rect(x, 0, 5, s) +
      rect(x, 0, s, 3.5 + s / 2) +
      rect(x, 3.5 - s / 2, 5, s) +
      rect(x + 5 - s, 3.5 - s / 2, s, 3.5 + s / 2) +
      rect(x, 7 - s, 5, s),
  };
  const advance = 6.6;
  const width = 3 * advance + 5;
  return (['T', 'E', 'S', 'T'] as const)
    .map((letter, i) => glyphs[letter](-width / 2 + i * advance))
    .join('')
    .replace(/<rect /g, '<rect transform="translate(0 -3.5)" ');
}

/** U3 in its 100-unit tile, without the tile itself. */
function mark(letters: Letters, c: Ink, ribbon: boolean): string {
  const at = layout(letters);
  const wheel = (cx: number) =>
    `<circle cx="${n(cx)}" cy="39" r="10.4" fill="${c.glass}"/><circle cx="${n(cx)}" cy="39" r="8.8" fill="${c.body}"/><circle cx="${n(cx)}" cy="39" r="4.6" fill="${c.rim}"/><circle cx="${n(cx)}" cy="39" r="1.5" fill="${c.body}"/>`;
  const car = `<g transform="${at.car}"><path d="${BODY}" fill="${c.body}"/><path d="${GLASS}" fill="${c.glass}"/><path d="${MIRROR}" fill="${c.body}"/><path d="${DOOR}" stroke="${c.glass}" stroke-width="1.1" stroke-linecap="round"/><path d="${LAMP}" fill="${c.lamp}"/><path d="${TAIL_LIGHT}" fill="${c.tail}"/>${WHEELS.map(wheel).join('')}</g>`;
  const band = ribbon
    ? `<g transform="${RIBBON_AT}"><rect ${BAND} rx="1.2" fill="${c.ribbon}" stroke="${c.ribbonEdge}" stroke-width="0.8"/><g fill="${c.ribbonInk}">${testLetters()}</g></g>`
    : '';
  const lettersBox = `x="${n(at.x)}" y="${n(at.lettersY)}" width="${n(LETTERS_WIDTH)}" height="${n(at.lh)}"`;
  return `<rect x="${n(at.x)}" y="${n(at.road)}" width="${n(LETTERS_WIDTH)}" height="3" fill="${c.road}"/><svg ${lettersBox} viewBox="${letters.viewBox.join(' ')}"><g fill="${c.ink}">${letters.paths}</g></svg>${car}${band}`;
}

/** The monochrome mark: one colour, with the windows, the wheel gaps, the lamp, the ribbon's letters and a gap
 * around the ribbon cut out (so the band never merges with the letters under it). */
function monoMark(letters: Letters, ribbon: boolean): string {
  const solid = Object.fromEntries(
    (Object.keys(inkFor('ios-light', 'production')) as (keyof Ink)[]).map((key) => [key, MONO]),
  ) as unknown as Ink;
  const wheelGap = (cx: number) =>
    `<circle cx="${n(cx)}" cy="39" r="10.4" fill="#000000"/><circle cx="${n(cx)}" cy="39" r="8.8" fill="#FFFFFF"/>`;
  const cut = `<rect width="100" height="100" fill="#FFFFFF"/><g transform="${layout(letters).car}"><path d="${GLASS}" fill="#000000"/><path d="${MIRROR}" fill="#FFFFFF"/><path d="${DOOR}" stroke="#000000" stroke-width="1.1" stroke-linecap="round"/><path d="${LAMP}" fill="#000000"/>${WHEELS.map(wheelGap).join('')}</g>${ribbon ? `<g transform="${RIBBON_AT}"><rect ${BAND} rx="1.2" fill="none" stroke="#000000" stroke-width="2"/><g fill="#000000">${testLetters()}</g></g>` : ''}`;
  return `<defs><mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">${cut}</mask></defs><g mask="url(#cut)">${mark(letters, solid, ribbon)}</g>`;
}

/** One form of the icon for one build profile, as an SVG document. */
export function iconSvg(variant: Variant, profile: Profile, letters: Letters): string {
  const ribbon = profile !== 'production';
  const label = `CoUSJ app icon${ribbon ? ', test build' : ''}`;
  const open = (viewBox: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${label}">`;
  if (variant === 'android-foreground' || variant === 'android-monochrome') {
    const inner =
      variant === 'android-monochrome'
        ? monoMark(letters, ribbon)
        : mark(letters, inkFor(variant, profile), ribbon);
    // 108 dp canvas; the 100-unit tile scaled by 0.72, so the mark is about 52 dp wide (07 §7.2: between 48 and
    // 66 dp) and every pixel stays inside the centred 66 dp circle (B04c review round 1)
    return `${open('0 0 108 108')}<g transform="translate(18 18) scale(0.72)">${inner}</g></svg>`;
  }
  const c = inkFor(variant, profile);
  const fill = {
    'ios-light': backgroundOf(profile),
    'ios-dark': DARK_TILE,
    'ios-tinted': TINT_TILE,
  }[variant];
  const tile = `<rect width="100" height="100" fill="${fill}"/>`;
  return `${open('0 0 100 100')}${tile}${mark(letters, c, ribbon)}</svg>`;
}

/** An SVG rendered to a PNG `width` pixels wide, with no system font (nothing here is live text). */
export function render(svg: string, width: number): Buffer {
  return new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: false },
  })
    .render()
    .asPng();
}

export interface Image {
  width: number;
  height: number;
  pixels: Uint8Array;
  /** The chunk types in file order (resvg writes IHDR, IDAT and IEND only). */
  chunks: string[];
}

/** Reads an 8-bit RGBA, non-interlaced PNG (what resvg writes) into its pixels. */
export function decodePng(png: Buffer): Image {
  if (!png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    throw new Error('not a PNG file');
  }
  let width = 0;
  let height = 0;
  const data: Buffer[] = [];
  const chunks: string[] = [];
  for (let at = 8; at + 8 <= png.length;) {
    const length = png.readUInt32BE(at);
    const type = png.toString('ascii', at + 4, at + 8);
    const body = png.subarray(at + 8, at + 8 + length);
    chunks.push(type);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[9] !== 6 || body[12] !== 0) {
        throw new Error('only 8-bit RGBA, non-interlaced PNG files are read');
      }
    } else if (type === 'IDAT') {
      data.push(body);
    }
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const src = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const stride = width * 4;
  const pixels = new Uint8Array(stride * height);
  const out = new DataView(pixels.buffer);
  for (let y = 0; y < height; y++) {
    const from = y * (stride + 1) + 1;
    const row = y * stride;
    const left = (i: number): number => (i >= 4 ? out.getUint8(row + i - 4) : 0);
    const up = (i: number): number => (y > 0 ? out.getUint8(row - stride + i) : 0);
    const upLeft = (i: number): number =>
      y > 0 && i >= 4 ? out.getUint8(row - stride + i - 4) : 0;
    const paeth = (i: number): number => {
      const [a, b, c] = [left(i), up(i), upLeft(i)];
      const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
      return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    };
    // the five row filters: None, Sub, Up, Average, Paeth
    const predict = [() => 0, left, up, (i: number) => (left(i) + up(i)) >> 1, paeth][
      src.getUint8(from - 1)
    ];
    if (predict === undefined)
      throw new Error(`unknown PNG row filter ${String(src.getUint8(from - 1))}`);
    for (let i = 0; i < stride; i++)
      out.setUint8(row + i, (src.getUint8(from + i) + predict(i)) & 0xff);
  }
  return { width, height, pixels, chunks };
}

/** Every file the generator makes, repo-relative to BRAND_DIR, rendered now. */
export function brandFiles(): { path: string; png: Buffer }[] {
  const source = (name: string) => readFileSync(join(repoRoot, BRAND_DIR, 'src', name), 'utf8');
  const letters = readLetters(source('usj-letters.svg'));
  const logo = source('usj-logo-fr-colour.svg');
  assertSelfContained(logo, 'the French logo');
  return [
    ...PROFILES.flatMap((profile) =>
      VARIANTS.map((variant) => ({
        path: `icon/${profile}/${variant}.png`,
        png: render(iconSvg(variant, profile, letters), 1024),
      })),
    ),
    // 07 §7.3: at least 720 px wide, 1024 ideally; the white around it is the clear space
    { path: 'splash-usj.png', png: render(logo, 1024) },
  ];
}

/** The committed PNGs against a fresh render: same size, every channel within 2 (the renderer's rounding). */
export function checkBrand(dir: string = join(repoRoot, BRAND_DIR)): string[] {
  const problems: string[] = [];
  for (const file of brandFiles()) {
    const path = join(dir, file.path);
    if (!existsSync(path)) {
      problems.push(`${file.path} is missing: run pnpm brand:build`);
      continue;
    }
    const want = decodePng(file.png);
    const wanted = new DataView(want.pixels.buffer);
    const got = decodePng(readFileSync(path));
    const extra = got.chunks.filter((type) => !['IHDR', 'IDAT', 'IEND'].includes(type));
    if (extra.length > 0) {
      problems.push(
        `${file.path} carries chunks the generator never writes (${extra.join(', ')}): run pnpm brand:build`,
      );
      continue;
    }
    const same =
      got.width === want.width &&
      got.height === want.height &&
      got.pixels.every((value, i) => Math.abs(value - wanted.getUint8(i)) <= 2);
    if (!same)
      problems.push(`${file.path} differs from the generator output: run pnpm brand:build`);
  }
  return problems.sort();
}

/* v8 ignore next -- @preserve */
function main(): void {
  if (process.argv.includes('--check')) {
    const problems = checkBrand();
    for (const problem of problems) console.error(`brand: ${problem}`);
    process.exitCode = problems.length > 0 ? 1 : 0;
    if (problems.length === 0)
      console.log('brand: OK (the icons and the splash are the generator output)');
    return;
  }
  for (const file of brandFiles()) {
    const path = join(repoRoot, BRAND_DIR, file.path);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, file.png);
    console.log(`brand: wrote ${BRAND_DIR}/${file.path}`);
  }
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
