"""
Step 4 (#44), 2026-12-16: take the fine pattern out of a colour sheet, keep its colours.

The crocheted flasks' colour sheet carries every stitch as light and dark (about 8 texels a stitch).
From the 3D camera a flask is about 90 px high, so the stitches are finer than a pixel at the mip level
the GPU picks, and they broke into speckle (owner: "a couple of pixelated things remaining"). The 2D
renders average them away. The stitch relief is in the sheet's normal map, so the colour keeps only a
share of it (--keep, default 0.4): colour = blur + keep x (colour - blur). The blur stays inside each UV
island (a blur weighted by the islands' own texels), so no island takes colour from its neighbours.

Run headless after bake_realtime.py (a --diffuse-colour re-bake writes the colour sheet again, so run
this after it), then export_glb.py and npm run room3d:
  Blender -b scene.blend --scene Room --python art/scripts/soften_sheet.py -- --sheet toy-flasks_main [--keep 0.4] [--radius 6]
"""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake_realtime as br  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


SHEET = arg("--sheet")
KEEP = float(arg("--keep", "0.4"))
RADIUS = float(arg("--radius", "6"))  # texels (Gaussian sigma)
assert SHEET, "--sheet <group>_<sheet>, e.g. toy-flasks_main"


def blur(a, sigma):
    """Separable Gaussian along both axes, (h, w, c)."""
    r = int(3 * sigma)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2).astype(np.float32)
    k /= k.sum()
    out = a
    for axis in (0, 1):
        pad = [(0, 0)] * out.ndim
        pad[axis] = (r, r)
        p = np.pad(out, pad, mode="edge")
        acc = np.zeros_like(out)
        for i, w in enumerate(k):
            acc += w * np.take(p, range(i, i + out.shape[axis]), axis=axis)
        out = acc
    return out


def main():
    objs = [o for o in bpy.data.objects if o.type == "MESH" and o.get("pf_sheet") == SHEET]
    path = os.path.join(br.OUT, f"{SHEET}_color.png")
    img = bpy.data.images.load(path, check_existing=False)
    size = img.size[0]
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(size, size, 4)
    mask = br.island_mask(objs, size).astype(np.float32)[..., None]
    col = px[..., :3]
    smooth = blur(col * mask, RADIUS) / np.maximum(blur(mask, RADIUS), 1e-6)
    inside = mask[..., 0] > 0
    before = float(np.std(col[inside] - smooth[inside]))
    col[inside] = smooth[inside] + KEEP * (col[inside] - smooth[inside])
    px[..., :3] = col
    img.pixels.foreach_set(px.ravel())
    br.save(img, path)
    bpy.data.images.remove(img)
    print(f"SOFTENED {SHEET}: {len(objs)} objects, {size}px, pattern {before:.3f} -> {before * KEEP:.3f} "
          f"(keep {KEEP}, sigma {RADIUS} texels)", flush=True)


main()
