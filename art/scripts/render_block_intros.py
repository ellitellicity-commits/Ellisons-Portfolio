"""The block intros' props as pictures (build_block_intros.py; #100), used by both views (src/house/BlockIntro.tsx).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --python art/scripts/render_block_intros.py [-- --only ball_1,star]

Each alone on a clear ground, in a soft even light that suits both of the room's. The football and the coin at several
turns, to be shown as they fly. Writes art/exports/house2d/raw/intros/<name>.png. Reads the scene, never saves it.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = argv[argv.index("--only") + 1].split(",") if "--only" in argv else None
OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/intros"
os.makedirs(OUT, exist_ok=True)
D = bpy.data.objects
sc = bpy.data.scenes.new("intros")
bpy.context.window.scene = sc
sc.world = bpy.data.worlds.new("intros")
sc.world.use_nodes = True
next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.78, 0.76, 0.74, 1)
next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND").inputs[1].default_value = 0.75
sun = D.new("intros_sun", bpy.data.lights.new("intros_sun", "SUN"))
sun.data.energy, sun.data.angle, sun.data.color = 2.6, 0.5, (1.0, 0.93, 0.84)
sun.rotation_euler = (math.radians(48), 0, math.radians(-34))
cam = D.new("intros_cam", bpy.data.cameras.new("intros_cam"))
cam.data.type, cam.rotation_euler, cam.location = "ORTHO", (math.pi / 2, 0, 0), (0, -2, 0)
for o in (sun, cam):
    sc.collection.objects.link(o)
sc.camera = cam
r = sc.render
r.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "METAL"
sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising = "GPU", 64, True
r.film_transparent = True
r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
# name: (object, turn (degrees), width and height (m), px wide, middle's height (m))
SHOTS = {
    **{f"ball_{i + 1}": ("ball", (20 + i * 38, i * 24, 12), 0.115, 0.115, 420, 0) for i in range(4)},
    **{f"confetti_{i}": (f"confetti_{i}", (28, 0, 24), 0.02, 0.02, 64, 0) for i in (1, 2, 3)},
    **{f"coin_{i + 1}": ("coin", (0, 0, a), 0.027, 0.027, 200, 0) for i, a in enumerate((8, 42, 72, 100))},
    "satellite": ("satellite", (-8, 14, -16), 0.17, 0.11, 560, 0),
    "drop": ("drop", (0, 0, 0), 0.022, 0.032, 72, 0.002),
    **{f"sea_{i}": (f"sea_{i}", (0, 0, 0), 0.6, 0.15, 1500, 0.06) for i in (1, 2, 3)},
    **{f"critter_{m}": (f"critter_{m}", (6, 0, 0), 0.15, 0.115, 620, 0) for m in ("sleepy", "awake", "glowing")},
    "star": ("star", (10, 0, 14), 0.032, 0.032, 160, 0),
}
for name, (src, turn, w, h, px, z) in SHOTS.items():
    if ONLY and name not in ONLY:
        continue
    o = D[f"blockintro__{src}"]
    sc.collection.objects.link(o)
    o.matrix_world = Euler([math.radians(a) for a in turn]).to_matrix().to_4x4()
    cam.data.ortho_scale, cam.location.z = max(w, h), z
    r.resolution_x, r.resolution_y = px, round(px * h / w)
    r.filepath = f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    sc.collection.objects.unlink(o)
    print("DONE", name, flush=True)
print("INTROS DONE", flush=True)
