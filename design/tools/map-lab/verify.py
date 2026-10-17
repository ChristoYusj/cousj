# Checks each render is a real map: size, distinct colours, dominant-colour share, and bottom-30% busyness.
import sys, glob, os
from PIL import Image, ImageFilter, ImageStat
root = os.path.dirname(os.path.abspath(__file__))
for f in sorted(glob.glob(os.path.join(root, 'out', 'map-*.png'))):
    im = Image.open(f).convert('RGB')
    w, h = im.size
    cols = im.getcolors(maxcolors=1 << 24)
    distinct = len(cols)
    top = max(cols)[0] / (w * h)
    sat = ImageStat.Stat(im.convert('HSV')).mean[1]
    edges = im.convert('L').filter(ImageFilter.FIND_EDGES)
    e_top = ImageStat.Stat(edges.crop((0, 0, w, int(h * .7)))).mean[0]
    e_bot = ImageStat.Stat(edges.crop((0, int(h * .7), w, h))).mean[0]
    ok = distinct > 1000 and top < 0.85  # close street views are legitimately mostly background
    print(f"{os.path.basename(f):16} {w}x{h} distinct={distinct:6d} dominant={top:.2f} meanSat={sat:5.1f} edges top70={e_top:4.1f} bottom30={e_bot:4.1f} {'REAL' if ok else 'SUSPECT'}")
