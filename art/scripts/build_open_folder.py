"""The folder that opens in the visitor's hands in the 3D room (Step 5, #80, object 15, #100; owner, 2026-12-22: "take
that folder out, and in that folder is all the directories, files, README being a standout colourful paper").

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/build_open_folder.py

A card folder that opens like a book, in the hanging folders' own materials: a back with a tab, a cover on its left edge,
loose sheets inside the cover (the directories and files lie on them) and the README's coloured sheet on the back,
under a brass clip. In metres, facing -y, its hinge on the z axis, open. Kept in the collection FOLDER_open, not in any
scene; export_folders.py makes the 3D file from it. Saves scene.blend. Safe to run again.
"""
import math
import os
import random
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from folder_parts import H, M, SHEET_H, SHEET_W, W, mat, outline, slab  # noqa: E402

CARD, README = mat("MAT_open_folder", "#6B7A2F", 0.6), mat("MAT_readme_sheet", "#FFD23F", 0.8)
PAPER, BRASS = M["MAT_paper"], M["MAT_brass"]
col = bpy.data.collections.get("FOLDER_open") or bpy.data.collections.new("FOLDER_open")
col.use_fake_user = True
for o in list(col.objects):
    bpy.data.meshes.remove(o.data, do_unlink=True)  # (the object goes with it, and its name is free again)


random.seed(15)
h, sh, m = H / 2, SHEET_H / 2, (W - SHEET_W) / 2
slab(col, "open_folder__back", [(outline(0, -h, W, h, 0.008, (0.165, 0.245, 0.02)), 0, 0.0012, 0)], CARD)
slab(col, "open_folder__cover", [(outline(-W, -h, 0, h, 0.008), 0, 0.0012, 0)], CARD)
sheets = lambda s, n: [(outline(s * W / 2 - SHEET_W / 2, -sh, s * W / 2 + SHEET_W / 2, sh, 0.0015), -0.0006 * (i + 1), 0.0003, random.uniform(-1.3, 1.3) if i < n - 1 else 0) for i in range(n)]
slab(col, "open_folder__pages", sheets(-1, 4), PAPER)
slab(col, "open_folder__under", sheets(1, 3)[:2], PAPER)
slab(col, "open_folder__readme", [(outline(W / 2 - SHEET_W / 2, -sh, W / 2 + SHEET_W / 2, sh, 0.0015), -0.0019, 0.0003, 0)], README)
# the clip that holds the README: a wire bent round, over the sheet's top edge
c = bpy.data.curves.new("open_folder__clip", "CURVE")
c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u = "3D", 0.0006, 2, 4
s = c.splines.new("POLY")
arc = lambda cx, cz, r, a0, a1: [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / 8)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / 8))) for i in range(9)]
path = [(-0.0032, -0.004)] + arc(0, 0.012, 0.0032, 180, 0) + arc(-0.0007, -0.012, 0.0039, 0, -180) + arc(-0.0002, 0.0095, 0.0044, 180, 60)
s.points.add(len(path) - 1)
for p, (x, z) in zip(s.points, path):
    p.co = (0.036 + x, -0.0027, sh + z - 0.006, 1)
tmp = bpy.data.objects.new("tmp", c)
bpy.context.scene.collection.objects.link(tmp)
bpy.context.view_layer.update()
me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
bpy.data.objects.remove(tmp, do_unlink=True)
bpy.data.curves.remove(c)
me.name = "open_folder__clip"
me.materials.clear()
me.materials.append(BRASS)
col.objects.link(bpy.data.objects.new("open_folder__clip", me))

bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
print("open folder built and saved:", [f"{o.name} {len(o.data.polygons)}" for o in col.objects])
