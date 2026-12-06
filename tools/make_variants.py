#!/usr/bin/env python3
"""Build one ready-made assets-<name>.epk per picture in backgrounds/.

Why: Vox Client used to rewrite the 7 MB game asset file inside the browser on every start
whenever a non-default background was selected (decode, unzip, patch, zip, encode on the
main thread). Doing it once here means the browser only downloads the file it needs.

Usage (needs Pillow: pip install pillow):
    python tools/make_variants.py            # reads payload/assets.epk and backgrounds/*.jpg
The default background (the one baked into payload/assets.epk) is DEFAULT below.
"""
import io, os, sys, glob
sys.path.insert(0, os.path.dirname(__file__))
import epk
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT = "blackhole"
PANO = "assets/minecraft/textures/gui/title/background/panorama_%d.png"


def faces(path):
    img = Image.open(path).convert("RGB").resize((1024, 512), Image.LANCZOS)
    strip = Image.new("RGB", (2048, 512))
    strip.paste(img, (0, 0))
    strip.paste(img.transpose(Image.FLIP_LEFT_RIGHT), (1024, 0))
    out = []
    for i in range(4):
        out.append(strip.crop((i * 512, 0, i * 512 + 512, 512)))

    def avg(y0):
        px = list(strip.crop((0, y0, 1024, y0 + 8)).getdata())
        n = len(px)
        return tuple(round(sum(p[c] for p in px) / n) for c in range(3))

    for col in (avg(0), avg(504)):
        out.append(Image.new("RGB", (512, 512), col))
    blobs = []
    for im in out:
        b = io.BytesIO()
        im.save(b, "PNG", optimize=True)
        blobs.append(b.getvalue())
    return blobs


def main():
    base = open(os.path.join(ROOT, "payload", "assets.epk"), "rb").read()
    for jpg in sorted(glob.glob(os.path.join(ROOT, "backgrounds", "*.jpg"))):
        name = os.path.splitext(os.path.basename(jpg))[0]
        if name == DEFAULT:
            continue
        f = faces(jpg)
        data = epk.replace_files(base, {PANO % i: f[i] for i in range(6)})
        dst = os.path.join(ROOT, "payload", "assets-%s.epk" % name)
        open(dst, "wb").write(data)
        print("wrote", os.path.relpath(dst, ROOT), len(data), "bytes")


if __name__ == "__main__":
    main()
