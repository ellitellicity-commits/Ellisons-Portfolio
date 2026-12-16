"""
Step 4 (#44), 2026-12-16: fill the empty space between the UV islands of the existing sheets.

The sheets were baked with 8 texels of dilation around each island and black beyond (17 to 24% of a
sheet). From a few metres away the mipmaps blended that black into the islands' edges, and the floor
showed a grid of black seams. bake_realtime.py's dilate() now fills every gap (push-pull) on new
bakes; this fills the sheets already baked without baking them again. The islands are rasterised
from each sheet's own UV_atlas (the objects with pf_sheet = <group>_<sheet>), so black inside an island
(printed text) is never touched. Colour, normal and ORM PNGs are filled in place.

Run headless, then export_glb.py and npm run room3d:
  Blender -b scene.blend --scene Room --python art/scripts/fill_sheet_gaps.py -- [--only furniture_main]
"""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake_realtime as br  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = set(filter(None, (ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else "").split(",")))


def grow(mask, n):
    m = mask.copy()
    for _ in range(n):
        g = m.copy()
        g[1:] |= m[:-1]; g[:-1] |= m[1:]; g[:, 1:] |= m[:, :-1]; g[:, :-1] |= m[:, 1:]
        m = g
    return m


def main():
    sheets = {}
    for o in bpy.data.objects:
        if o.type == "MESH" and o.get("pf_sheet"):
            sheets.setdefault(o["pf_sheet"], []).append(o)
    for base, objs in sorted(sheets.items()):
        if ONLY and base not in ONLY:
            continue
        col = os.path.join(br.OUT, f"{base}_color.png")
        if not os.path.exists(col):
            continue
        for kind in ("color", "normal", "orm"):
            path = os.path.join(br.OUT, f"{base}_{kind}.png")
            if not os.path.exists(path):
                continue
            img = bpy.data.images.load(path, check_existing=False)
            if kind != "color":
                img.colorspace_settings.name = "Non-Color"
            size = img.size[0]
            if kind == "color":
                filled = grow(br.island_mask(objs, size), br.DILATE_PX)
            px = np.empty(size * size * 4, dtype=np.float32)
            img.pixels.foreach_get(px)
            px = px.reshape(size, size, 4)
            px[..., :3] = br.fill_gaps(px[..., :3], filled)
            px[..., 3] = 1.0
            img.pixels.foreach_set(px.ravel())
            br.save(img, path)
            bpy.data.images.remove(img)
        print(f"FILLED {base}: {len(objs)} objects, {size}px, islands + dilation {filled.mean():.0%} of the sheet", flush=True)


main()
