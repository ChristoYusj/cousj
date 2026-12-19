// The chip helper's JavaScript side (07 §6.4 "Chip images"; B14b). Every chip of ours on the map (the time, request,
// live and alternatives' chips, the campus name chips and the cluster chips) and the numbers inside our markers
// are bitmaps drawn on the phone in its own font. This file is the pure part of that: the scale (OS text size,
// pixel ratio, Bold Text), the style image ids that carry everything that is drawn, the chip's size, the cluster
// chip's text from its mask, and the least-recently-used cache of the drawn files. The drawing itself is a native
// module (`modules/chip-image`, a later part: it needs a development build, S-UI-2), reached here only through the
// `render` port, so nothing in this file imports MapLibre or a native module. A chip's text is the app's own copy,
// never a coordinate, and nothing here logs it.

/** Bump whenever the drawing changes, so an app update never reuses an old look (07 §6.4 "Caching"). */
export const CHIP_STYLE_VERSION = 1;

/** The chip follows the OS text size up to this factor (07 §3.3: chips inside the map). */
export const MAX_CHIP_FONT_SCALE = 1.5;

/** The most chip files kept on disk (07 §6.4 "Caching"). */
export const MAX_CHIP_FILES = 256;

// 07 §6.4 "Sizes", in dp at the default text size.
const PILL_HEIGHT = 24;
const PILL_PADDING = 9;
const MARGIN = 6;
const IMAGE_HEIGHT = PILL_HEIGHT + 2 * MARGIN;

export type ChipKind =
  'time' | 'alt' | 'live' | 'campus' | 'cluster' | 'stopNumber' | 'clusterCount';

/** `map.label` is the ink of every chip but the alternatives' (`map.labelAlt`); the token's name, not its hex. */
export type ChipInk = 'label' | 'labelAlt';

/** One run of a chip's text; the bold runs are the time, the campus code and the cluster's count. */
export type ChipRun = { readonly text: string; readonly bold?: boolean };

/** What the scale of a drawing depends on: f (text size), r (pixel ratio) and b (Bold Text). */
export type ChipScale = {
  readonly fontScale: number;
  readonly pixelRatio: number;
  readonly boldText: boolean;
};

/** What the native module draws (07 §6.4): the kind, the runs, the ink and the scale. */
export type ChipSpec = ChipScale & {
  readonly kind: ChipKind;
  readonly ink: ChipInk;
  readonly runs: readonly ChipRun[];
  readonly styleVersion: number;
};

/** What the native module answers: the PNG's `file://` URI and its size in dp, drawn at `pixelRatio`. */
export type ChipImage = {
  readonly uri: string;
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
};

/** A campus as the chips need it: its `campuses.code` and `short_name`, in display order (02 `campuses.sort`). */
export type ChipCampus = { readonly code: string; readonly shortName: string };

/** f = min(OS font scale, 1.5), rounded to 0.1 (07 §6.4 "Sizes"); r = the pixel ratio; b = Bold Text. */
export function chipScale(osFontScale: number, pixelRatio: number, boldText: boolean): ChipScale {
  const os = Number.isFinite(osFontScale) && osFontScale > 0 ? osFontScale : 1;
  const fontScale = Math.round(Math.min(os, MAX_CHIP_FONT_SCALE) * 10) / 10;
  return {
    fontScale,
    pixelRatio: Number.isFinite(pixelRatio) && pixelRatio > 0 ? pixelRatio : 1,
    boldText,
  };
}

/** The scale suffix `@{f}x{r}`, with `b` added when Bold Text is on (`@1x3`, `@1.3x2.75b`). */
export function scaleSuffix(scale: ChipScale): string {
  return `@${scale.fontScale}x${scale.pixelRatio}${scale.boldText ? 'b' : ''}`;
}

/** `chip:{ink}:{runs}{sfx}` for a time, request, live or alternatives' chip; a bold run is marked `**`. */
export function chipId(ink: ChipInk, runs: readonly ChipRun[], scale: ChipScale): string {
  const text = runs.map((run) => (run.bold === true ? '**' : '') + run.text).join('|');
  return `chip:${ink}:${text}${scaleSuffix(scale)}`;
}

/** `chip-campus:{code}:{short_name}{sfx}`. */
export function campusChipId(campus: ChipCampus, scale: ChipScale): string {
  return `chip-campus:${campus.code}:${campus.shortName}${scaleSuffix(scale)}`;
}

/** 8 hex digits of a hash of the campus list as drawn (each code and short name, in display order). */
export function listKey(campuses: readonly ChipCampus[]): string {
  // FNV-1a over the UTF-16 code units; the separators keep ('AB', 'C') apart from ('A', 'BC').
  let hash = 0x811c9dc5;
  const feed = (text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
    }
  };
  for (const campus of campuses) {
    feed(campus.code);
    feed('\u0000');
    feed(campus.shortName);
    feed('\u0001');
  }
  return hash.toString(16).padStart(8, '0');
}

/** `chip-cluster:{mask}:{listKey}{sfx}`: a renamed, added or removed campus gives new ids. */
export function clusterChipId(
  mask: number,
  campuses: readonly ChipCampus[],
  scale: ChipScale,
): string {
  return `chip-cluster:${mask}:${listKey(campuses)}${scaleSuffix(scale)}`;
}

/** The suffix on the numbered marker images too (`mk-campus-cluster-3@1x3`, `mk-stop-2@1.3x2.75b`). */
export function numberedMarkerId(baseId: string, scale: ChipScale): string {
  return `${baseId}${scaleSuffix(scale)}`;
}

/** The count inside a cluster pin: "2" to "9", then "9+" for ten or more (07 §6.4 item 5). */
export function clusterCountLabel(count: number): string {
  return count > 9 ? '9+' : String(count);
}

/** A campus name chip: the code in bold when the short name starts with it ("CSM" + " Medical Sciences"). */
export function campusChipRuns(campus: ChipCampus): readonly ChipRun[] {
  const { code, shortName } = campus;
  if (shortName === code) return [{ text: code, bold: true }];
  if (code.length > 0 && shortName.startsWith(code)) {
    return [{ text: code, bold: true }, { text: shortName.slice(code.length) }];
  }
  return [{ text: shortName }];
}

/**
 * A cluster chip: the count (bold) and, while there are three campuses or fewer, their codes in display order,
 * read from the mask so the order never depends on how the source merged them ("3 campuses · CSM, CSH, CIS").
 * `copy` is the app's i18n copy: the count's words ("{n} campuses") and the codes' text (" · CSM, CSH, CIS", with
 * the language's own separators). The mask's bit i is the campus at index i. Arithmetic, not bit operators, so a
 * list past 32 campuses reads right.
 */
export type ClusterChipCopy = {
  readonly count: (count: number) => string;
  readonly codes: (codes: readonly string[]) => string;
};

export function clusterChipRuns(
  mask: number,
  campuses: readonly ChipCampus[],
  copy: ClusterChipCopy,
): readonly ChipRun[] {
  const members = campuses.filter((_, i) => Math.floor(mask / 2 ** i) % 2 === 1);
  const count = { text: copy.count(members.length), bold: true } as const;
  if (members.length > 3) return [count];
  return [count, { text: copy.codes(members.map((campus) => campus.code)) }];
}

export type ChipGeometry = {
  /** The pill, in dp. */
  readonly pillWidth: number;
  readonly pillHeight: number;
  /** The whole image with its 6 dp margin for the shadow, in dp (the margin is part of its collision box). */
  readonly imageWidth: number;
  readonly imageHeight: number;
  /** The bitmap in device pixels (a whole number of them). */
  readonly bitmapWidth: number;
  readonly bitmapHeight: number;
};

const roundDp = (value: number) => Math.round(value * 1e4) / 1e4;

/**
 * 07 §6.4 "Sizes": the pill is 24 dp high, its width the text's advance (measured at the default text size) plus
 * 18, rounded up to a whole dp; the image adds a 6 dp margin on each side; f multiplies every dp size and the
 * bitmap is drawn at the pixel ratio r, so MapLibre shows it at its dp size and sharp.
 */
export function chipGeometry(advance: number, scale: ChipScale): ChipGeometry {
  const textAdvance = Number.isFinite(advance) && advance > 0 ? advance : 0;
  const basePill = Math.ceil(textAdvance + 2 * PILL_PADDING);
  const { fontScale: f, pixelRatio: r } = scale;
  const imageWidth = roundDp((basePill + 2 * MARGIN) * f);
  const imageHeight = roundDp(IMAGE_HEIGHT * f);
  return {
    pillWidth: roundDp(basePill * f),
    pillHeight: roundDp(PILL_HEIGHT * f),
    imageWidth,
    imageHeight,
    bitmapWidth: Math.max(1, Math.round(imageWidth * r)),
    bitmapHeight: Math.max(1, Math.round(imageHeight * r)),
  };
}

/** What MapLibre's `<Images>` takes for a drawn file: its source and the image's pixel ratio. */
export type ChipImageSource = { readonly source: { readonly uri: string; readonly scale: number } };

export type ChipImageCacheOptions = {
  /** The native module's `renderChipImage`. */
  readonly render: (spec: ChipSpec) => Promise<ChipImage>;
  /** Part of the cache key (07 §6.4): a file is never shared between the two phones' faces. */
  readonly platform: 'ios' | 'android';
  /** Deletes a file that left the cache; its failure is ignored (the OS purges the directory anyway). */
  readonly remove?: (uri: string) => Promise<void>;
  /** Whether a file is still on disk: the OS may purge the cache directory, and a missing file is drawn again. */
  readonly exists?: (uri: string) => Promise<boolean>;
  readonly maxFiles?: number;
};

export type ChipImageCache = {
  /** The image for this id, drawn once; two asks that arrive together share one draw. */
  ensure(id: string, spec: ChipSpec): Promise<ChipImage>;
  /** Only an image that has arrived; this counts as a use. */
  get(id: string): ChipImage | undefined;
  has(id: string): boolean;
  size(): number;
  /** Forgets every image (a language change; the caller resets MapLibre's `<Images>` too). Files are removed. */
  clear(): void;
  /** The drawn images among `ids`, in the shape of MapLibre's `<Images>`; ids not drawn yet are left out. */
  images(ids: readonly string[]): Record<string, ChipImageSource>;
};

/** One image per distinct text and scale, at most `MAX_CHIP_FILES`, the one used longest ago dropped first. */
export function createChipImageCache(options: ChipImageCacheOptions): ChipImageCache {
  const { render, platform, remove, exists, maxFiles = MAX_CHIP_FILES } = options;
  // A Map keeps its insertion order: the first key is the least recently used one.
  const entries = new Map<string, ChipImage>();
  const pending = new Map<string, Promise<ChipImage>>();
  // Bumped by `clear()`: a draw that started before it hands its image to its caller and keeps nothing.
  let generation = 0;
  // The drawing version is a constant of the build, so it is part of every key without the caller passing it.
  const lookup = (id: string) => `${platform}|${CHIP_STYLE_VERSION}|${id}`;

  const touch = (key: string, image: ChipImage) => {
    entries.delete(key);
    entries.set(key, image);
  };

  const evict = () => {
    while (entries.size > maxFiles) {
      const oldest = entries.entries().next().value;
      if (oldest === undefined) return;
      entries.delete(oldest[0]);
      if (remove !== undefined) remove(oldest[1].uri).catch(() => undefined);
    }
  };

  return {
    ensure(id, spec) {
      const key = lookup(id);
      const startedIn = generation;
      const inflight = pending.get(key);
      if (inflight !== undefined) return inflight;
      const run = (async () => {
        const hit = entries.get(key);
        if (hit !== undefined) {
          // A use first: while the file check is awaited, a parallel draw must not evict this image.
          touch(key, hit);
          if (exists === undefined || (await exists(hit.uri))) {
            if (generation === startedIn && entries.get(key) === hit) return hit;
          } else if (generation === startedIn && entries.get(key) === hit) {
            entries.delete(key);
          }
        }
        const image = await render(spec);
        if (generation === startedIn) {
          entries.set(key, image);
          evict();
        }
        return image;
      })();
      pending.set(key, run);
      const clear = () => {
        if (pending.get(key) === run) pending.delete(key);
      };
      run.then(clear, clear);
      return run;
    },
    get(id) {
      const key = lookup(id);
      const image = entries.get(key);
      if (image !== undefined) touch(key, image);
      return image;
    },
    has: (id) => entries.has(lookup(id)),
    size: () => entries.size,
    clear() {
      const gone = [...entries.values()];
      entries.clear();
      pending.clear();
      generation += 1;
      if (remove !== undefined) for (const image of gone) remove(image.uri).catch(() => undefined);
    },
    images(ids) {
      const out: Record<string, ChipImageSource> = {};
      for (const id of ids) {
        const image = entries.get(lookup(id));
        if (image !== undefined) out[id] = { source: { uri: image.uri, scale: image.pixelRatio } };
      }
      return out;
    },
  };
}
