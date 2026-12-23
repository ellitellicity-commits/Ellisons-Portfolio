"""The desk papers' own moves in the flat house's close-up of the desk (Step 5, #80, object 12), as frames.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
        --python art/scripts/render_desk_frames.py -- --artboard desktop --mood lamplit [--samples 128] [--only papers_interests]

As render_trophy_frames.py: through the close-up's own camera and light, a crop round one stack part of the way
through its move. The same moves as the 3D room's (src/room3d/desk.ts):
- papers_education__slid_1..3   the top sheet sliding 3 cm toward the visitor from under the clip
- papers_interests__slid_1..3   the same, and the sheets under it fanning out about the clip
Writes art/exports/house2d/raw/closeup/desk/<artboard>/<mood>/frames/<name>.png and frames.json. Reads
scene.blend and never saves it.
"""
import json
import math
import os
import sys
import time

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
from mathutils.geometry import box_fit_2d

REPO = "/Users/eldigardonaz/Portfolio-Forge"
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
sys.argv = [*sys.argv[: sys.argv.index("--")], "--", "--closeup", "desk", *argv] if "--" in sys.argv else sys.argv
exec(open(f"{REPO}/art/scripts/render_closeup.py").read().split("\nparts = {}\n")[0])

FRAMES = f"{OUT}/frames"  # noqa: F821
os.makedirs(FRAMES, exist_ok=True)
D = bpy.data.objects
SLIDE = 0.03
FAN = (-2.6, -1.2, 4.2, 2.0)  # degrees about the clip, the bottom sheet first (desk.ts)
STEPS = (0.4, 0.8, 1.0)
top_of = lambda o: max((o.matrix_world @ Vector(c)).z for c in o.bound_box)

# ---- the Education sheets are one mesh: its top sheet becomes an object of its own, here only
stack = D["papers_education__sheets"]
stack.data = stack.data.copy()
bm = bmesh.new()
bm.from_mesh(stack.data)
high = max(bm.verts, key=lambda v: v.co.z)
piece, todo = {high}, [high]
while todo:
    for e in todo.pop().link_edges:
        for v in e.verts:
            if v not in piece:
                piece.add(v)
                todo.append(v)
top_bm = bm.copy()
top_ids = {v.index for v in piece}
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index in top_ids], context="VERTS")
bmesh.ops.delete(top_bm, geom=[v for v in top_bm.verts if v.index not in top_ids], context="VERTS")
bm.to_mesh(stack.data)
me = stack.data.copy()
top_bm.to_mesh(me)
top_edu = bpy.data.objects.new("papers_education__top", me)
stack.users_collection[0].objects.link(top_edu)
top_edu.parent = stack.parent
bpy.context.view_layer.update()
top_edu.matrix_world = stack.matrix_world.copy()

# the sheets under the list carry a heading each, which it covers: slid down, it would show their cut-off tops
for k in range(1, 5):
    if o := D.get(f"papers_interests__sheet_{k}_heading"):
        o.hide_render = True
shown = lambda root: [o for o in D[root].children_recursive if not o.hide_render and not o.name.endswith("__rt")]
STACKS = {
    "papers_education": (top_edu, [o for o in shown("papers_education") if "__print_" in o.name], []),
    "papers_interests": (D["papers_interests__sheet_5"], [o for o in shown("papers_interests") if "__print_" in o.name],
                         [[o for o in shown("papers_interests") if o.name.startswith(f"papers_interests__sheet_{k}")] for k in range(1, 5)]),
}


def sheet_axes(o):
    pts = [o.matrix_world @ v.co for v in o.data.vertices]
    a = -box_fit_2d([(p.x, p.y) for p in pts])
    a = (a + math.pi / 4) % (math.pi / 2) - math.pi / 4
    if ARTBOARD == "phone":  # noqa: F821  (there they lie turned a quarter, build_closeups.py)
        a += math.pi / 2
    y = Vector((-math.sin(a), math.cos(a), 0))
    mid = sum(pts, Vector()) / len(pts)
    return mid + y * 0.1485, -y  # the middle of its far edge (the clip), and the way out toward the visitor


AXES = {k: sheet_axes(v[0]) for k, v in STACKS.items()}
smooth = lambda x: x * x * (3 - 2 * x)


def slid(name, k):
    top, prints, under = STACKS[name]
    clip, out = AXES[name]
    for o in (top, *prints):
        o.matrix_world = Matrix.Translation(out * SLIDE * k + Vector((0, 0, 0.0005 * k))) @ o.matrix_world
    for deg, objs in zip(FAN, under):
        for o in objs:
            o.matrix_world = Matrix.Translation(clip) @ Matrix.Rotation(math.radians(-deg * k), 4, "Z") @ Matrix.Translation(-clip) @ o.matrix_world


jobs = [(f"{s}__slid_{i + 1}", s, lambda s=s, k=k: slid(s, k)) for s in STACKS for i, k in enumerate(STEPS)]
movers = [o for s in STACKS for o in D[s].children_recursive]
home = {o.name: o.matrix_basis.copy() for o in movers}


def undo():
    for o in movers:
        o.matrix_basis = home[o.name]
    bpy.context.view_layer.update()


def on_screen(objs):
    bpy.context.view_layer.update()
    uv = [world_to_camera_view(sc, cam, o.matrix_world @ Vector(c)) for o in objs for c in o.bound_box]  # noqa: F821
    return [min(p.x for p in uv), min(1 - p.y for p in uv), max(p.x for p in uv), max(1 - p.y for p in uv)]


boxes = {}
for name, what, pose in jobs:
    for moved in (False, True):
        if moved:
            pose()
        b = on_screen(shown(what))
        old = boxes.get(what, b)
        boxes[what] = [min(b[0], old[0]), min(b[1], old[1]), max(b[2], old[2]), max(b[3], old[3])]
    undo()
rects = {}
for what, b in boxes.items():
    mx, my = 0.015, 0.015 * W_PX / H_PX  # noqa: F821
    px = lambda v, n: round(max(0.0, min(1.0, v)) * n) / n
    rects[what] = [px(b[0] - mx, W_PX), px(b[1] - my, H_PX), px(b[2] + mx, W_PX), px(b[3] + my, H_PX)]  # noqa: F821

r.use_border, r.use_crop_to_border = True, True  # noqa: F821
r.use_persistent_data = True  # noqa: F821
only = arg("only")  # noqa: F821
t0 = time.time()
for name, what, pose in jobs:
    if only and what not in only.split(","):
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
print("FRAMES DONE desk", ARTBOARD, MOOD, f"{time.time() - t0:.0f}s", flush=True)  # noqa: F821
