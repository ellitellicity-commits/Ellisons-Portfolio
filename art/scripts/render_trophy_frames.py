"""The trophies' own moves in the flat house's close-up of the shelf (Step 5, #80, object 11), as frames.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
        --python art/scripts/render_trophy_frames.py -- --artboard desktop --mood lamplit [--samples 128] [--only trophy_1_cup,shelf]

Through the close-up's own camera and light (render_closeup.py's setup), so each frame lies exactly on the
close-up: a crop round one trophy with it part of the way through its move, or of the whole shelf for its dip.
- <trophy>__up_1..3  lifting 1 cm and turning 15 degrees toward the camera
- trophy_2_bolt__sway_1..2, trophy_4_medal__sway_1..3  the bolt rocking, the medal swinging
- shelf__dip         the shelf 3 mm down
Writes art/exports/house2d/raw/closeup/trophy_shelf/<artboard>/<mood>/frames/<name>.png and frames.json (the
crops' rects, in fractions). Reads scene.blend and never saves it.
"""
import json
import math
import os
import sys
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
# the close-up's own setup: camera, mood, render settings (everything before it renders anything)
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
sys.argv = [*sys.argv[: sys.argv.index("--")], "--", "--closeup", "trophy_shelf", *argv] if "--" in sys.argv else sys.argv
exec(open(f"{REPO}/art/scripts/render_closeup.py").read().split("\nparts = {}\n")[0])

FRAMES = f"{OUT}/frames"  # noqa: F821
os.makedirs(FRAMES, exist_ok=True)
TROPHIES = ("trophy_1_cup", "trophy_2_bolt", "trophy_3_plaque", "trophy_4_medal")
SWAYS = {  # the parts that sway, from which end, and how far in each frame (degrees)
    "trophy_2_bolt": (("bolt", "enamel", "sparks"), min, (4.0, -2.5)),
    "trophy_4_medal": (("medal", "field", "thunderbird", "thunderbird_details", "ribbon"), max, (9.0, -6.0, 3.0)),
}


def corners(objs):
    bpy.context.view_layer.update()
    return [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]


def meshes(name):
    return [o for o in bpy.data.objects[name].children_recursive if o.type == "MESH" and o.visible_get()]


def on_screen(pts):
    uv = [world_to_camera_view(sc, cam, p) for p in pts]  # noqa: F821
    return [min(p.x for p in uv), min(1 - p.y for p in uv), max(p.x for p in uv), max(1 - p.y for p in uv)]


def lifted(name, k):
    o = bpy.data.objects[name]
    piv = o.matrix_world.translation.copy()
    turn = 15 * k * (1 if cam.matrix_world.translation.x > piv.x else -1)  # noqa: F821
    o.matrix_world = Matrix.Translation(piv + Vector((0, 0, 0.01 * k))) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Translation(-piv) @ o.matrix_world


def swayed(name, deg):
    parts, end, _ = SWAYS[name]
    objs = [bpy.data.objects[f"{name}__{p}"] for p in parts]
    pts = corners(objs)
    piv = Vector(((min(p.x for p in pts) + max(p.x for p in pts)) / 2, sum(p.y for p in pts) / len(pts), end(p.z for p in pts)))
    for o in objs:
        o.matrix_world = Matrix.Translation(piv) @ Matrix.Rotation(math.radians(deg), 4, "Y") @ Matrix.Translation(-piv) @ o.matrix_world


def dipped():
    o = bpy.data.objects["trophy_shelf"]
    o.matrix_world = Matrix.Translation((0, 0, -0.003)) @ o.matrix_world


jobs = []  # (name, what it shows, its pose)
for tid in TROPHIES:
    jobs += [(f"{tid}__up_{i + 1}", tid, lambda t=tid, k=k: lifted(t, k)) for i, k in enumerate((0.45, 0.85, 1.0))]
    jobs += [(f"{tid}__sway_{i + 1}", tid, lambda t=tid, d=d: swayed(t, d)) for i, d in enumerate(SWAYS.get(tid, (0, 0, ()))[2])]
jobs.append(("shelf__dip", "trophy_shelf", dipped))

# each trophy's crop holds it in every frame, with its shadow on the wall and the board round it
movers = [bpy.data.objects["trophy_shelf"], *bpy.data.objects["trophy_shelf"].children_recursive]
home = {o.name: (o.matrix_basis.copy()) for o in movers}


def undo():
    for o in movers:
        o.matrix_basis = home[o.name]
    bpy.context.view_layer.update()


boxes = {}
for name, what, pose in jobs:
    pose()
    b = on_screen(corners(meshes(what)))
    undo()
    old = boxes.get(what, b)
    boxes[what] = [min(b[0], old[0]), min(b[1], old[1]), max(b[2], old[2]), max(b[3], old[3])]
rects = {}
for what, b in boxes.items():
    mx, my = 0.02, 0.02 * W_PX / H_PX  # noqa: F821
    px = lambda v, n: round(max(0.0, min(1.0, v)) * n) / n
    rects[what] = [px(b[0] - mx, W_PX), px(b[1] - my, H_PX), px(b[2] + mx, W_PX), px(b[3] + my, H_PX)]  # noqa: F821

r.use_border, r.use_crop_to_border = True, True  # noqa: F821
r.use_persistent_data = True  # noqa: F821  (the scene stays loaded from one frame to the next)
t0 = time.time()
only = arg("only")  # noqa: F821  (just these trophies' frames; the others stay as they are)
for name, what, pose in jobs:
    if only and name.split("__")[0] not in only.split(","):
        continue
    x0, y0, x1, y1 = rects[what]
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0  # noqa: F821
    pose()
    bpy.context.view_layer.update()
    r.filepath = f"{FRAMES}/{name}.png"  # noqa: F821
    bpy.ops.render.render(write_still=True, scene=sc.name)  # noqa: F821
    undo()
    print(f"FRAME {name} {time.time() - t0:.0f}s", flush=True)
json.dump({name: rects[what] for name, what, _ in jobs}, open(f"{OUT}/frames.json", "w"), indent=1)  # noqa: F821
print("FRAMES DONE", ARTBOARD, MOOD, f"{time.time() - t0:.0f}s", flush=True)  # noqa: F821
