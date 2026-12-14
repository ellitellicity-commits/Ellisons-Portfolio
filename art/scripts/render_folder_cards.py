"""The folder carousel's cards (owner, 2026-12-12, #50): "I don't like how the files are just
floating in one line; we should blur the screen, and then like a carousel, users will be able to
scroll or press left or right to see which folder they want."

Each hanging folder, on its own, lifted out of the box and seen face on through an orthographic
camera square to its front, in the room's light for the mood, on a transparent film. The page shows
them one at a time over the blurred room, with the folder's name as real text on it.

Run headless, never in the live session (it moves folders while it works):

  /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
      --python art/scripts/render_folder_cards.py -- --mood lamplit [--samples 128]

Writes art/exports/house2d/raw/folders/<mood>/<folder>.png (16-bit RGBA) and manifest.json (the
folders front to back, and the card size). scripts/compose-folder-cards.ts encodes them.
"""
import json
import os
import sys
import time

import bpy
from mathutils import Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
H2D = bpy.data.scenes["House2D"]
assert bpy.context.scene == H2D, "run with: blender -b scene.blend --scene House2D --python ..."
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    flag = f"--{name}"
    return argv[argv.index(flag) + 1] if flag in argv else default


MOOD = arg("mood", "lamplit")
SAMPLES = int(arg("samples", 128))
LIFT = 0.40                      # out of the box, into the room's open light
W_PX, H_PX = 800, 800
OUT = f"{REPO}/art/exports/house2d/raw/folders/{MOOD}"
os.makedirs(OUT, exist_ok=True)

exec(open(f"{REPO}/art/scripts/build_closeups.py").read())   # folders()
_src = open(f"{REPO}/art/scripts/build_lighting.py").read()
_src = _src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', "")
exec(_src)
set_mood(H2D, MOOD)  # noqa: F821

sc = H2D
r = sc.render
r.resolution_x, r.resolution_y, r.resolution_percentage = W_PX, H_PX, 100
r.use_border = False
r.film_transparent = True
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "16"
sc.cycles.seed = 7
sc.cycles.samples, sc.cycles.use_denoising = SAMPLES, True
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    sc.cycles.device = "GPU"
except Exception as e:
    print("GPU not used:", e)

fs = folders()  # noqa: F821  front (Runonrise) to back
box = bpy.data.objects["folder_box"]
hidden = [o for o in [box, *box.children_recursive] if not o.hide_render]
cd = bpy.data.cameras.get("CAM_folder_card") or bpy.data.cameras.new("CAM_folder_card")
cam = bpy.data.objects.get("CAM_folder_card") or bpy.data.objects.new("CAM_folder_card", cd)
if cam.name not in sc.collection.objects:
    sc.collection.objects.link(cam)
cd.type = "ORTHO"
sc.camera = cam

cards = []
for f in fs:
    mine = {f.name, *(c.name for c in f.children_recursive)}
    for o in hidden:
        o.hide_render = o.name not in mine
    z0 = f.location.z
    f.location.z = z0 + LIFT
    bpy.context.view_layer.update()
    pts = [m.matrix_world @ Vector(c) for m in [f, *f.children_recursive] if m.type in ("MESH", "FONT", "CURVE") for c in m.bound_box]
    # the middle of its extent (an average of corners leans toward the small hooks and tab on top)
    centre = Vector([(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in range(3)])
    front = (f.matrix_world.to_3x3() @ Vector((0, -1, 0))).normalized()
    cam.location = centre + front * 1.2
    cam.rotation_euler = (-front).to_track_quat("-Z", "Y").to_euler()
    span = max((p - centre).dot((f.matrix_world.to_3x3() @ Vector((1, 0, 0))).normalized()) for p in pts) * 2
    tall = max(p.z for p in pts) - min(p.z for p in pts)
    cd.ortho_scale = max(span, tall) * 1.08
    # only the folder: the camera sees a thin slice of depth around it, so the room behind it (the
    # desk, the chair, the wall) and anything in front stay out of the card; they still light it
    depth = [(p - cam.location).dot(-front) for p in pts]
    cd.clip_start, cd.clip_end = min(depth) - 0.02, max(depth) + 0.02
    t = time.time()
    r.filepath = f"{OUT}/{f.name}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print(f"RENDERED folder {f.name} {MOOD} {time.time() - t:.0f}s", flush=True)
    f.location.z = z0
    cards.append(f.name)
for o in hidden:
    o.hide_render = False
bpy.data.objects.remove(cam, do_unlink=True)
json.dump({"mood": MOOD, "size": [W_PX, H_PX], "folders": cards}, open(f"{OUT}/manifest.json", "w"), indent=1)
print("DONE folders", MOOD, len(cards))
