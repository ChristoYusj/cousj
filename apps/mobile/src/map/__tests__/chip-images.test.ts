// The chip helper's JavaScript side (07 §6.4 "Chip images"; B14b): the scale, the style image ids, the sizes, the
// cluster chip's text from its mask, and the image cache. The drawing itself is native (a later part, checked on a
// development build in S-UI-2); here a fake renderer stands in for it.
import {
  CHIP_STYLE_VERSION,
  MAX_CHIP_FONT_SCALE,
  MAX_CHIP_FILES,
  campusChipId,
  campusChipRuns,
  chipGeometry,
  chipId,
  chipScale,
  clusterChipId,
  clusterChipRuns,
  clusterCountLabel,
  createChipImageCache,
  listKey,
  numberedMarkerId,
  scaleSuffix,
  type ChipCampus,
  type ChipImage,
  type ChipSpec,
} from '../chip-images';

const CSM: ChipCampus = { code: 'CSM', shortName: 'CSM Medical Sciences' };
const CSH: ChipCampus = { code: 'CSH', shortName: 'CSH Huvelin' };
const CIS: ChipCampus = { code: 'CIS', shortName: 'CIS Sciences' };
const CST: ChipCampus = { code: 'CST', shortName: 'CST Mar Roukoz' };
const CAMPUSES: readonly ChipCampus[] = [CSM, CSH, CIS, CST];

const DEFAULT_SCALE = chipScale(1, 3, false);
// The app's own i18n copy stands in here: the helper takes the count's words from its caller.
const copy = {
  count: (n: number) => `${n} campuses`,
  codes: (codes: readonly string[]) => ` · ${codes.join(', ')}`,
};

describe('chipScale and scaleSuffix', () => {
  it('follows the OS text size up to 1.5, rounded to 0.1', () => {
    expect(chipScale(1, 3, false).fontScale).toBe(1);
    expect(chipScale(1.3, 2.75, false).fontScale).toBe(1.3);
    expect(chipScale(1.34, 3, false).fontScale).toBe(1.3);
    expect(chipScale(1.46, 3, false).fontScale).toBe(1.5);
    expect(chipScale(2, 3, false).fontScale).toBe(MAX_CHIP_FONT_SCALE);
    expect(chipScale(3.5, 3, false).fontScale).toBe(1.5);
  });

  it('follows a smaller text size too (07 §6.4: f = min(OS scale, 1.5)) and takes no broken font scale', () => {
    expect(chipScale(0.85, 3, false).fontScale).toBe(0.9);
    expect(chipScale(0, 3, false).fontScale).toBe(1);
    expect(chipScale(-2, 3, false).fontScale).toBe(1);
    expect(chipScale(Number.NaN, 3, false).fontScale).toBe(1);
    expect(chipScale(Number.POSITIVE_INFINITY, 3, false).fontScale).toBe(1);
  });

  it('keeps the pixel ratio and refuses a broken one', () => {
    expect(chipScale(1, 2.625, false).pixelRatio).toBe(2.625);
    expect(chipScale(1, 0, false).pixelRatio).toBe(1);
    expect(chipScale(1, Number.NaN, false).pixelRatio).toBe(1);
  });

  it('writes 07 §6.4 suffixes: @{f}x{r}, with b for Bold Text', () => {
    expect(scaleSuffix(chipScale(1, 3, false))).toBe('@1x3');
    expect(scaleSuffix(chipScale(1.3, 2.75, true))).toBe('@1.3x2.75b');
    expect(scaleSuffix(chipScale(1.5, 2.625, false))).toBe('@1.5x2.625');
  });

  it('gives a new suffix for each of f, r and b, so an old bitmap is never shown at a new size', () => {
    const suffixes = new Set([
      scaleSuffix(chipScale(1, 3, false)),
      scaleSuffix(chipScale(1.1, 3, false)),
      scaleSuffix(chipScale(1, 2, false)),
      scaleSuffix(chipScale(1, 3, true)),
    ]);
    expect(suffixes.size).toBe(4);
  });
});

describe('chipId', () => {
  it("is map-lab's id for a time chip: chip:{ink}:{runs}{sfx}, a bold run marked **", () => {
    expect(
      chipId('label', [{ text: 'You · ' }, { text: '07:41', bold: true }], DEFAULT_SCALE),
    ).toBe('chip:label:You · |**07:41@1x3');
  });

  it('names the ink by its token, so the alternatives draw other chips', () => {
    const runs = [{ text: '07:47', bold: true }];
    expect(chipId('labelAlt', runs, DEFAULT_SCALE)).toBe('chip:labelAlt:**07:47@1x3');
    expect(chipId('labelAlt', runs, DEFAULT_SCALE)).not.toBe(chipId('label', runs, DEFAULT_SCALE));
  });

  it('shares one id between two chips with the same text, and changes it with the text', () => {
    const a = chipId('label', [{ text: '07:44', bold: true }], DEFAULT_SCALE);
    const b = chipId('label', [{ text: '07:44', bold: true }], DEFAULT_SCALE);
    const next = chipId('label', [{ text: '07:45', bold: true }], DEFAULT_SCALE);
    expect(a).toBe(b);
    expect(next).not.toBe(a);
  });

  it('tells a bold run from a regular one with the same text', () => {
    expect(chipId('label', [{ text: '3 min', bold: true }], DEFAULT_SCALE)).not.toBe(
      chipId('label', [{ text: '3 min' }], DEFAULT_SCALE),
    );
  });

  it('carries the scale suffix', () => {
    const big = chipScale(1.3, 2.75, true);
    expect(chipId('label', [{ text: '07:41', bold: true }], big)).toBe(
      'chip:label:**07:41@1.3x2.75b',
    );
  });
});

describe('campus and cluster ids', () => {
  it('names a campus chip chip-campus:{code}:{short_name}{sfx}', () => {
    expect(campusChipId(CSM, DEFAULT_SCALE)).toBe('chip-campus:CSM:CSM Medical Sciences@1x3');
  });

  it('gives a renamed campus a new id', () => {
    const renamed = { code: 'CSM', shortName: 'CSM Médecine' };
    expect(campusChipId(renamed, DEFAULT_SCALE)).not.toBe(campusChipId(CSM, DEFAULT_SCALE));
  });

  it('hashes the campus list as drawn to 8 hex digits', () => {
    expect(listKey(CAMPUSES)).toMatch(/^[0-9a-f]{8}$/);
    expect(listKey(CAMPUSES)).toBe(listKey([...CAMPUSES]));
  });

  it('changes the list key when a campus is renamed, added, removed or moved', () => {
    const base = listKey(CAMPUSES);
    expect(listKey([{ code: 'CSM', shortName: 'CSM Médecine' }, ...CAMPUSES.slice(1)])).not.toBe(
      base,
    );
    expect(listKey([...CAMPUSES, { code: 'CZB', shortName: 'CZB Zahlé' }])).not.toBe(base);
    expect(listKey(CAMPUSES.slice(1))).not.toBe(base);
    expect(listKey([CSH, CSM, ...CAMPUSES.slice(2)])).not.toBe(base);
  });

  it("keeps a code and a short name apart in the hash ('AB' + 'C' is not 'A' + 'BC')", () => {
    expect(listKey([{ code: 'AB', shortName: 'C' }])).not.toBe(
      listKey([{ code: 'A', shortName: 'BC' }]),
    );
  });

  it('names a cluster chip chip-cluster:{mask}:{listKey}{sfx}', () => {
    expect(clusterChipId(0b0111, CAMPUSES, DEFAULT_SCALE)).toBe(
      `chip-cluster:7:${listKey(CAMPUSES)}@1x3`,
    );
  });

  it('gives each member set its own cluster id, and a changed list new ids for the same mask', () => {
    const a = clusterChipId(0b0011, CAMPUSES, DEFAULT_SCALE);
    expect(clusterChipId(0b0101, CAMPUSES, DEFAULT_SCALE)).not.toBe(a);
    expect(clusterChipId(0b0011, CAMPUSES.slice(1), DEFAULT_SCALE)).not.toBe(a);
  });

  it('suffixes the numbered marker images the same way', () => {
    expect(numberedMarkerId('mk-campus-cluster-3', DEFAULT_SCALE)).toBe('mk-campus-cluster-3@1x3');
    expect(numberedMarkerId('mk-stop-2', chipScale(1.3, 2.75, true))).toBe('mk-stop-2@1.3x2.75b');
  });
});

describe('cluster chip text', () => {
  it('reads the codes from the mask in display order, whatever order the cluster merged them in', () => {
    expect(clusterChipRuns(0b0111, CAMPUSES, copy)).toEqual([
      { text: '3 campuses', bold: true },
      { text: ' · CSM, CSH, CIS' },
    ]);
    expect(clusterChipRuns(0b1010, CAMPUSES, copy)).toEqual([
      { text: '2 campuses', bold: true },
      { text: ' · CSH, CST' },
    ]);
  });

  it("takes the codes' separators from the caller's copy", () => {
    const arabic = { ...copy, codes: (codes: readonly string[]) => ` ـ ${codes.join('، ')}` };
    expect(clusterChipRuns(0b0011, CAMPUSES, arabic)[1]).toEqual({ text: ' ـ CSM، CSH' });
  });

  it('gives only the count above three campuses', () => {
    expect(clusterChipRuns(0b1111, CAMPUSES, copy)).toEqual([{ text: '4 campuses', bold: true }]);
  });

  it('counts bits beyond the 32nd without a wrong answer', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ code: `C${i}`, shortName: `C${i} x` }));
    const mask = 2 ** 35 + 2 ** 2;
    expect(clusterChipRuns(mask, many, copy)).toEqual([
      { text: '2 campuses', bold: true },
      { text: ' · C2, C35' },
    ]);
  });

  it('ignores a bit that names no campus, and lets the caller word the count', () => {
    expect(clusterChipRuns(0b10001, CAMPUSES.slice(0, 3), copy)).toEqual([
      { text: '1 campuses', bold: true },
      { text: ' · CSM' },
    ]);
  });

  it('writes the count in the pin: 2 to 9, then 9+', () => {
    expect(clusterCountLabel(2)).toBe('2');
    expect(clusterCountLabel(9)).toBe('9');
    expect(clusterCountLabel(10)).toBe('9+');
    expect(clusterCountLabel(40)).toBe('9+');
  });

  it("makes a campus chip's code bold when the short name starts with it", () => {
    expect(campusChipRuns(CSM)).toEqual([
      { text: 'CSM', bold: true },
      { text: ' Medical Sciences' },
    ]);
  });

  it('keeps a short name that does not start with its code as one regular run', () => {
    expect(campusChipRuns({ code: 'CSM', shortName: 'Médecine' })).toEqual([{ text: 'Médecine' }]);
  });
});

describe('chipGeometry', () => {
  it('is 07 §6.4: height 24, width = advance + 18 rounded up, a 6 dp margin, 36 dp high', () => {
    expect(chipGeometry(40.2, chipScale(1, 3, false))).toEqual({
      pillWidth: 59,
      pillHeight: 24,
      imageWidth: 71,
      imageHeight: 36,
      bitmapWidth: 213,
      bitmapHeight: 108,
    });
  });

  it('scales every dp size by f and the bitmap by the pixel ratio', () => {
    const g = chipGeometry(40, chipScale(1.5, 2.625, false));
    expect(g.pillHeight).toBe(36);
    expect(g.pillWidth).toBe(87);
    expect(g.imageHeight).toBe(54);
    expect(g.imageWidth).toBe(105);
    expect(g.bitmapHeight).toBe(Math.round(54 * 2.625));
  });

  it('draws a whole number of device pixels, never zero', () => {
    const g = chipGeometry(0, chipScale(1.1, 2.625, false));
    expect(Number.isInteger(g.bitmapWidth)).toBe(true);
    expect(Number.isInteger(g.bitmapHeight)).toBe(true);
    expect(g.bitmapWidth).toBeGreaterThan(0);
  });

  it('refuses a broken advance by drawing the empty pill', () => {
    expect(chipGeometry(Number.NaN, DEFAULT_SCALE).pillWidth).toBe(18);
    expect(chipGeometry(-5, DEFAULT_SCALE).pillWidth).toBe(18);
  });
});

function fakeRenderer() {
  const calls: ChipSpec[] = [];
  const render = jest.fn((spec: ChipSpec): Promise<ChipImage> => {
    calls.push(spec);
    const n = calls.length;
    return Promise.resolve({
      uri: `file:///cache/chips/${n}.png`,
      width: 71,
      height: 36,
      pixelRatio: spec.pixelRatio,
    });
  });
  return { render, calls };
}

const TIME_SPEC = (text: string): ChipSpec => ({
  kind: 'time',
  ink: 'label',
  runs: [{ text, bold: true }],
  fontScale: 1,
  pixelRatio: 3,
  boldText: false,
  styleVersion: CHIP_STYLE_VERSION,
});

describe('createChipImageCache', () => {
  it('draws a chip once and gives the same image to every later ask', async () => {
    const { render } = fakeRenderer();
    const cache = createChipImageCache({ render, platform: 'android' });
    const a = await cache.ensure('chip:label:**07:41@1x3', TIME_SPEC('07:41'));
    const b = await cache.ensure('chip:label:**07:41@1x3', TIME_SPEC('07:41'));
    expect(b).toBe(a);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('draws once for two asks that arrive together', async () => {
    const { render } = fakeRenderer();
    const cache = createChipImageCache({ render, platform: 'ios' });
    const [a, b] = await Promise.all([
      cache.ensure('chip:label:**07:41@1x3', TIME_SPEC('07:41')),
      cache.ensure('chip:label:**07:41@1x3', TIME_SPEC('07:41')),
    ]);
    expect(render).toHaveBeenCalledTimes(1);
    expect(b).toBe(a);
  });

  it('draws a new text as a new image and keeps the old one', async () => {
    const { render } = fakeRenderer();
    const cache = createChipImageCache({ render, platform: 'android' });
    await cache.ensure('chip:label:**07:44@1x3', TIME_SPEC('07:44'));
    await cache.ensure('chip:label:**07:45@1x3', TIME_SPEC('07:45'));
    expect(render).toHaveBeenCalledTimes(2);
    expect(cache.has('chip:label:**07:44@1x3')).toBe(true);
    expect(cache.has('chip:label:**07:45@1x3')).toBe(true);
  });

  it('asks the renderer with the platform-free spec the module takes', async () => {
    const { render, calls } = fakeRenderer();
    const cache = createChipImageCache({ render, platform: 'android' });
    await cache.ensure('chip:label:**07:41@1x3', TIME_SPEC('07:41'));
    expect(calls[0]).toEqual(TIME_SPEC('07:41'));
  });

  it('is empty until an image has arrived (a chip is never listed before its file exists)', async () => {
    let release: (image: ChipImage) => void = () => undefined;
    const render = jest.fn(
      () =>
        new Promise<ChipImage>((resolve) => {
          release = resolve;
        }),
    );
    const cache = createChipImageCache({ render, platform: 'ios' });
    const pending = cache.ensure('chip:label:**07:41@1x3', TIME_SPEC('07:41'));
    expect(cache.has('chip:label:**07:41@1x3')).toBe(false);
    expect(cache.get('chip:label:**07:41@1x3')).toBeUndefined();
    release({ uri: 'file:///cache/chips/1.png', width: 71, height: 36, pixelRatio: 3 });
    await pending;
    expect(cache.get('chip:label:**07:41@1x3')?.uri).toBe('file:///cache/chips/1.png');
  });

  it('keeps at most 256 files, and drops the one used longest ago', async () => {
    const { render } = fakeRenderer();
    const removed: string[] = [];
    const cache = createChipImageCache({
      render,
      platform: 'android',
      remove: (uri) => {
        removed.push(uri);
        return Promise.resolve();
      },
    });
    expect(MAX_CHIP_FILES).toBe(256);
    for (let i = 0; i < MAX_CHIP_FILES; i += 1) {
      await cache.ensure(`id-${i}`, TIME_SPEC(`t${i}`));
    }
    // id-0 is used again, so id-1 is now the oldest.
    cache.get('id-0');
    await cache.ensure('id-new', TIME_SPEC('new'));
    expect(cache.size()).toBe(MAX_CHIP_FILES);
    expect(cache.has('id-0')).toBe(true);
    expect(cache.has('id-1')).toBe(false);
    expect(removed).toEqual(['file:///cache/chips/2.png']);
  });

  it('draws again when the OS purged the file', async () => {
    const { render } = fakeRenderer();
    const gone = new Set<string>();
    const cache = createChipImageCache({
      render,
      platform: 'ios',
      exists: (uri) => Promise.resolve(!gone.has(uri)),
    });
    const first = await cache.ensure('id-a', TIME_SPEC('07:41'));
    gone.add(first.uri);
    const second = await cache.ensure('id-a', TIME_SPEC('07:41'));
    expect(render).toHaveBeenCalledTimes(2);
    expect(second.uri).not.toBe(first.uri);
  });

  it('does not keep a failed draw: the next ask draws again, and the error reaches the caller', async () => {
    const render = jest
      .fn<Promise<ChipImage>, [ChipSpec]>()
      .mockRejectedValueOnce(new Error('canvas'))
      .mockResolvedValueOnce({
        uri: 'file:///cache/chips/ok.png',
        width: 71,
        height: 36,
        pixelRatio: 3,
      });
    const cache = createChipImageCache({ render, platform: 'android' });
    await expect(cache.ensure('id-a', TIME_SPEC('07:41'))).rejects.toThrow('canvas');
    expect(cache.has('id-a')).toBe(false);
    await expect(cache.ensure('id-a', TIME_SPEC('07:41'))).resolves.toMatchObject({
      uri: 'file:///cache/chips/ok.png',
    });
  });

  it('lists the images it holds, as MapLibre wants them: id to a source and its scale', async () => {
    const { render } = fakeRenderer();
    const cache = createChipImageCache({ render, platform: 'android' });
    await cache.ensure('id-a', TIME_SPEC('07:41'));
    expect(cache.images(['id-a', 'id-missing'])).toEqual({
      'id-a': { source: { uri: 'file:///cache/chips/1.png', scale: 3 } },
    });
  });

  it('does not hand out an image evicted while its file check was running', async () => {
    const { render } = fakeRenderer();
    const removed: string[] = [];
    let release: (found: boolean) => void = () => undefined;
    const exists = jest
      .fn<Promise<boolean>, [string]>()
      .mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            release = resolve;
          }),
      )
      .mockResolvedValue(true);
    const cache = createChipImageCache({
      render,
      platform: 'android',
      maxFiles: 2,
      exists,
      remove: (uri) => {
        removed.push(uri);
        return Promise.resolve();
      },
    });
    await cache.ensure('A', TIME_SPEC('a'));
    await cache.ensure('B', TIME_SPEC('b'));
    const again = cache.ensure('A', TIME_SPEC('a'));
    await cache.ensure('C', TIME_SPEC('c'));
    await cache.ensure('D', TIME_SPEC('d'));
    release(true);
    const image = await again;
    expect(removed).not.toContain(image.uri);
    expect(cache.size()).toBeLessThanOrEqual(2);
  });

  it("keys a draw on the build's drawing version, so what it drew can always be listed", async () => {
    const { render } = fakeRenderer();
    const cache = createChipImageCache({ render, platform: 'ios' });
    await cache.ensure('X', { ...TIME_SPEC('x'), styleVersion: CHIP_STYLE_VERSION + 1 });
    expect(cache.has('X')).toBe(true);
    expect(Object.keys(cache.images(['X']))).toEqual(['X']);
  });

  it('forgets every image on clear and removes their files', async () => {
    const { render } = fakeRenderer();
    const removed: string[] = [];
    const cache = createChipImageCache({
      render,
      platform: 'android',
      remove: (uri) => {
        removed.push(uri);
        return Promise.resolve();
      },
    });
    await cache.ensure('A', TIME_SPEC('a'));
    await cache.ensure('B', TIME_SPEC('b'));
    cache.clear();
    expect(cache.size()).toBe(0);
    expect(cache.has('A')).toBe(false);
    expect(removed).toHaveLength(2);
  });

  it('keeps nothing of a draw that was running when the cache was cleared', async () => {
    const releases: Array<() => void> = [];
    const render = jest.fn(
      (spec: ChipSpec) =>
        new Promise<ChipImage>((resolve) => {
          releases.push(() =>
            resolve({
              uri: `file:///c/${spec.runs[0]?.text ?? ''}.png`,
              width: 1,
              height: 1,
              pixelRatio: 3,
            }),
          );
        }),
    );
    const cache = createChipImageCache({ render, platform: 'ios' });
    const english = cache.ensure('X', TIME_SPEC('en'));
    cache.clear();
    const french = cache.ensure('X', TIME_SPEC('fr'));
    releases.forEach((release) => release());
    expect((await french).uri).toBe('file:///c/fr.png');
    await english;
    expect(cache.get('X')?.uri).toBe('file:///c/fr.png');
  });

  it('does not put back a hit whose file check ran across a clear', async () => {
    const { render } = fakeRenderer();
    let release: (found: boolean) => void = () => undefined;
    const exists = jest
      .fn<Promise<boolean>, [string]>()
      .mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            release = resolve;
          }),
      )
      .mockResolvedValue(true);
    const cache = createChipImageCache({ render, platform: 'android', exists });
    await cache.ensure('X', TIME_SPEC('en'));
    const again = cache.ensure('X', TIME_SPEC('en'));
    cache.clear();
    release(true);
    await again;
    expect(cache.has('X')).toBe(false);
  });
});
