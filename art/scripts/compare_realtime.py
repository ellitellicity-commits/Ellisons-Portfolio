"""
Step 4 (#44): side-by-side review renders, the full-detail original (left) against its realtime
copy with the baked sheets (right), from the same camera and light. For the owner's look check.

Run headless (never saves the file):
  Blender -b scene.blend --scene Room --python art/scripts/compare_realtime.py -- \
      --group toy-blocks [--objects block_vault,block_golazo26] [--dist 0.45] [--out DIR]
Writes <out>/<group>__<object>.png (two renders side by side) and prints the paths.
"""
import os
import sys

import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


GROUP = arg("--group")
OBJECTS = list(filter(None, (arg("--objects") or "").split(",")))
DIST = float(arg("--dist", "0.45"))
OUT = arg("--out", os.path.join(os.path.dirname(bpy.data.filepath), "art", "textures", "bake", "compare"))
SIZE = int(arg("--size", "480"))
os.makedirs(OUT, exist_ok=True)

room = bpy.data.scenes["Room"]
sc = bpy.data.scenes.new("CMP_render")
sc.render.engine = "CYCLES"
sc.cycles.device = "GPU"
sc.cycles.samples = 48
sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = SIZE
sc.render.film_transparent = False
sc.world = room.world
sc.view_settings.view_transform = room.view_settings.view_transform
sc.view_settings.look = room.view_settings.look
src = bpy.data.collections[f"GLB_{GROUP}"]
rt = bpy.data.collections[f"RT_{GROUP}"]
for c in (src, rt, bpy.data.collections["LIGHT_lamplit"]):
    sc.collection.children.link(c)
cam = bpy.data.objects.new("CMP_cam", bpy.data.cameras.new("CMP_cam"))
cam.data.lens = 50
sc.collection.objects.link(cam)
sc.camera = cam
vl = sc.view_layers[0]


def bounds(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    return lo, hi


tops = OBJECTS or [o.name for o in src.objects if o.parent is None]
for name in tops:
    o = bpy.data.objects[name]
    parts = [o, *o.children_recursive]
    parts = [p for p in parts if p.type in ("MESH", "FONT")] or [o]
    lo, hi = bounds(parts)
    centre = (lo + hi) / 2
    radius = max((hi - lo).length / 2, 0.02)
    d = max(DIST, radius * 3.2)
    eye = centre + Vector((-0.45, -1.0, 0.6)).normalized() * d
    cam.location = eye
    cam.rotation_euler = (centre - eye).to_track_quat("-Z", "Y").to_euler()
    files = []
    for side, show, hide in (("orig", src, rt), ("rt", rt, src)):
        show.hide_render, hide.hide_render = False, True  # headless and never saved: safe to flip
        path = os.path.join(OUT, f"_{side}.png")
        sc.render.filepath = path
        with bpy.context.temp_override(scene=sc):
            bpy.ops.render.render(write_still=True, scene=sc.name)
        files.append(path)
    a = bpy.data.images.load(files[0])
    b = bpy.data.images.load(files[1])
    out = bpy.data.images.new("cmp", SIZE * 2, SIZE)
    import numpy as np
    pa = np.empty(SIZE * SIZE * 4, np.float32); a.pixels.foreach_get(pa)
    pb = np.empty(SIZE * SIZE * 4, np.float32); b.pixels.foreach_get(pb)
    pa = pa.reshape(SIZE, SIZE, 4); pb = pb.reshape(SIZE, SIZE, 4)
    out.pixels.foreach_set(np.concatenate([pa, pb], 1).ravel())
    final = os.path.join(OUT, f"{GROUP}__{name}.png")
    out.filepath_raw = final
    out.file_format = "PNG"
    out.save()
    for im in (a, b, out):
        bpy.data.images.remove(im)
    print("COMPARE", final, flush=True)
