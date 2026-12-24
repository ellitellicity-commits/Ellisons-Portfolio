"""After keepsakes-3d.sh's bakes (Step 6, #125): the new light only where the keepsakes changed it.

    Blender -b scene.blend --scene Room --python art/scripts/settle_keepsakes_light.py

The finished maps hold work that no bake has: the light settled round the shut front door (seal_door.py, shut_door.py),
which came after the noisy copies were kept. A patch over those copies undid it: a black strip under the door, dark lines
round its panels. So every map is the finished one from before (art/textures/bake/before-keepsakes), and takes the new bake
only on the right wall, the bookcase with its books, and the middle of the door's upper panel, where the folder's shade is.
The result is the .exr too, and there is no .noisy.exr left to bring the old light back: the next patch starts from here.
"""
import glob
import json
import os
import re
import sys

import bpy
import numpy as np

sys.argv = [*sys.argv[:1], "--"]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake_lightmaps as bl  # noqa: E402
import bake_realtime as br  # noqa: E402

WAS = os.path.join(bl.OUT, "before-keepsakes")
OURS = re.compile(r"^(room_enclosure__(beadboard|rail|skirting)_right|bookcase.*|books.*)$")
name_of = lambda o: o.get("rt_source", o.name)
KINDS = {"lightmap": "lightmaps", "glossmap": "glossmaps", "drawnlight": "drawnlights", "drawnsheen": "drawnsheens", "ceilinglight": "ceilinglights", "ceilingsheen": "ceilingsheens"}


def shrink(m):
    for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
        m = m & np.roll(m, d, ax)
    return m


def grow(m):
    return m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)


def png(path):
    img = bpy.data.images.load(path, check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)[..., :3]


weight = {}
for name in ("shell", "props"):
    size, objs = bl.SETS[name]["size"], bl.set_objects(name)
    ours = br.island_mask([o for o in objs if OURS.search(name_of(o))], size, layer="UV_lightmap")
    theirs = br.island_mask([o for o in objs if not OURS.search(name_of(o))], size, layer="UV_lightmap")
    w = (ours & ~theirs)
    empty = ~(ours | theirs)
    for _ in range(4):  # and the padding round their own islands
        w = w | (grow(w) & empty)
    w = w.astype(np.float32)
    if name == "shell":
        door = next(o for o in objs if name_of(o) == "door")
        upper = max((p for p in door.data.polygons if (door.matrix_world.to_3x3() @ p.normal).normalized().x > 0.9), key=lambda p: p.area).index
        m = br.island_mask([door], size, layer="UV_lightmap", faces=lambda o, p: p.index == upper)
        step = np.zeros_like(w)
        for k in range(5):  # soft from its rim in: nothing of the grooves beside it
            m = shrink(m)
            step = np.maximum(step, m * min(1.0, k / 3))
        w = np.maximum(w, step)
    weight[name] = w
    print("WEIGHT", name, f"{w.mean():.4f}", flush=True)

for pre, js in KINDS.items():
    was, new = (json.load(open(os.path.join(d, f"{js}.json"))) for d in (WAS, bl.OUT))
    for key, m in new.items():
        a = png(os.path.join(WAS, f"{pre}_{key}.png")) ** bl.POWER * was[key]["scale"]
        b = png(os.path.join(bl.OUT, f"{pre}_{key}.png")) ** bl.POWER * m["scale"]
        w = weight[m["set"]][..., None]
        out = a * (1 - w) + b * w
        m["scale"] = was[key]["scale"]
        size = out.shape[0]
        enc = bpy.data.images.new("ENC", size, size, alpha=False, float_buffer=False)
        enc.colorspace_settings.name = "Non-Color"
        enc.pixels.foreach_set(np.dstack([np.clip(out / m["scale"], 0, 1) ** (1 / bl.POWER), np.ones((size, size))]).astype(np.float32).ravel())
        enc.filepath_raw, enc.file_format = os.path.join(bl.OUT, f"{pre}_{key}.png"), "PNG"
        enc.save()
        bpy.data.images.remove(enc)
        f = bpy.data.images.new("LM", size, size, alpha=True, float_buffer=True)
        f.colorspace_settings.name = "Linear Rec.709"
        f.pixels.foreach_set(np.dstack([out, np.ones((size, size))]).astype(np.float32).ravel())
        bl.write_exr(f, os.path.join(bl.OUT, f"{pre}_{key}.exr"))
        bpy.data.images.remove(f)
        print("SETTLED", pre, key, f"{np.abs(out - a).mean() / a.mean():.4f}", flush=True)
    json.dump(new, open(os.path.join(bl.OUT, f"{js}.json"), "w"), indent=2)
for f in glob.glob(os.path.join(bl.OUT, "*.noisy.exr")):
    os.remove(f)  # (those of these bakes only: the older ones are in before-keepsakes)
print("SETTLE DONE", flush=True)
