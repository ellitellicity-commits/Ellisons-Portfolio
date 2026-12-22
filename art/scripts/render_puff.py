"""The toy engine's puff of steam for the flat house (Step 5, #80, object 17): build_engine_motion.py's cotton wool, seen
from three sides on a clear ground.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --python art/scripts/render_puff.py
    npx tsx scripts/compose-puff.ts

Rendered on the CPU, a few seconds each. Reads the scene, never saves it.
"""
import math
import os

import bpy

OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/puff"
os.makedirs(OUT, exist_ok=True)
sc = bpy.data.scenes.new("puff")
o = bpy.data.objects["engine__puff"]
sc.collection.objects.link(o)
cam = bpy.data.objects.new("puff_cam", bpy.data.cameras.new("puff_cam"))
cam.data.type, cam.data.ortho_scale = "ORTHO", 1.15
cam.location, cam.rotation_euler = (0, -4, 0), (math.pi / 2, 0, 0)
sun = bpy.data.objects.new("puff_sun", bpy.data.lights.new("puff_sun", "SUN"))
sun.data.energy, sun.data.angle, sun.data.color = 2.2, 0.6, (1, 0.93, 0.82)
sun.rotation_euler = (math.radians(48), 0, math.radians(-35))
world = bpy.data.worlds.new("puff_world")
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = (0.78, 0.8, 0.86, 1), 0.75
for x in (cam, sun):
    sc.collection.objects.link(x)
sc.world, sc.camera = world, cam
r = sc.render
r.engine = "CYCLES"
sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising = "CPU", 32, True
r.threads_mode, r.threads = "FIXED", 3
r.resolution_x = r.resolution_y = 128
r.film_transparent = True
r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
sc.view_settings.view_transform = "Standard"
for i, turn in enumerate(((0, 0, 0), (0.5, 1.9, 0.4), (1.2, 3.8, 2.0))):
    o.rotation_euler = turn
    r.filepath = f"{OUT}/puff_{i + 1}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("DONE", i + 1, flush=True)
