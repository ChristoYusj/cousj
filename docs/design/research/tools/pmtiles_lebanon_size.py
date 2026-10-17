"""Estimate the size of a Lebanon bbox extract from the public Protomaps planet build,
by reading only the PMTiles v3 header + directories via HTTP Range GETs (no tile data downloaded).
Equivalent in spirit to `pmtiles extract --dry-run`."""
import gzip, math, struct, sys, urllib.request

URL = sys.argv[1] if len(sys.argv) > 1 else "https://build.protomaps.com/20260924.pmtiles"
BBOX = (35.10, 33.05, 36.63, 34.70)  # min_lon, min_lat, max_lon, max_lat (Lebanon, generous)
MAXZ = int(sys.argv[2]) if len(sys.argv) > 2 else 15
UA = "USJ-covoiturage-research/0.1 (one-off size estimate, directories only)"
nreq = 0

def get(off, length):
    global nreq
    nreq += 1
    req = urllib.request.Request(URL, headers={"Range": f"bytes={off}-{off+length-1}", "User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

def varints(buf):
    i = 0
    while i < len(buf):
        v = 0; shift = 0
        while True:
            b = buf[i]; i += 1
            v |= (b & 0x7F) << shift; shift += 7
            if b < 0x80: break
        yield v

def decode_dir(raw, comp):
    buf = gzip.decompress(raw) if comp == 2 else raw
    it = varints(buf)
    n = next(it)
    ids = []; last = 0
    for _ in range(n):
        last += next(it); ids.append(last)
    runs = [next(it) for _ in range(n)]
    lens = [next(it) for _ in range(n)]
    offs = []
    for i in range(n):
        t = next(it)
        offs.append(offs[i-1] + lens[i-1] if (i > 0 and t == 0) else t - 1)
    return list(zip(ids, runs, lens, offs))

def rot(n, x, y, rx, ry):
    if ry == 0:
        if rx == 1:
            x = n - 1 - x; y = n - 1 - y
        x, y = y, x
    return x, y

def tileid(z, x, y):
    acc = ((1 << (2 * z)) - 1) // 3
    n = 1 << z; d = 0; s = n >> 1
    while s > 0:
        rx = 1 if (x & s) else 0; ry = 1 if (y & s) else 0
        d += s * s * ((3 * rx) ^ ry)
        x, y = rot(n, x, y, rx, ry)
        s >>= 1
    return acc + d

assert [tileid(0,0,0), tileid(1,0,0), tileid(1,0,1), tileid(1,1,1), tileid(1,1,0), tileid(2,0,0)] == [0,1,2,3,4,5]

def lon2x(lon, z): return int((lon + 180.0) / 360.0 * (1 << z))
def lat2y(lat, z):
    r = math.radians(lat)
    return int((1.0 - math.asinh(math.tan(r)) / math.pi) / 2.0 * (1 << z))

hdr = get(0, 16384)
assert hdr[:7] == b"PMTiles" and hdr[7] == 3, "not a PMTiles v3 file"
(root_off, root_len, meta_off, meta_len, leaf_off, leaf_len, data_off, data_len,
 n_addr, n_entries, n_contents) = struct.unpack_from("<11Q", hdr, 8)
clustered, icomp, tcomp, ttype, minz, maxz = struct.unpack_from("<6B", hdr, 96)
print(f"planet: tile_data={data_len/1e9:.1f} GB, addressed_tiles={n_addr:,}, zooms {minz}-{maxz}")
root = decode_dir(hdr[root_off:root_off+root_len], icomp)

wanted = []
for z in range(0, MAXZ + 1):
    x0, x1 = lon2x(BBOX[0], z), lon2x(BBOX[2], z)
    y0, y1 = lat2y(BBOX[3], z), lat2y(BBOX[1], z)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            wanted.append(tileid(z, x, y))
wanted.sort()
print(f"tiles in bbox z0-{MAXZ}: {len(wanted):,}")

import bisect
def resolve(entries, ids, depth=0):
    """Return list of (offset,length) tile contents for ids; recurse into leaves."""
    keys = [e[0] for e in entries]
    out = []; leaves = {}
    for tid in ids:
        i = bisect.bisect_right(keys, tid) - 1
        if i < 0: continue
        e = entries[i]
        if e[1] == 0:  # leaf pointer
            leaves.setdefault((e[3], e[2]), []).append(tid)
        elif tid < e[0] + e[1]:
            out.append((e[3], e[2]))
    # fetch leaves, merging adjacent ranges
    items = sorted(leaves.items())
    batch = []
    def flush(batch):
        if not batch: return
        start = batch[0][0][0]; end = batch[-1][0][0] + batch[-1][0][1]
        blob = get(leaf_off + start, end - start)
        for (o, l), tids in batch:
            sub = decode_dir(blob[o - start:o - start + l], icomp)
            out.extend(resolve(sub, tids, depth + 1))
    for item in items:
        if batch and (item[0][0] - (batch[-1][0][0] + batch[-1][0][1]) > 256_000 or
                      item[0][0] + item[0][1] - batch[0][0][0] > 8_000_000):
            flush(batch); batch = []
        batch.append(item)
    flush(batch)
    return out

contents = resolve(root, wanted)
uniq = set(contents)
total = sum(l for _, l in uniq)
print(f"addressed tiles found: {len(contents):,}; unique contents: {len(uniq):,}")
print(f"ESTIMATED EXTRACT SIZE (tile data, bbox, z0-{MAXZ}): {total/1e6:.1f} MB")
print(f"HTTP range requests made: {nreq}")
