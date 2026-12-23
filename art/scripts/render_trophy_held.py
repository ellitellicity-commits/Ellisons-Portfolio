"""The trophies held up to the visitor for the flat house, and the brass plaque their words are cut in (Step 5, #80, #100).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
        --python art/scripts/render_trophy_held.py -- --mood lamplit [--samples 128] [--sheet DIR]
    ... -- --plaque

Each trophy in the room's own light, alone on a clear ground: what the 3D room does with the real ones
(src/room3d/trophy-show.ts). Writes art/exports/house2d/raw/trophies-held/<mood>/<trophy>.png, VIEW_W by VIEW_H metres
with BASE of the picture above its foot (src/house/trophy-held.ts has the same numbers), and plaque.png: a brass plate
with a screw in each corner, made here (scene.blend is only read, never saved).
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1:]
arg = lambda n, d=None: argv[argv.index(n) + 1] if n in argv else d
MOOD, SAMPLES, SHEET = arg("--mood", "lamplit"), int(arg("--samples", "128")), arg("--sheet")
RAW = "/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/trophies-held"
D, C = bpy.data.objects, bpy.data.collections

if "--plaque" in argv:
    sys.path.insert(0, "/Users/eldigardonaz/Portfolio-Forge/art/scripts")
    from toy_parts import add, ball, collection, disc, mat, part, plate, rounded, shoot  # noqa: E402
    import bmesh  # noqa: E402

    collection("TROPHY_plaque", "plaque__")
    brass = mat("MAT_plaque_brass", (0.74, 0.50, 0.19), 0.42, 0.85)
    edge, dark = mat("MAT_plaque_edge", (0.60, 0.37, 0.11), 0.3, 0.95), mat("MAT_plaque_dark", (0.05, 0.03, 0.015), 0.7)
    W, H = 0.30, 0.18
    bm = bmesh.new()
    rounded(bm, (W, 0.008, H), (0, 0, 0), 0.0035, 1)
    rounded(bm, (W - 0.012, 0.004, H - 0.012), (0, -0.0035, 0), 0.0016, 0)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (W / 2 - 0.017), sz * (H / 2 - 0.017)
            add(bm, ball, (x, -0.0052, z), (0.0052, 0.0026, 0.0052), idx=1)
            rounded(bm, (0.0074, 0.0008, 0.0012), (x, -0.0077, z), 0.0002, 2, Euler((0, sx * sz * 0.6, 0)).to_matrix().to_4x4())
    part("plate", bm, [brass, edge, dark])
    shoot({"plaque": ("plate", (0, 0, 0), W * 1.02, H * 1.02 * 1.0, 1100, 0)}, SHEET or RAW, "plaque__")
    sys.exit()

OUT = SHEET or f"{RAW}/{MOOD}"
os.makedirs(OUT, exist_ok=True)
VIEW_W, VIEW_H, BASE, DOWN, TURN = 0.21, 0.275, 0.07, 6, -14
sc = bpy.data.scenes["House2D"]
bpy.context.window.scene = sc
_src = open("/Users/eldigardonaz/Portfolio-Forge/art/scripts/build_lighting.py").read()
exec(_src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', ""))
set_mood(sc, MOOD)  # noqa: F821
for o in sc.objects:
    o.visible_camera = False
FOOT = Vector((1.5, -0.1, 0.9))
cam = D.new("held_cam", bpy.data.cameras.new("held_cam"))
sc.collection.objects.link(cam)
cam.data.sensor_fit, cam.data.angle, cam.data.clip_start = "VERTICAL", math.radians(22), 0.02
cam.location = FOOT + Vector((0, -VIEW_H / 2 / math.tan(math.radians(11)), (0.5 - BASE) * VIEW_H))
cam.rotation_euler = (math.pi / 2, 0, 0)
sc.camera = cam
r = sc.render
r.engine = "CYCLES"
sc.cycles.samples, sc.cycles.use_denoising = SAMPLES, True
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "METAL"
sc.cycles.device = "GPU"
r.resolution_y, r.resolution_x, r.resolution_percentage = 1100, round(1100 * VIEW_W / VIEW_H), 50 if SHEET else 100
r.use_border = r.use_crop_to_border = False
r.film_transparent, r.use_persistent_data = True, True
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "8"
for t in ("trophy_1_cup", "trophy_2_bolt", "trophy_3_plaque", "trophy_4_medal"):
    root = D[t]
    was = root.matrix_world.copy()
    kin = [root, *root.children_recursive]
    for o in kin:
        o.visible_camera = True
    root.matrix_world = Matrix.Translation(FOOT) @ Euler((math.radians(DOWN), 0, math.radians(TURN))).to_matrix().to_4x4() @ Matrix(((*was.to_3x3()[0], 0), (*was.to_3x3()[1], 0), (*was.to_3x3()[2], 0), (0, 0, 0, 1)))
    r.filepath = f"{OUT}/{t}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    root.matrix_world = was
    for o in kin:
        o.visible_camera = False
    print("DONE", MOOD, t, flush=True)
print("TROPHIES HELD DONE", MOOD, flush=True)
