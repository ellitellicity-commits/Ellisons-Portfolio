"""The flasks up close for the flat house: each of their faces, and the bubble and the z (Step 5, #80, #100).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
        --python art/scripts/render_flask_frames.py -- --mood lamplit [--samples 96] [--sheet DIR] [--cpu]

A flask held up in front of the visitor in the room's own light, alone on a clear ground: what the 3D room does with the
real one (src/room3d/flask-talk.ts). Writes art/exports/house2d/raw/flasks/<mood>/<flask>_<face>.png, every frame the
same picture size: VIEW_M metres high, the flask's base at BASE of it (src/house/flask-place.ts has the same numbers),
but only its
FACE part after the first, and bubble.png and z.png. --sheet: small and quick, for a look. Reads scene.blend and never saves it.
"""
import math
import os
import sys
import time

import bpy
from mathutils import Euler, Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1:]
arg = lambda n, d=None: argv[argv.index(n) + 1] if n in argv else d
MOOD, SAMPLES, SHEET = arg("--mood", "lamplit"), int(arg("--samples", "96")), arg("--sheet")
OUT = SHEET or f"/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/flasks/{MOOD}"
os.makedirs(OUT, exist_ok=True)
VIEW_M, BASE = 0.2, 0.9
FACE = (0.3, 0.64, 0.74, 0.85)  # every face but the first is only this part of the picture (left, top, right, bottom)
D, C = bpy.data.objects, bpy.data.collections
sc = bpy.data.scenes["House2D"]
bpy.context.window.scene = sc
# the mood, as render_2d.py does it (build_lighting.py's set_mood: the lights, the world, the exposure)
_src = open("/Users/eldigardonaz/Portfolio-Forge/art/scripts/build_lighting.py").read()
exec(_src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', ""))
set_mood(sc, MOOD)  # noqa: F821
FACES = {
    "rest": ("eyes", None), "talk_1": ("eyes", "mouth_small"), "talk_2": ("eyes", "mouth_open"), "blink": ("eyes_shut", None),
    "happy": ("eyes_happy", "mouth_grin"), "happy_talk": ("eyes_happy", "mouth_open"), "yawn": ("eyes_shut", "mouth_yawn"),
}
OWN = {"flask_paper": ("rest", "talk_1", "talk_2", "blink", "happy", "happy_talk"), "flask_ra": ("rest", "talk_1", "talk_2", "blink", "yawn")}
# a little from above, and turned a touch to the page at its right
AT = Matrix.Translation(Vector((1.5, -0.1, 0.95))) @ Euler((math.radians(5), 0, math.radians(9))).to_matrix().to_4x4()
for o in sc.objects:  # the room still lights it, unseen
    o.visible_camera = False
parts = {o.name.split("__")[1]: o for o in C["FLASK_faces"].objects}
for o in parts.values():
    sc.collection.objects.link(o)
    o.hide_render = True
cam = D.new("flask_cam", bpy.data.cameras.new("flask_cam"))
sc.collection.objects.link(cam)
cam.data.sensor_fit, cam.data.angle, cam.data.clip_start = "VERTICAL", math.radians(22), 0.02
back = VIEW_M / 2 / math.tan(math.radians(11))
cam.location, cam.rotation_euler = Vector((1.5, -0.1 - back, 0.95 + (BASE - 0.5) * VIEW_M)), (math.pi / 2, 0, 0)
sc.camera = cam
r = sc.render
r.engine = "CYCLES"
sc.cycles.samples, sc.cycles.use_denoising = SAMPLES, True
if "--cpu" in argv:
    sc.cycles.device, r.threads_mode, r.threads = "CPU", "FIXED", 3
else:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    sc.cycles.device = "GPU"
r.resolution_x, r.resolution_y, r.resolution_percentage = 800, 960, 40 if SHEET else 100
r.use_border = r.use_crop_to_border = False
r.film_transparent, r.use_persistent_data = True, True
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "8"
t0 = time.time()


def shoot(name, rect=None):
    r.use_border = r.use_crop_to_border = rect is not None
    if rect:
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = rect[0], rect[2], 1 - rect[3], 1 - rect[1]
    r.filepath = f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("DONE", MOOD, name, f"{time.time() - t0:.0f}s", flush=True)


for f, faces in OWN.items():
    root = D[f]
    for o in [root, *root.children_recursive]:
        o.visible_camera = True
    root.matrix_world = AT
    for face in faces if not SHEET or f == "flask_paper" else ("yawn",):
        eyes, mouth = FACES[face]
        D[f"{f}__eyes"].hide_render = eyes != "eyes"
        for n, o in parts.items():
            o.hide_render = n not in (eyes, mouth)
            o.matrix_world = AT
        shoot(f"{f}_{face}", None if SHEET or face == "rest" else FACE)
    for o in [root, *root.children_recursive]:
        o.hide_render = True
for o in parts.values():
    o.hide_render = True
r.resolution_x = r.resolution_y = 256
cam.location.z = 0.95
for n, size in (("bubble", 0.026), ("z", 0.026)):
    o = parts[n]
    cam.location.y = -0.1 - size / 2 / math.tan(math.radians(11))
    o.matrix_world, o.hide_render = Matrix.Translation(Vector((1.5, -0.1, 0.95))), False
    shoot(n)
    o.hide_render = True
print("FLASKS DONE", MOOD, flush=True)
