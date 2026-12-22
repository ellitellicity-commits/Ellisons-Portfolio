"""The desk laptop turning and opening in the flat house (Step 5, #80, object 13). Desktop artboard only: on
phones the panel covers the desk, and the laptop's screen is in the panel.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
        --python art/scripts/render_laptop_frames.py -- --mood lamplit [--samples 128] [--quad]

As render_desk_frames.py, with the same moves as the 3D room's (src/room3d/laptop.ts):
- desk_laptop__open_1..4   crops through the desk close-up's own camera: it turns 10 degrees and opens
- desk_laptop__open.png    a full frame looking straight at the open laptop's display, the keyboard under it: the
                           display is an upright rectangle, so the live screen on it stays sharp. The 3D camera
                           goes to the same place (camera.ts, SHOTS.desk_laptop: the SHOT line printed here)
Writes art/exports/house2d/raw/closeup/desk/desktop/<mood>/laptop/ and laptop.json (the crops' rect and the
display's corners in SHOT, as fractions). --quad: only laptop.json. Reads scene.blend and never saves it.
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
argv = sys.argv[sys.argv.index("--") + 1:]
sys.argv = [*sys.argv[: sys.argv.index("--")], "--", "--closeup", "desk", "--artboard", "desktop", *argv]
exec(open(f"{REPO}/art/scripts/render_closeup.py").read().split("\nparts = {}\n")[0])

FRAMES = f"{OUT}/laptop"  # noqa: F821
os.makedirs(FRAMES, exist_ok=True)
D = bpy.data.objects
ROOT, LID, SHOWN = D["desk_laptop"], D["desk_laptop__lid"], D["desk_laptop__display"]
TURN, OPEN = -9, -120  # degrees (laptop.ts): square to the room, and far enough back to look at the screen from above
LENS, WIDE, MIDDLE = 38, 0.6, 0.47  # the shot, straight at the display: it takes 60% of the width, its middle 47% down
STEPS = [(0.55, 0.06), (1, 0.32), (1, 0.7), (1, 1)]  # how far it has turned, how far it is open
home = {o.name: o.matrix_basis.copy() for o in (ROOT, LID)}
R = ROOT.matrix_world.copy()
HINGE = R @ Matrix.Translation((0, 0.106, 0.0085))
lid_home = LID.matrix_world.copy()


def pose(turn, opened):
    ROOT.matrix_basis, LID.matrix_basis = home[ROOT.name], home[LID.name]
    bpy.context.view_layer.update()
    LID.matrix_world = HINGE @ Matrix.Rotation(math.radians(OPEN * opened), 4, "X") @ HINGE.inverted() @ lid_home
    bpy.context.view_layer.update()
    ROOT.matrix_world = R @ Matrix.Rotation(math.radians(TURN * turn), 4, "Z")
    bpy.context.view_layer.update()


def uv(c, points):
    return [(p.x, 1 - p.y) for p in (world_to_camera_view(sc, c, q) for q in points)]  # noqa: F821


laptop = [o for o in [ROOT, *ROOT.children_recursive] if o.type == "MESH" and not o.hide_render and not o.name.endswith("__rt")]
corners = lambda: [o.matrix_world @ Vector(c) for o in laptop for c in o.bound_box]
seen = []
for step in [(0, 0), *STEPS]:
    pose(*step)
    seen += uv(cam, corners())  # noqa: F821
px = lambda v, n: round(max(0.0, min(1.0, v)) * n) / n
mx, my = 0.02, 0.02 * W_PX / H_PX  # noqa: F821
rect = [px(min(p[0] for p in seen) - mx, W_PX), px(min(p[1] for p in seen) - my, H_PX),  # noqa: F821
        px(max(p[0] for p in seen) + mx, W_PX), px(max(p[1] for p in seen) + my, H_PX)]  # noqa: F821

cd = bpy.data.cameras.new("CAM_laptop_open")
near = bpy.data.objects.new("CAM_laptop_open", cd)
sc.collection.objects.link(near)  # noqa: F821
cd.lens, cd.sensor_width, cd.clip_start = LENS, 36.0, 0.02
pose(1, 1)
# the display's own corners: its face looks out of the lid's inside (down, when shut)
v = [w.co for w in SHOWN.data.vertices]
x0, x1, y0, y1, z = min(p.x for p in v), max(p.x for p in v), min(p.y for p in v), max(p.y for p in v), min(p.z for p in v)
M = SHOWN.matrix_world
a, b, c, d = (M @ Vector(p) for p in ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)))
up, side = (a - d).normalized(), (b - a).normalized()
out = side.cross(up)
away = (b - a).length / WIDE / (36.0 / LENS)
look = (a + c) / 2 - up * (0.5 - MIDDLE) * away * (36.0 / LENS) * H_PX / W_PX  # noqa: F821
near.matrix_world = Matrix((side, up, out)).transposed().to_4x4()
near.location = look + out * away
bpy.context.view_layer.update()
print("SHOT pos", [round(v, 4) for v in near.location], "target", [round(v, 4) for v in look], flush=True)
# shut, its near edge (y0) is by the front; open, that edge is at the top
quad = uv(near, [M @ Vector(p) for p in ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))])
box = uv(near, corners())
print("QUAD", [[round(a, 4) for a in p] for p in quad], "LAPTOP", [round(f(p[i] for p in box), 3) for i in (0, 1) for f in (min, max)], flush=True)
json.dump({"rect": rect, "quad": quad}, open(f"{OUT}/laptop.json", "w"), indent=1)  # noqa: F821

if "--quad" not in argv:
    t0 = time.time()
    r.use_persistent_data = True  # noqa: F821
    x0, y0, x1, y1 = rect
    r.use_border, r.use_crop_to_border = True, True  # noqa: F821
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0  # noqa: F821
    for i, step in enumerate(STEPS):
        pose(*step)
        r.filepath = f"{FRAMES}/desk_laptop__open_{i + 1}.png"  # noqa: F821
        bpy.ops.render.render(write_still=True, scene=sc.name)  # noqa: F821
    r.use_border = r.use_crop_to_border = False  # noqa: F821
    sc.camera = near  # noqa: F821
    r.filepath = f"{FRAMES}/desk_laptop__open.png"  # noqa: F821
    bpy.ops.render.render(write_still=True, scene=sc.name)  # noqa: F821
    print("FRAMES DONE laptop", MOOD, f"{time.time() - t0:.0f}s", flush=True)  # noqa: F821
