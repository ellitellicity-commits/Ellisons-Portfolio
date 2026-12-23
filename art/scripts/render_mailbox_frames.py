"""The mailbox up close in the flat house: its faces, and its flap, letter and flag (Step 5, #80, #100).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
        --python art/scripts/render_mailbox_frames.py -- --artboard desktop --mood lamplit [--samples 128] [--sheet]

Through CAM_closeup_mailbox_<artboard> (build_closeups.py), the 3D camera's own place (camera.ts, SHOTS.mailbox;
printed here). Writes art/exports/house2d/raw/closeup/mailbox/<artboard>/<mood>/:
- closeup.png          the whole view: shut, its face at rest
- frames/<body>.png    the mailbox alone, cropped: BODIES
- frames/<face>.png    its face alone, cropped: FACES, for the flap shut and for the flap open (__o)
- frames.json          each frame's rect (fractions, x0 y0 x1 y1)
--sheet: small and quick, a look at each face (scratch only). Reads scene.blend and never saves it.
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
sys.argv = [*sys.argv[: sys.argv.index("--")], "--", "--closeup", "mailbox", *argv]
exec(open(f"{REPO}/art/scripts/render_closeup.py").read().split("\nparts = {}\n")[0])

D = bpy.data.objects
FRAMES = f"{OUT}/frames"  # noqa: F821
os.makedirs(FRAMES, exist_ok=True)
P = lambda n: D[f"mailbox__{n}"]
ALL = ("eyes", "smile", "shine", "brow_l", "brow_r", "eyes_shut", "eyes_happy", "mouth_small", "mouth_open", "mouth_grin", "mouth_worried")
K = 0.150 / 104  # one unit of the icon it is made from, m
# eyes, mouth, brows (up, in icon units; tilt, degrees, inner ends up), where the eyes look (icon units right, down)
FACES = {
    "rest": ("eyes", "smile", 0, 0, (0, 0)),
    "talk_1": ("eyes", "mouth_small", 0.8, 0, (0, 0)),
    "talk_2": ("eyes", "mouth_open", 1.4, 0, (0, 0)),
    "blink": ("eyes_shut", "smile", -0.6, 0, (0, 0)),
    "happy": ("eyes_happy", "mouth_grin", 1.8, 0, (0, 0)),
    "happy_talk": ("eyes_happy", "mouth_open", 1.8, 0, (0, 0)),
    "look": ("eyes", "smile", 1.2, 0, (2.2, 1.0)),
    "worried": ("eyes", "mouth_worried", 1.4, 17, (0.8, 0)),
    "worried_talk": ("eyes", "mouth_small", 1.8, 17, (0.8, 0)),
}
SHUT = ("talk_1", "talk_2", "blink", "happy", "happy_talk")
OPENED = ("talk_1", "talk_2", "blink", "look", "worried", "worried_talk")
# flap (degrees), letter (m up; None: taken out), flag (degrees), face
BODIES = {
    "open_1": (-36, 0, 0, "rest"), "open_2": (-80, 0, 0, "rest"), "letter_1": (-110, 0.022, 0, "talk_1"), "letter_2": (-110, 0.052, 0, "talk_1"),
    "taken": (-110, None, 0, "rest"), "flag_1": (0, None, -48, "happy"), "sent": (0, None, -90, "happy"),
}
home = {n: D[n].matrix_basis.copy() for n in ("mailbox__flap", "mailbox__flag", "mailbox__letter", *(f"mailbox__{a}" for a in ALL))}
for n in ALL:
    P(n).hide_viewport = False
# the front door is behind it, and is shut (owner, 2026-12-22, #101)
D["door"].rotation_euler.z = 0


def face(name):
    eyes, mouth, up, tilt, (dx, dy) = FACES[name]
    for n in ALL:
        P(n).matrix_basis = home[f"mailbox__{n}"]
        P(n).hide_render = not (n in (eyes, mouth, "brow_l", "brow_r") or (n == "shine" and eyes == "eyes"))
    for n in ("eyes", "shine"):
        P(n).matrix_basis = Matrix.Translation((dx * K, 0, -dy * K)) @ home[f"mailbox__{n}"]
    for n, s in (("brow_l", -1), ("brow_r", 1)):
        c = sum((Vector(b) for b in P(n).bound_box), Vector()) / 8
        P(n).matrix_basis = Matrix.Translation((0, 0, up * K)) @ Matrix.Translation(c) @ Matrix.Rotation(math.radians(tilt * s), 4, "Y") @ Matrix.Translation(-c) @ home[f"mailbox__{n}"]


def body(flap, letter, flag, f):
    D["mailbox__flap"].matrix_basis = home["mailbox__flap"] @ Matrix.Rotation(math.radians(flap), 4, "X")
    D["mailbox__flag"].matrix_basis = home["mailbox__flag"] @ Matrix.Rotation(math.radians(flag), 4, "X")
    D["mailbox__letter"].hide_render = letter is None
    D["mailbox__letter"].matrix_basis = Matrix.Translation((0, 0, letter or 0)) @ home["mailbox__letter"]
    face(f)
    bpy.context.view_layer.update()


def seen(objs):
    return [(p.x, 1 - p.y) for p in (world_to_camera_view(sc, cam, o.matrix_world @ Vector(c)) for o in objs for c in o.bound_box)]  # noqa: F821


def around(points, m):
    lo = [min(p[i] for p in points) for i in (0, 1)]
    hi = [max(p[i] for p in points) for i in (0, 1)]
    n = (W_PX, H_PX)  # noqa: F821
    my = m * W_PX / H_PX  # noqa: F821
    return [round(max(0, min(1, v)) * n[i % 2]) / n[i % 2] for i, v in enumerate((lo[0] - m, lo[1] - my, hi[0] + m, hi[1] + my))]


whole = []
meshes = [o for o in [D["mailbox"], *D["mailbox"].children_recursive] if o.type == "MESH" and not o.name.endswith("__rt") and not o.name.startswith(("CUT_", "archive_")) and o.name != "mailbox__envelope"]
for b in [(0, 0, 0, "rest"), *BODIES.values()]:
    body(*b)
    whole += seen(meshes)
body(0, 0, 0, "rest")
RECT = around(whole, 0.02 if ARTBOARD == "desktop" else 0.03)  # noqa: F821
FACE = around(seen([P(n) for n in ALL if n != "shine"] + [P("cheeks")]), 0.012 if ARTBOARD == "desktop" else 0.02)  # noqa: F821
print("SHOT", ARTBOARD, "pos", [round(v, 4) for v in cam.location], "look", [round(v, 4) for v in (cam.matrix_world.to_quaternion() @ Vector((0, 0, -1)))], flush=True)  # noqa: F821
slot = [world_to_camera_view(sc, cam, D["mailbox__letter"].matrix_world @ Vector(c)) for c in D["mailbox__letter"].bound_box]  # noqa: F821
print("RECT", [round(v, 3) for v in RECT], "FACE", [round(v, 3) for v in FACE], "LETTER", [round(f(p[i] for p in slot), 3) for i in (0, 1) for f in (min, max)], flush=True)


def shoot(path, rect=None):
    r.use_border = r.use_crop_to_border = rect is not None  # noqa: F821
    if rect:
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = rect[0], rect[2], 1 - rect[3], 1 - rect[1]  # noqa: F821
    r.filepath = path  # noqa: F821
    bpy.ops.render.render(write_still=True, scene=sc.name)  # noqa: F821


r.use_persistent_data = True  # noqa: F821
# a little of a portrait's depth: what is far behind it is soft (the flat house only)
cam.data.dof.use_dof, cam.data.dof.aperture_fstop = True, 5.6  # noqa: F821
cam.data.dof.focus_distance = (cam.location - D["mailbox__smile"].matrix_world @ Vector((0, -0.035, 0.12))).length  # noqa: F821
t0 = time.time()
if "--sheet" in argv:
    r.resolution_percentage = 40  # noqa: F821
    out = argv[argv.index("--sheet") + 1]
    shoot(f"{out}/mb_{ARTBOARD}.png")  # noqa: F821
    if ARTBOARD == "desktop":  # noqa: F821
        r.resolution_percentage = 45  # noqa: F821
        for n in ("happy", "happy_talk", "look", "worried"):
            body(0, 0, 0, n)
            shoot(f"{out}/mbf_{n}.png", FACE)
        for n in ("letter_2", "sent"):
            body(*BODIES[n])
            shoot(f"{out}/mbb_{n}.png", RECT)
else:
    shoot(f"{OUT}/closeup.png")  # noqa: F821
    rects = {}
    for n, b in BODIES.items():
        body(*b)
        shoot(f"{FRAMES}/{n}.png", RECT)
        rects[n] = RECT
    for tail, base, names in (("", (0, 0, 0), SHUT), ("__o", (-110, None, 0), OPENED)):
        for n in names:
            body(*base, n)
            shoot(f"{FRAMES}/{n}{tail}.png", FACE)
            rects[f"{n}{tail}"] = FACE
    json.dump(rects, open(f"{OUT}/frames.json", "w"), indent=1)  # noqa: F821
print("FRAMES DONE mailbox", ARTBOARD, MOOD, f"{time.time() - t0:.0f}s", flush=True)  # noqa: F821
