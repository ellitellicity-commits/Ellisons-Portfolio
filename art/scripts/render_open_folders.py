"""The folders open in the visitor's hands, for the flat house (owner, 2026-12-25: the same popup everywhere, no more beige
panel): what the 3D room does with the real ones (src/room3d/folders.ts), as pictures.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/render_open_folders.py [-- --only folder_01]

build_open_folder.py's folder in each hanging folder's own card, and build_hero_folder.py's for Runonrise. Each twice: open
like a book, WIDE metres round its hinge (src/house/folder-place.ts has the same numbers), and for a narrow window one tall
side of it (<id>-tall; the page stretches its middle). Writes art/exports/house2d/raw/folders-open/<name>.png, then
scripts/compose-open-folders.ts. Reads the scene, never saves it.
"""
import os
import sys

import bpy

sys.path.insert(0, "/Users/eldigardonaz/Portfolio-Forge/art/scripts")
from folder_parts import W, outline, slab  # noqa: E402
from toy_parts import D, shoot  # noqa: E402

ONLY = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else None
OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/folders-open"
WIDE, MID = (0.58, 0.35), 0.01  # metres seen, and its middle's height
TALL = (0.282, 0.532)
HERO = "folder_00_runonrise"
ids = sorted(o.name for o in D["folder_box"].children if o.name.startswith("folder_") and o.name[7:9].isdigit())
col = bpy.data.collections.new("open_folders_tmp")
shots = {}


def card_of(name):
    """The hanging folder's own card, as the 3D room finds it."""
    for o in D[name].children_recursive:
        for s in getattr(o, "material_slots", []):
            if s.material and s.material.name.startswith("MAT_folder"):
                return s.material
    raise SystemExit(f"no card on {name}")


bsdf = lambda m: next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
for i in ids:
    if ONLY and i not in ONLY:
        continue
    hero = i == HERO
    src = [o for o in bpy.data.collections["FOLDER_hero_open" if hero else "FOLDER_open"].objects if not o.name.endswith("__mark")]
    if hero:
        card = bpy.data.materials["MAT_hero_open"]
    else:
        card = bpy.data.materials["MAT_open_folder"].copy()
        bsdf(card).inputs["Base Color"].default_value = bsdf(card_of(i)).inputs["Base Color"].default_value
    names = []
    for o in src:
        me = o.data.copy()
        for k, m in enumerate(me.materials):
            if m.name.startswith("MAT_open_folder"):
                me.materials[k] = card
        n = f"{i}__{o.name.split('__')[1]}"
        D.new(f"openfolder__{n}", me)
        names.append(n)
    shots[i] = (names, (0, 0, 0), *WIDE, 1740, MID)
    # one tall side: its tab at the right, across from the way back
    w, h = W / 2, 0.25
    side = outline(-w, -h, w, h, 0.008, None if hero else (0.03, 0.11, 0.018))
    slab(col, f"openfolder__{i}__tall", [(side, 0, 0.003 if hero else 0.0012, 0)], card)
    tall = [f"{i}__tall"]
    if hero:
        c = bpy.data.curves.new("edge", "CURVE")
        c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", 0.0019, 2
        s = c.splines.new("POLY")
        s.points.add(len(side) - 1)
        s.use_cyclic_u = True
        for q, (x, z) in zip(s.points, side):
            q.co = (x, 0.0015, z, 1)
        c.materials.append(bpy.data.materials["MAT_brass"])
        D.new(f"openfolder__{i}__tall_edge", c)  # (the book has an __edge of its own)
        tall.append(f"{i}__tall_edge")
    shots[f"{i}-tall"] = (tall, (0, 0, 0), *TALL, 640, 0.008)
shoot(shots, OUT, "openfolder__", None)
print("OPEN FOLDERS DONE", len(shots), flush=True)
