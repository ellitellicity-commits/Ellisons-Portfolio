"""Renders a close-up for the 2D house's drill-in (#50) and works out where each part's button goes.

Run headless, never in the live session (it poses objects while it works):

  /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
      --python art/scripts/render_closeup.py -- --closeup folder_box --artboard phone --mood lamplit \
      [--samples 128]

Writes into art/exports/house2d/raw/closeup/<closeup>/<artboard>/<mood>/ (gitignored):
- closeup.png    the full frame, through CAM_closeup_<closeup>_<artboard>, with the pose applied
- manifest.json  the frame size and, per part, the rect of the part that shows (fractions, x0 y0 x1 y1)

Parts come from the geometry, not from extra renders: each part's screen box. For a stack (the folder
staircase), each folder shows from its top (tab included) down to the top of the folder in front of
it, which hides the rest; the front folder shows down to its own bottom. scripts/compose-closeups.ts encodes the frame for the web
and puts the rects into the layout.
"""
import json
import os
import sys
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
H2D = bpy.data.scenes["House2D"]
assert bpy.context.scene == H2D, "run with: blender -b scene.blend --scene House2D --python ..."

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    flag = f"--{name}"
    return argv[argv.index(flag) + 1] if flag in argv else default


CLOSEUP = arg("closeup", "folder_box")
ARTBOARD = arg("artboard", "phone")
MOOD = arg("mood", "lamplit")
SAMPLES = int(arg("samples", 128))  # as the room's renders
assert ARTBOARD in ("desktop", "phone") and MOOD in ("lamplit", "daylight")
OUT = f"{REPO}/art/exports/house2d/raw/closeup/{CLOSEUP}/{ARTBOARD}/{MOOD}"
os.makedirs(OUT, exist_ok=True)

# the cameras and poses (build_closeups.py), then the mood (build_lighting.py's set_mood)
exec(open(f"{REPO}/art/scripts/build_closeups.py").read())
_src = open(f"{REPO}/art/scripts/build_lighting.py").read()
_src = _src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', "")
exec(_src)
set_mood(H2D, MOOD)  # noqa: F821

sc = H2D
cam = bpy.data.objects[f"CAM_closeup_{CLOSEUP}_{ARTBOARD}"]
sc.camera = cam
W_PX, H_PX = (int(v) for v in cam["render_size"])
r = sc.render
r.resolution_x, r.resolution_y, r.resolution_percentage = W_PX, H_PX, 100
r.use_border = False
r.film_transparent = False
r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGB"
r.image_settings.color_depth = "16"
sc.cycles.seed = 7
sc.cycles.samples, sc.cycles.use_denoising = SAMPLES, True
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    sc.cycles.device = "GPU"
except Exception as e:  # CPU is fine, only slower
    print("GPU not used:", e)

spec = POSES[CLOSEUP]  # noqa: F821
undo = spec["pose"]()
bpy.context.view_layer.update()


def projected(name):
    """Screen box (fractions, y down) of an object and everything under it."""
    o = bpy.data.objects[name]
    pts = []
    for m in [o, *o.children_recursive]:
        if m.type in ("MESH", "FONT", "CURVE") and m.visible_get():
            pts += [m.matrix_world @ Vector(c) for c in m.bound_box]
    uv = [world_to_camera_view(sc, cam, p) for p in pts]
    xs, ys = [p.x for p in uv], [1 - p.y for p in uv]
    clamp = lambda v: max(0.0, min(1.0, v))
    return [clamp(min(xs)), clamp(min(ys)), clamp(max(xs)), clamp(max(ys))]


parts = {}
pairs = spec["parts"]()  # (part id, object name); for a stack, front to back
boxes = [projected(name) for _, name in pairs]
for k, ((pid, _), b) in enumerate(zip(pairs, boxes)):
    # a stack: from its own top down to the top of the part in front (the front one: its bottom)
    bottom = boxes[k - 1][1] if spec.get("stack") and k > 0 else b[3]
    parts[pid] = [round(v, 4) for v in (b[0], b[1], b[2], max(b[1], bottom))]

t = time.time()
r.filepath = f"{OUT}/closeup.png"
bpy.ops.render.render(write_still=True, scene=sc.name)
print(f"RENDERED closeup {CLOSEUP} {ARTBOARD} {MOOD} {time.time() - t:.0f}s", flush=True)


def coverage(pid, name, box):
    """The part's own silhouette (owner, 2026-12-12: the hover highlight should match the item's
    shape, not a box): film transparent, every other object a holdout, glass hidden, cropped to the
    part's box plus a little. The page draws its hover and focus ring from it (CloseUp.tsx)."""
    own = {m.name for m in [bpy.data.objects[name], *bpy.data.objects[name].children_recursive]}
    changed = []
    for o in sc.objects:
        if o.hide_render or o.name in own:
            continue
        if "glass" in o.name or "acrylic" in o.name or o.name.startswith("OUTSIDE_"):
            o.hide_render = True
            changed.append((o, "hide"))
        elif o.type in ("MESH", "FONT", "CURVE"):
            o.is_holdout = True
            changed.append((o, "hold"))
    m = 0.01
    x0, y0, x1, y1 = max(0, box[0] - m), max(0, box[1] - m), min(1, box[2] + m), min(1, box[3] + m)
    r.use_border, r.use_crop_to_border = True, True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    saved = (r.film_transparent, sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces, r.image_settings.color_mode)
    r.film_transparent, r.image_settings.color_mode = True, "RGBA"
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 16, False, 0
    r.filepath = f"{OUT}/mask__{pid}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    r.film_transparent, sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces, r.image_settings.color_mode = saved
    r.use_border = False
    for o, how in changed:
        if how == "hide":
            o.hide_render = False
        else:
            o.is_holdout = False
    return [round(v, 4) for v in (x0, y0, x1, y1)]


masks = {}
for (pid, name), b in zip(pairs, boxes):
    masks[pid] = coverage(pid, name, b)
print(f"MASKS {len(masks)}", flush=True)
undo()

with open(f"{OUT}/manifest.json", "w") as f:
    json.dump({"closeup": CLOSEUP, "artboard": ARTBOARD, "mood": MOOD, "size": [W_PX, H_PX], "parts": parts, "masks": masks}, f, indent=1)
print("wrote", f"{OUT}/manifest.json", "parts:", len(parts))
