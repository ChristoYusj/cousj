import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { introspect } from '../checks/cleartext-guard.ts';
import { repoRoot } from '../checks/lib/repo.ts';
import {
  BRAND_DIR,
  PROFILES,
  VARIANTS,
  backgroundOf,
  brandFiles,
  checkBrand,
  decodePng,
  iconSvg,
  readLetters,
  render,
  tokenColour,
} from './brand.ts';

const LETTERS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 70"><title>USJ</title>
<path fill="#212D6A" fill-rule="evenodd" d="M0 0H50V70H0Z"/><path fill="#212D6A" d="M60 0H150V70H60Z"/></svg>`;

const fills = (svg: string): Set<string> =>
  new Set(
    [...svg.matchAll(/(?:fill|stroke|flood-color)="(#[0-9A-Fa-f]{6})"/g)].map((m) =>
      (m[1] ?? '').toUpperCase(),
    ),
  );

describe('readLetters: the "USJ" letters redrawn as SVG (07 §7.2, S0-147 (4))', () => {
  it('keeps the viewBox and the paths, with the fill left to the composition', () => {
    const letters = readLetters(LETTERS);
    expect(letters.viewBox).toEqual([0, 0, 150, 70]);
    expect(letters.paths).toContain('fill-rule="evenodd"');
    expect(letters.paths).not.toContain('#212D6A');
    expect(letters.paths.match(/<path /g)).toHaveLength(2);
  });

  it('refuses a file with no viewBox, a raster image or an outside reference', () => {
    expect(() => readLetters('<svg><path d="M0 0"/></svg>')).toThrow(/viewBox/);
    expect(() => readLetters(LETTERS.replace('<title>', '<image href="a.png"/><title>'))).toThrow(
      /raster|outside/,
    );
    expect(() =>
      readLetters(LETTERS.replace('<title>', '<use href="http://x/y.svg#a"/><title>')),
    ).toThrow(/outside/);
  });
});

describe('iconSvg: U3, the USJ letters with our car on a taupe road (07 §7.1, §7.2)', () => {
  const letters = readLetters(LETTERS);

  it('production light: a white tile, navy letters and car, the taupe road, the burgundy tail-light, no ribbon', () => {
    const svg = iconSvg('ios-light', 'production', letters);
    expect(svg).toMatch(/<rect width="100" height="100" fill="#FFFFFF"\/>/);
    expect(fills(svg)).toEqual(new Set(['#FFFFFF', '#232C69', '#A49382', '#AB1D38']));
  });

  it('test builds carry the yellow TEST ribbon; development also turns the tile grey (07 §7.2 build variants)', () => {
    const test = iconSvg('ios-light', 'test', letters);
    expect(test).toContain('#FFD75E');
    expect(test).toContain('aria-label="CoUSJ app icon, test build"');
    const dev = iconSvg('ios-light', 'development', letters);
    expect(dev).toMatch(/<rect width="100" height="100" fill="#E3E1EC"\/>/);
    expect(dev).toContain('#FFD75E');
  });

  it('dark: the mark in white on the dark navy tile #111A55', () => {
    const svg = iconSvg('ios-dark', 'production', letters);
    expect(svg).toMatch(/<rect width="100" height="100" fill="#111A55"\/>/);
    expect(fills(svg)).toContain('#FFFFFF');
    expect(fills(svg)).not.toContain('#232C69');
  });

  it('tinted: a light grey mark on an opaque black tile, every colour a grey (review round 1: Expo flattens onto white)', () => {
    const svg = iconSvg('ios-tinted', 'test', letters);
    expect(svg).toMatch(/<rect width="100" height="100" fill="#000000"\/>/);
    expect(fills(svg)).toContain('#FFFFFF');
    for (const colour of fills(svg)) {
      expect(colour.slice(1, 3), colour).toBe(colour.slice(3, 5));
      expect(colour.slice(3, 5), colour).toBe(colour.slice(5, 7));
    }
  });

  it('Android foreground: the mark alone, scaled to at least 48 dp inside the 66 dp safe zone of the 108 dp canvas (review round 1)', () => {
    const svg = iconSvg('android-foreground', 'production', letters);
    expect(svg).toContain('viewBox="0 0 108 108"');
    expect(svg).toContain('transform="translate(18 18) scale(0.72)"');
    expect(svg).not.toMatch(/<rect width="100" height="100"/);
  });

  it('Android monochrome: one colour only, the car windows cut out', () => {
    const svg = iconSvg('android-monochrome', 'test', letters);
    expect(fills(svg)).toEqual(new Set(['#000000', '#FFFFFF']));
    expect(svg).toContain('<mask');
  });
});

describe('decodePng and render', () => {
  it('reads back what resvg writes', () => {
    const png = render(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 2"><rect width="2" height="2" fill="#232C69"/></svg>',
      8,
    );
    const image = decodePng(png);
    expect([image.width, image.height]).toEqual([8, 4]);
    expect([...image.pixels.slice(0, 4)]).toEqual([0x23, 0x2c, 0x69, 255]);
    expect(image.pixels[(1 * 8 + 7) * 4 + 3]).toBe(0); // row 1, column 7: the empty right half
  });

  it('refuses a file that is not an 8-bit RGBA PNG', () => {
    expect(() => decodePng(Buffer.from('not a png'))).toThrow(/PNG/);
    const png = render('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>', 1);
    const grey = Buffer.from(png);
    grey[25] = 0; // IHDR colour type: greyscale
    expect(() => decodePng(grey)).toThrow(/RGBA/);
  });
});

/** A PNG whose rows are all written with one filter type (a re-encoder may pick any of the five). */
function encodePng(rows: number[][], filter: number): Buffer {
  const width = (rows[0] ?? []).length / 4;
  const bytes: number[] = [];
  rows.forEach((row, y) => {
    bytes.push(filter);
    row.forEach((value, i) => {
      const left = i >= 4 ? (row[i - 4] ?? 0) : 0;
      const up = y > 0 ? (rows[y - 1]?.[i] ?? 0) : 0;
      const upLeft = y > 0 && i >= 4 ? (rows[y - 1]?.[i - 4] ?? 0) : 0;
      const p = left + up - upLeft;
      const paeth =
        Math.abs(p - left) <= Math.abs(p - up) && Math.abs(p - left) <= Math.abs(p - upLeft)
          ? left
          : Math.abs(p - up) <= Math.abs(p - upLeft)
            ? up
            : upLeft;
      const predictor = [0, left, up, (left + up) >> 1, paeth][filter] ?? 0;
      bytes.push((value - predictor) & 0xff);
    });
  });
  const chunk = (type: string, body: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length, 0);
    head.write(type, 4, 'ascii');
    return Buffer.concat([head, body, Buffer.alloc(4)]); // the reader does not check the CRC
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(rows.length, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.from(bytes))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

describe('decodePng: the five PNG row filters, so a re-encoded file is still compared', () => {
  const rows = [
    [10, 20, 30, 255, 200, 150, 60, 128],
    [70, 80, 90, 255, 5, 250, 120, 0],
    [255, 0, 255, 255, 30, 40, 50, 60],
    // Paeth picks the upper-left neighbour here: left 10, up 20, upper-left 15
    [15, 0, 0, 255, 20, 0, 0, 255],
    [10, 0, 0, 255, 99, 0, 0, 255],
  ];

  it('undoes None, Sub, Up, Average and Paeth', () => {
    for (const filter of [0, 1, 2, 3, 4]) {
      expect([...decodePng(encodePng(rows, filter)).pixels], `filter ${String(filter)}`).toEqual(
        rows.flat(),
      );
    }
  });

  it('refuses an unknown filter', () => {
    expect(() => decodePng(encodePng(rows, 5))).toThrow(/filter 5/);
  });
});

describe('tokenColour and the tiles: the icon colours come from packages/design-tokens (07 §3)', () => {
  it('reads a value and follows a reference', () => {
    expect(tokenColour('color.ext.testMode')).toBe('#FFD75E');
    expect(tokenColour('color.ext.iconTile')).toBe('#FFFFFF');
    expect(() => tokenColour('color.ref.nothing')).toThrow(/no colour token/);
  });

  it('puts the development icon on neutral 90 and the others on neutral 100', () => {
    expect(backgroundOf('development')).toBe(tokenColour('color.ref.neutral.90'));
    expect(backgroundOf('test')).toBe(tokenColour('color.ref.neutral.100'));
    expect(backgroundOf('production')).toBe('#FFFFFF');
  });

  it('refuses a transform or a style written with spaces around "=" (review round 2, Codex)', () => {
    expect(() =>
      readLetters(
        '<svg viewBox="0 0 100 100" transform = "scale(2)"><path d="M0 0H10V10Z"/></svg>',
      ),
    ).toThrow(/group or a transform/);
    expect(() =>
      readLetters(
        '<svg viewBox="0 0 100 100"><path style = "fill:#FF0000" d="M0 0H10V10Z"/></svg>',
      ),
    ).toThrow(/style/);
  });

  it('refuses letters it would misread: a closing tag, a group or transform, a style fill (review round 1)', () => {
    expect(() =>
      readLetters('<svg viewBox="0 0 1 1"><path d="M0 0"/><path d="M1 1"></path></svg>'),
    ).toThrow(/not self-closing/);
    expect(() =>
      readLetters('<svg viewBox="0 0 1 1"><g transform="scale(2)"><path d="M0 0"/></g></svg>'),
    ).toThrow(/group or a transform/);
    expect(() =>
      readLetters('<svg viewBox="0 0 1 1"><path style="fill:#000000" d="M0 0"/></svg>'),
    ).toThrow(/style/);
  });

  it('ties the Android background colour in app.config.ts to the tile the generator draws (review round 1)', () => {
    for (const [env, profile] of [
      ['production', 'production'],
      ['development', 'development'],
    ] as const) {
      const config = introspect(env) as {
        android?: { adaptiveIcon?: { backgroundColor?: string } };
      };
      expect(config.android?.adaptiveIcon?.backgroundColor, env).toBe(backgroundOf(profile));
    }
  }, 180_000);

  it('refuses letters with no self-closing path', () => {
    expect(() => readLetters('<svg viewBox="0 0 1 1"><path d="M0 0"></path></svg>')).toThrow(
      /no self-closing/,
    );
  });
});

describe('the rendered icons and splash, from the letters and the logo in apps/mobile/assets/brand/src', () => {
  const files = brandFiles();
  const image = (path: string) => {
    const file = files.find((candidate) => candidate.path === path);
    if (file === undefined) throw new Error(`no ${path}`);
    return decodePng(file.png);
  };
  const alphaAt = (img: ReturnType<typeof decodePng>, x: number, y: number) =>
    img.pixels[(y * img.width + x) * 4 + 3];

  it('makes every variant for every build profile, plus the splash', () => {
    expect(files.map((file) => file.path).sort()).toEqual(
      [
        ...PROFILES.flatMap((profile) =>
          VARIANTS.map((variant) => `icon/${profile}/${variant}.png`),
        ),
        'splash-usj.png',
      ].sort(),
    );
  });

  it('draws 1024 px icons; the iOS icons are fully opaque (tinted too, review round 1), the Android layers transparent around the mark', () => {
    for (const profile of PROFILES) {
      for (const variant of VARIANTS) {
        const img = image(`icon/${profile}/${variant}.png`);
        expect([img.width, img.height], `${profile} ${variant}`).toEqual([1024, 1024]);
        const opaque = variant.startsWith('ios-');
        expect(alphaAt(img, 0, 0), `${profile} ${variant}`).toBe(opaque ? 255 : 0);
        if (opaque) {
          let translucent = 0;
          for (let at = 3; at < img.pixels.length; at += 4)
            if (img.pixels[at] !== 255) translucent++;
          expect(translucent).toBe(0);
        }
      }
    }
  }, 120_000);

  it('keeps every Android layer pixel inside the 66 dp circle that every launcher shape shows', () => {
    const radius = (33 / 108) * 1024;
    for (const profile of PROFILES) {
      for (const variant of ['android-foreground', 'android-monochrome'] as const) {
        const img = image(`icon/${profile}/${variant}.png`);
        let outside = 0;
        for (let y = 0; y < 1024; y++) {
          for (let x = 0; x < 1024; x++) {
            if (
              (alphaAt(img, x, y) ?? 0) > 0 &&
              Math.hypot(x + 0.5 - 512, y + 0.5 - 512) > radius + 1
            )
              outside++;
          }
        }
        expect(outside, `${profile} ${variant}`).toBe(0);
      }
    }
  }, 120_000);

  it('keeps the Android mark at least 48 dp wide (07 §7.2: the logo between 48 and 66 dp; review round 1)', () => {
    const img = image('icon/production/android-foreground.png');
    let [left, right] = [1024, 0];
    for (let y = 0; y < 1024; y++) {
      for (let x = 0; x < 1024; x++) {
        if ((alphaAt(img, x, y) ?? 0) > 0) [left, right] = [Math.min(left, x), Math.max(right, x)];
      }
    }
    expect(((right - left + 1) / 1024) * 108).toBeGreaterThanOrEqual(48);
  }, 120_000);

  it('keeps the TEST band apart from the letters in the monochrome layer (review round 1)', () => {
    // 4-connected opaque shapes of at least 50 px: the band must add a shape, not swallow the S and the J
    const shapes = (path: string): number => {
      const img = image(path);
      const seen = new Uint8Array(1024 * 1024);
      let count = 0;
      for (let start = 0; start < seen.length; start++) {
        if (seen[start] === 1 || (img.pixels[start * 4 + 3] ?? 0) === 0) continue;
        const stack = [start];
        seen[start] = 1;
        let size = 0;
        while (stack.length > 0) {
          const at = stack.pop() ?? 0;
          size++;
          const [x, y] = [at % 1024, Math.floor(at / 1024)];
          for (const [nx, ny] of [
            [x + 1, y],
            [x - 1, y],
            [x, y + 1],
            [x, y - 1],
          ] as const) {
            const next = ny * 1024 + nx;
            if (nx < 0 || ny < 0 || nx > 1023 || ny > 1023 || seen[next] === 1) continue;
            if ((img.pixels[next * 4 + 3] ?? 0) === 0) continue;
            seen[next] = 1;
            stack.push(next);
          }
        }
        if (size >= 50) count++;
      }
      return count;
    };
    expect(shapes('icon/test/android-monochrome.png')).toBeGreaterThan(
      shapes('icon/production/android-monochrome.png'),
    );
  }, 120_000);

  it('draws the monochrome layer in one colour', () => {
    const img = image('icon/test/android-monochrome.png');
    const colours = new Set<number>();
    for (let i = 0; i < img.pixels.length; i += 4) {
      if ((img.pixels[i + 3] ?? 0) > 0)
        colours.add(
          ((img.pixels[i] ?? 0) << 16) | ((img.pixels[i + 1] ?? 0) << 8) | (img.pixels[i + 2] ?? 0),
        );
    }
    expect([...colours]).toEqual([0]);
  }, 120_000);

  it('exports the splash logo 1024 px wide on a transparent background (07 §7.3)', () => {
    const img = image('splash-usj.png');
    expect(img.width).toBe(1024);
    expect(img.height).toBeGreaterThan(300);
    expect(img.pixels.some((v, i) => i % 4 === 3 && v === 0)).toBe(true);
  });
});

describe('checkBrand: the committed PNGs are the generator output, never edited by hand (07 §7.2)', () => {
  it('passes on the repository', () => {
    expect(checkBrand()).toEqual([]);
  }, 120_000);

  it('refuses a committed PNG that carries chunks the generator never writes, such as text metadata (review round 1)', () => {
    const copy = mkdtempSync(join(tmpdir(), 'brand-'));
    try {
      cpSync(join(repoRoot, BRAND_DIR), copy, { recursive: true });
      const path = join(copy, 'splash-usj.png');
      const png = readFileSync(path);
      const text = Buffer.from('Author\0someone');
      const chunk = Buffer.alloc(12 + text.length);
      chunk.writeUInt32BE(text.length, 0);
      chunk.write('tEXt', 4, 'ascii');
      text.copy(chunk, 8);
      // before IEND, the last 12 bytes
      writeFileSync(
        path,
        Buffer.concat([png.subarray(0, png.length - 12), chunk, png.subarray(png.length - 12)]),
      );
      expect(checkBrand(copy)).toEqual([
        'splash-usj.png carries chunks the generator never writes (tEXt): run pnpm brand:build',
      ]);
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  }, 120_000);

  it('names a missing file and a changed one', () => {
    const copy = mkdtempSync(join(tmpdir(), 'brand-'));
    try {
      cpSync(join(repoRoot, BRAND_DIR), copy, { recursive: true });
      rmSync(join(copy, 'icon/production/ios-dark.png'));
      const light = join(copy, 'icon/production/ios-light.png');
      const blank = render(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#FFFFFF"/></svg>',
        1024,
      );
      writeFileSync(light, blank);
      expect(readFileSync(light).equals(blank)).toBe(true);
      expect(checkBrand(copy)).toEqual([
        'icon/production/ios-dark.png is missing: run pnpm brand:build',
        'icon/production/ios-light.png differs from the generator output: run pnpm brand:build',
      ]);
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  }, 120_000);
});

describe('app.config.ts uses the generated files (05 §18.2, 07 §7.2, §7.3)', () => {
  const brand = (env: string) =>
    introspect(env) as {
      icon?: string;
      ios?: { icon?: unknown };
      android?: { adaptiveIcon?: unknown };
      plugins?: unknown[];
    };

  it('production: the plain icon, white Android background, the USJ logo splash on white', () => {
    const config = brand('production');
    expect(config.icon).toBe('./assets/brand/icon/production/ios-light.png');
    expect(config.ios?.icon).toEqual({
      light: './assets/brand/icon/production/ios-light.png',
      dark: './assets/brand/icon/production/ios-dark.png',
      tinted: './assets/brand/icon/production/ios-tinted.png',
    });
    expect(config.android?.adaptiveIcon).toEqual({
      foregroundImage: './assets/brand/icon/production/android-foreground.png',
      monochromeImage: './assets/brand/icon/production/android-monochrome.png',
      backgroundColor: '#FFFFFF',
    });
    expect(config.plugins).toContainEqual([
      'expo-splash-screen',
      {
        backgroundColor: '#FFFFFF',
        image: './assets/brand/splash-usj.png',
        imageWidth: 170,
        resizeMode: 'contain',
      },
    ]);
  }, 180_000);

  it('staging and e2e take the test icons; development the grey ones', () => {
    for (const [env, profile, background] of [
      ['staging', 'test', '#FFFFFF'],
      ['e2e', 'test', '#FFFFFF'],
      ['development', 'development', '#E3E1EC'],
    ] as const) {
      const config = brand(env);
      expect(config.icon, env).toBe(`./assets/brand/icon/${profile}/ios-light.png`);
      expect(config.android?.adaptiveIcon, env).toMatchObject({
        foregroundImage: `./assets/brand/icon/${profile}/android-foreground.png`,
        backgroundColor: background,
      });
    }
  }, 360_000);
});
