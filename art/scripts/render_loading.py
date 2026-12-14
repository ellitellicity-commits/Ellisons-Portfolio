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
light. The moving layer (the swaying grass) never cuts holes in the layers behind. The birds and
the falling petal are never in a layer: bird_0 alone is rendered over its six flap frames, and
loading_petal_fall over its eight tumble frames, for the sprite sheets. manifest.json also carries
the sign panel's corners on screen, where the HTML sign sits, and the falling petals' paths: each
starts at blossom the camera can see and lands on the ground straight below, a little downwind
(owner, 2026-12-13: petals fall from the trees to the grass).

scripts/compose-loading.ts makes the desktop (1920 wide) and phone (central 9:16) layers.
"""
import json
import math
import os
import random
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
    "path": ["LOADING_path", "LOADING_lamps"],   # the street lamps stand on the path's verges
    "trees_left": ["LOADING_trees_left"],
    "trees_right": ["LOADING_trees_right"],
    "signpost": ["LOADING_signpost"],
    "foreground": ["LOADING_foreground"],
}
lcs = {lc.name: lc for lc in vl.layer_collection.children}
ALL_LAYER_COLS = {c for cols in LAYERS.values() for c in cols}


# Layers that move on the page (the grass sways) must not cut holes in the layers behind them, or
# the holes would show as they move: they are left out of other layers' renders instead. The birds
# and the falling petal are never in a layer: each is rendered alone into a sprite sheet.
MOVING = {"LOADING_foreground"}
SPRITES = {"LOADING_birds", "LOADING_petals_air"}


def setup(layer):
    own = set(LAYERS[layer])
    for name, lc in lcs.items():
        if name.startswith("LOADING_library"):
            continue
        lc.holdout = False
        if name in SPRITES:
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

# the sign panel's corners (the page's unpainted copy of the rendered words lies on them)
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

# falling petals: where each starts (visible blossom) and lands (the ground below), and its sprite
VFOV2 = 2 * math.tan(math.atan(cam.data.sensor_width * 9 / 16 / 2 / cam.data.lens))   # frame height / depth
HFOV2 = VFOV2 * 16 / 9
if not ONLY or "petals" in ONLY:
    for name, lc in lcs.items():     # the whole scene back (the bird sheet left only the birds on)
        if not name.startswith("LOADING_library"):
            lc.exclude = name in SPRITES
            lc.holdout = False
    for o in bpy.data.collections["LOADING_birds"].all_objects:
        o.hide_render = False
    sc.frame_set(1)
    dg = evaluated()
    cam_e = cam.evaluated_get(dg)
    eye = cam_e.matrix_world.translation
    fwd = (cam_e.matrix_world.to_quaternion() @ Vector((0, 0, -1))).normalized()
    island = bpy.data.objects["loading__island"].evaluated_get(dg)
    inv = island.matrix_world.inverted()

    def depth(p):
        return (p - eye).dot(fwd)

    def land(x, y):
        ok, loc, _n, _i = island.ray_cast(inv @ Vector((x, y, 60.0)), (inv.to_3x3() @ Vector((0, 0, -1))).normalized())
        return (island.matrix_world @ loc) if ok else None

    rng = random.Random(2026)
    pool = []
    for cn in ("LOADING_trees_left", "LOADING_trees_right", "LOADING_trees_back"):
        for o in bpy.data.collections[cn].all_objects:
            if o.type != "MESH" or not (3.0 < o.location.y < 42.0):
                continue
            oe = o.evaluated_get(dg)
            me, mw = oe.data, oe.matrix_world
            bl = {i for i, m in enumerate(me.materials) if m and "blossom" in m.name}
            faces = [f for f in me.polygons if f.material_index in bl]
            for f in rng.sample(faces, min(len(faces), 60)):
                pool.append(mw @ f.center)
    rng.shuffle(pool)
    paths = []
    for p in pool:
        x0, y0 = screen(p)
        if not (0.0 < x0 < 1.0 and 0.0 < y0 < 0.56):
            continue
        hit, loc, *_ = sc.ray_cast(dg, eye, (p - eye).normalized(), distance=(p - eye).length + 0.5)
        if not hit or (loc - p).length > 0.35:       # hidden behind something nearer: not seen to let go
            continue
        g = land(p.x + rng.uniform(-0.8, 0.8), p.y + rng.uniform(-0.3, 0.3))
        if g is None or p.z - g.z < 1.5:
            continue
        g.z += 0.03
        x1, y1 = screen(g)
        if not (0.0 < x1 < 1.0 and y1 < 1.0):
            continue
        d = depth(p)
        paths.append({"from": [x0, y0], "to": [x1, y1], "depth": round(d, 2),
                      "fall_m": round(p.z - g.z, 2),
                      "sway": round(rng.uniform(0.25, 0.5) / (d * HFOV2), 5),     # fraction of frame width
                      "speed": round(rng.uniform(0.45, 0.7), 3)})                 # m/s: sakura drift down slowly
    manifest["petal_pool"] = paths
    print("petal paths:", len(paths))

    # the sprite: loading_petal_fall alone, eight frames, one square cell around its tumble
    petal = bpy.data.objects["loading_petal_fall"]
    for name, lc in lcs.items():
        if not name.startswith("LOADING_library"):
            lc.exclude = name != "LOADING_petals_air"
            lc.holdout = False
    r.film_transparent = True
    xs, ys = [], []
    for f in range(1, 9):
        sc.frame_set(f)
        pe = petal.evaluated_get(evaluated())
        for c in pe.bound_box:
            x, y = screen(pe.matrix_world @ Vector(c))
            xs.append(x)
            ys.append(y)
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    side = max((max(xs) - min(xs)) * r.resolution_x, (max(ys) - min(ys)) * r.resolution_y) * 1.08
    hw, hh = side / 2 / r.resolution_x, side / 2 / r.resolution_y
    r.use_border, r.use_crop_to_border = True, True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = cx - hw, cx + hw, 1 - (cy + hh), 1 - (cy - hh)
    for f in range(1, 9):
        sc.frame_set(f)
        render(f"{OUT}/petal_{f}.png")
    r.use_border = False
    # the cell's size in metres at the petal's depth: a falling petal at depth d is this / (d * VFOV2)
    # of the frame's height
    manifest["petal_cell_m"] = round(side / r.resolution_y * depth(petal.matrix_world.translation) * VFOV2, 4)

json.dump(manifest, open(f"{OUT}/manifest.json", "w"), indent=1)
if MOOD == "night":
    undo_night()  # noqa: F821
print("DONE loading", flush=True)
