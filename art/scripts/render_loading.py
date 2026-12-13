"""Renders the loading screen layers (ASSETS.md, "Render passes for the loading scene"; Step 3, #41).

  /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Loading \
      --python art/scripts/render_loading.py -- [--samples 128] [--only sky,house] [--percent 100] [--mood night]

--mood night (owner, 2026-12-12: going outside at night) renders the same layers by moonlight
(art/scripts/loading_night.py, applied only for the render) into art/exports/loading/raw_night/,
without the birds (owls are heard, not seen).

One master render per layer at 3840 x 2160 from CAM_loading, into art/exports/loading/raw/
(gitignored, 16-bit PNG): the sky layer is opaque and whole (world sky, sun disc, clouds); every
other layer has a transparent film, and every static collection that is not in it is a holdout, so
each layer is cut exactly where nearer things cover it while all of them still cast shadows and
light. The moving layers (drifting petals, swaying grass) never cut holes in the layers behind.
The birds are never in a layer: bird_0 alone is rendered over its six flap frames for the sprite
sheet. manifest.json also carries the sign panel's corners on screen, where the HTML sign sits.

scripts/compose-loading.ts makes the desktop (1920 wide) and phone (central 9:16) layers.
"""
import json
import os
import sys
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
OUT = f"{REPO}/art/exports/loading/raw"
os.makedirs(OUT, exist_ok=True)
sc = bpy.data.scenes["Loading"]
# Headless, only the active scene is evaluated (camera and object world matrices), so Blender
# must open the file on this scene: --scene Loading.
assert bpy.context.scene == sc, "run with: blender -b scene.blend --scene Loading --python ..."
cam = sc.camera
vl = sc.view_layers[0]

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    if f"--{name}" in argv:
        i = argv.index(f"--{name}")
        return argv[i + 1] if i + 1 < len(argv) else True
    return default


SAMPLES = int(arg("samples", 128))
MOOD = arg("mood", "day")
if MOOD == "night":
    OUT = f"{REPO}/art/exports/loading/raw_night"
    os.makedirs(OUT, exist_ok=True)
    exec(open(f"{REPO}/art/scripts/loading_night.py").read())
    undo_night = set_night(sc)  # noqa: F821
PERCENT = int(arg("percent", 100))
ONLY = set(arg("only", "").split(",")) - {""}

r = sc.render
r.resolution_x, r.resolution_y, r.resolution_percentage = 3840, 2160, PERCENT
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "16"
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.seed = SAMPLES, True, 7
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    sc.cycles.device = "GPU"
except Exception as e:
    print("GPU not used:", e)

# 2D layer -> collections (back to front)
LAYERS = {
    "sky": ["LOADING_sky"],
    "sea": ["LOADING_sea"],
    "house": ["LOADING_house"],
    "trees_back": ["LOADING_trees_back"],
    "path": ["LOADING_path"],
    "trees_left": ["LOADING_trees_left"],
    "trees_right": ["LOADING_trees_right"],
    "signpost": ["LOADING_signpost"],
    "petals_air": ["LOADING_petals_air"],
    "foreground": ["LOADING_foreground"],
}
lcs = {lc.name: lc for lc in vl.layer_collection.children}
ALL_LAYER_COLS = {c for cols in LAYERS.values() for c in cols}


# Layers that move on the page (petals drift, grass sways) must not cut holes in the layers behind
# them, or the holes would show as they move: they are left out of other layers' renders instead.
MOVING = {"LOADING_petals_air", "LOADING_foreground"}


def setup(layer):
    own = set(LAYERS[layer])
    for name, lc in lcs.items():
        if name.startswith("LOADING_library"):
            continue
        lc.holdout = False
        if name == "LOADING_birds":
            lc.exclude = True
        elif layer == "sky":
            # the back layer is whole: nothing in front of it cuts it
            lc.exclude = name not in own
        elif name in MOVING and name not in own:
            lc.exclude = True
        else:
            lc.exclude = False
            lc.holdout = name in ALL_LAYER_COLS and name not in own
    r.film_transparent = layer != "sky"


def render(path):
    r.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print(f"RENDERED {os.path.basename(path)} {time.time() - t:.0f}s", flush=True)


def evaluated():
    return bpy.context.evaluated_depsgraph_get()


def screen(p):
    v = world_to_camera_view(sc, cam.evaluated_get(evaluated()), p)
    return [round(v.x, 5), round(1 - v.y, 5)]


manifest = {"size": [3840, 2160], "layers": list(LAYERS)}

# the sign panel's corners (the HTML sign is placed on them)
panel = bpy.data.objects["loading_signpost__panel"].evaluated_get(evaluated())
me = panel.data
face = max(me.polygons, key=lambda f: f.area)
pts = sorted((screen(panel.matrix_world @ me.vertices[i].co) for i in face.vertices), key=lambda q: q[1])
if len(pts) == 4:
    top, bottom = sorted(pts[:2]), sorted(pts[2:])
    manifest["sign_panel"] = [top[0], top[1], bottom[1], bottom[0]]
else:
    xs, ys = [q[0] for q in pts], [q[1] for q in pts]
    manifest["sign_panel"] = [[min(xs), min(ys)], [max(xs), min(ys)], [max(xs), max(ys)], [min(xs), max(ys)]]

for layer in LAYERS:
    if ONLY and layer not in ONLY:
        continue
    setup(layer)
    sc.frame_set(1)
    render(f"{OUT}/{layer}.png")

# bird sprite sheet: bird_0 alone, six frames, cropped to its flap's bounds
if MOOD != "night" and (not ONLY or "birds" in ONLY):
    for name, lc in lcs.items():
        if not name.startswith("LOADING_library"):
            lc.exclude = name != "LOADING_birds"
    keep = {"loading_bird_0", "loading_bird_0__wing_L", "loading_bird_0__wing_R"}
    hidden = []
    for o in bpy.data.collections["LOADING_birds"].all_objects:
        if o.name not in keep and not o.hide_render:
            o.hide_render = True
            hidden.append(o)
    r.film_transparent = True
    xs, ys = [], []
    for f in range(1, 7):
        sc.frame_set(f)
        dg = evaluated()
        for n in keep:
            oe = bpy.data.objects[n].evaluated_get(dg)
            for c in oe.bound_box:
                x, y = screen(oe.matrix_world @ Vector(c))
                xs.append(x)
                ys.append(y)
    pad = 0.004
    x0, x1, y0, y1 = max(0, min(xs) - pad), min(1, max(xs) + pad), max(0, min(ys) - pad), min(1, max(ys) + pad)
    r.use_border, r.use_crop_to_border = True, True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    for f in range(1, 7):
        sc.frame_set(f)
        render(f"{OUT}/bird_{f}.png")
    r.use_border = False
    manifest["bird_rect"] = [x0, y0, x1, y1]
    for o in hidden:
        o.hide_render = False

json.dump(manifest, open(f"{OUT}/manifest.json", "w"), indent=1)
if MOOD == "night":
    undo_night()  # noqa: F821
print("DONE loading", flush=True)
