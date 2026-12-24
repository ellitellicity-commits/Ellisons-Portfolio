"""Runonrise's mascot (build_rise.py), one still a pose, for the hero folder's opening and its open folder.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/render_rise.py [-- --samples 64 --size 520]

Alone on a clear ground, every frame the same square: SPAN of its height wide, its soles FOOT of it above the bottom edge
(src/house/Rise.tsx has the same numbers). The seated ones: SIT_SPAN wide, the edge they sit on SEAT of it up. Lit from the front, with a gold and a pink light behind it. Rendered on the CPU.
Reads the scene, never saves it. -> art/exports/house2d/raw/rise/<pose>.png
"""
import math
import os
import sys

import bpy
from mathutils import Vector

arg = lambda n, d: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
OUT = arg("--sheet", "/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/rise")
os.makedirs(OUT, exist_ok=True)
SPAN, FOOT = 1.84, 0.06
sc = bpy.data.scenes.new("rise")
all_ = list(bpy.data.collections["RR_rise"].objects)
for o in all_:
    sc.collection.objects.link(o)
cam = bpy.data.objects.new("rise_cam", bpy.data.cameras.new("rise_cam"))
cam.data.type, cam.data.ortho_scale = "ORTHO", SPAN
cam.location, cam.rotation_euler = (0, -6, SPAN * (0.5 - FOOT)), (math.pi / 2, 0, 0)
sc.collection.objects.link(cam)
sc.camera = cam


def light(at, power, size, colour):
    d = bpy.data.lights.new("rise_l", "AREA")
    d.energy, d.size, d.color = power, size, colour
    o = bpy.data.objects.new("rise_l", d)
    o.location = at
    o.rotation_euler = (Vector((0, 0, 0.6)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)


light((-1.8, -3.2, 3.0), 150, 2.4, (1, 0.95, 0.88))
light((2.6, -2.6, 0.9), 45, 2.5, (0.8, 0.8, 1))
light((2.0, 2.0, 2.2), 240, 1.0, (1, 0.66, 0.22))
light((-2.2, 1.8, 1.0), 170, 1.0, (1, 0.25, 0.55))
w = bpy.data.worlds.new("rise_w")
w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = (0.45, 0.42, 0.7, 1), 0.35
sc.world = w
r = sc.render
r.engine = "CYCLES"
sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising = "CPU", int(arg("--samples", "64")), True
r.threads_mode, r.threads = "FIXED", 6
r.resolution_x = r.resolution_y = int(arg("--size", "520"))
r.film_transparent, r.use_persistent_data = True, False
r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
sc.view_settings.view_transform = "Standard"

# the seated ones: the folder is there to take their shadow (and only that), and they are lit by the room, not by their own glow
SIT_SPAN, SEAT = 1.9, 0.265
only = arg("--only", "")
board = None


def seated(on):
    global board
    cam.data.ortho_scale = SIT_SPAN if on else SPAN
    cam.location.z = SIT_SPAN * (0.5 - SEAT) if on else SPAN * (0.5 - FOOT)
    for m in bpy.data.materials:
        if m.name.startswith("MAT_rise_"):
            b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            b.inputs["Emission Strength"].default_value = m.get("glow", b.inputs["Emission Strength"].default_value) * (0.25 if on else 1)
    for l, (power, colour) in zip(lights, ((190, (1, 0.90, 0.76)), (26, (0.8, 0.8, 1)), (70, (1, 0.72, 0.36)), (30, (1, 0.45, 0.6))) if on else WAS):
        l.data.energy, l.data.color = power, colour
    if on and not board:
        me = bpy.data.meshes.new("rise_board")
        x, y0, y1, z = 2.4, -0.12, 0.10, -1.2
        me.from_pydata([(-x, y0, z), (x, y0, z), (x, y0, 0), (-x, y0, 0), (x, y1, 0), (-x, y1, 0)], [], [(0, 1, 2, 3), (3, 2, 4, 5)])
        board = bpy.data.objects.new("rise_board", me)
        board.is_shadow_catcher = True
        sc.collection.objects.link(board)
    if board:
        board.hide_render = not on


lights = [o for o in sc.objects if o.type == "LIGHT"]
WAS = [(l.data.energy, tuple(l.data.color)) for l in lights]
for m in bpy.data.materials:
    if m.name.startswith("MAT_rise_"):
        m["glow"] = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Emission Strength"].default_value
for o in all_:
    if o.name.endswith(("_hang", "_star")):  # (the title's: render_title.py)
        continue
    if only and only not in o.name:
        continue
    seated("_sit_" in o.name)
    for q in all_:
        q.hide_render = q is not o
    r.filepath = f"{OUT}/{o.name.split('rr_rise_')[1]}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("DONE", os.path.basename(r.filepath), flush=True)
