"""The controller held up in front of the visitor, for the flat house's game menu (Step 5, #80, #100).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
        --python art/scripts/render_controller_held.py -- --mood lamplit [--samples 96] [--sheet DIR]

In the room's own light, alone on a clear ground: what the 3D room does with the real one (src/room3d/controller-show.ts).
Its status light is on; `up` and `down` lean the left stick, `press` puts the button nearest the player in. Writes
art/exports/house2d/raw/controller/<mood>/<frame>.png: VIEW_W by VIEW_H metres, the controller's middle in the middle
(src/house/pad.ts has the same numbers). --sheet: small and quick, for a look. Reads scene.blend and never saves it.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1:]
arg = lambda n, d=None: argv[argv.index(n) + 1] if n in argv else d
MOOD, SAMPLES, SHEET = arg("--mood", "lamplit"), int(arg("--samples", "96")), arg("--sheet")
OUT = SHEET or f"/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/controller/{MOOD}"
os.makedirs(OUT, exist_ok=True)
VIEW_W, VIEW_H, DOWN = 0.222, 0.162, 56
MID = Vector((0, -0.0215, 0.024))  # its middle, in its own space
LEAN, PRESS_M = math.radians(12), 0.004  # (controller.ts)
D, C = bpy.data.objects, bpy.data.collections
sc = bpy.data.scenes["House2D"]
bpy.context.window.scene = sc
# the mood, as render_2d.py does it (build_lighting.py's set_mood: the lights, the world, the exposure)
_src = open("/Users/eldigardonaz/Portfolio-Forge/art/scripts/build_lighting.py").read()
exec(_src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', ""))
set_mood(sc, MOOD)  # noqa: F821
for o in sc.objects:  # the room still lights it, unseen
    o.visible_camera = False
root = D["controller"]
for o in [root, *root.children_recursive]:
    o.visible_camera = True  # (what is hidden stays so: the shape that cut its wells is among them)
size = root.matrix_world.to_scale()
MIDDLE = Vector((0.9, -1.2, 0.8))
D[f"LIGHT_{MOOD}_fill"].data.energy *= 0.35  # tipped up, its glossy top looks straight into this one and would go white
root.matrix_world = Matrix.Translation(MIDDLE) @ Euler((math.radians(DOWN), 0, 0)).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1)) @ Matrix.Translation(-MID)
for n in D["controller__light"].data.materials[0].node_tree.nodes:
    if n.type == "BSDF_PRINCIPLED":
        n.inputs["Emission Strength"].default_value = 3.0
cam = D.new("held_cam", bpy.data.cameras.new("held_cam"))
sc.collection.objects.link(cam)
cam.data.sensor_fit, cam.data.angle, cam.data.clip_start = "HORIZONTAL", math.radians(22), 0.02
cam.location, cam.rotation_euler = MIDDLE - Vector((0, VIEW_W / 2 / math.tan(math.radians(11)), 0)), (math.pi / 2, 0, 0)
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
r.resolution_x, r.resolution_y, r.resolution_percentage = 1000, round(1000 * VIEW_H / VIEW_W), 60 if SHEET else 100
r.use_border = r.use_crop_to_border = False
r.film_transparent, r.use_persistent_data = True, True
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "8"
stick, south = D["controller__stick_L"], D["controller__button_south"]
s0, b0 = stick.matrix_basis.copy(), south.matrix_basis.copy()
for frame in ("rest", "up", "down", "press"):
    stick.matrix_basis, south.matrix_basis = s0, b0
    if frame in ("up", "down"):  # away from the player, and toward them: about the shell's own left to right
        stick.matrix_basis = Matrix.Translation(s0.translation) @ Matrix.Rotation(-LEAN if frame == "up" else LEAN, 4, "X") @ Matrix.Translation(-s0.translation) @ s0
    if frame == "press":
        south.matrix_basis = b0 @ Matrix.Translation((0, 0, -PRESS_M))
    r.filepath = f"{OUT}/{frame}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("DONE", MOOD, frame, flush=True)
print("CONTROLLER HELD DONE", flush=True)
