"""The sails' frames for the hero folder's cutscene (build_sails.py; DESIGN.md, "the sail cutscene").

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup scene.blend --python art/scripts/render_sails.py

Each sail full of wind (0), half (1) and flat (2), alone on a clear ground, every frame the same square: 1.25 of the
mark's height, its middle on the mark's. The flat one shows the mark's own colours exactly (no light on it), so the
supplied file takes its place without a jump. Rendered on the CPU, a few seconds each. Reads the scene, never saves it.
"""
import math
import os

import bpy

OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/sails"
os.makedirs(OUT, exist_ok=True)
sc = bpy.data.scenes.new("sails")
sails = [bpy.data.objects[f"folderbox__rr_sail_{i}"] for i in (1, 2, 3)]
for o in sails:
    sc.collection.objects.link(o)
cam = bpy.data.objects.new("sails_cam", bpy.data.cameras.new("sails_cam"))
cam.data.type, cam.data.ortho_scale = "ORTHO", 1.25
cam.location, cam.rotation_euler = (0, -4, 0), (math.pi / 2, 0, 0)
sc.collection.objects.link(cam)
sun = bpy.data.objects.new("sails_sun", bpy.data.lights.new("sails_sun", "SUN"))
sun.data.energy, sun.data.angle = 2.6, 0.2
sun.rotation_euler = (math.radians(62), 0, math.radians(-52))
sc.collection.objects.link(sun)
sc.camera = cam
r = sc.render
r.engine = "CYCLES"
sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising = "CPU", 48, True
r.threads_mode, r.threads = "FIXED", 4
r.resolution_x = r.resolution_y = 640
r.film_transparent = True
r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
sc.view_settings.view_transform = "Standard"
nodes = bpy.data.materials["MAT_rr_sail"].node_tree.nodes
bs = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
own = bs.inputs["Base Color"].links[0]
src = own.from_socket
for pose, wind in enumerate((1.0, 0.45, 0.0)):
    flat = wind == 0
    bs.inputs["Emission Strength"].default_value = 1.0 if flat else 0.4
    if flat:
        bs.id_data.links.remove(bs.inputs["Base Color"].links[0])
        bs.inputs["Base Color"].default_value = (0, 0, 0, 1)
        bs.inputs["Specular IOR Level"].default_value = 0
    for i, o in enumerate(sails):
        for q in sails:
            q.hide_render = q is not o
        o.data.shape_keys.key_blocks["wind"].value = wind
        r.filepath = f"{OUT}/sail_{i + 1}_{pose}.png"
        bpy.ops.render.render(write_still=True, scene=sc.name)
        print("DONE", os.path.basename(r.filepath), flush=True)
