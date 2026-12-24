"""The site's name in oak, with Pelari on it: the link thumbnail and the README's title (owner, 2026-12-24: "ELLISON'S PORTFOLIO",
oak wood, "in Bagel Fat One, with Pelari as the mascot, hanging on those words").

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/render_title.py [-- --samples 96 --only thumb|readme]

thumb: two lines, Pelari hanging from the last S of ELLISON'S by its right hand and waving with its left. readme: one line,
Pelari jumping like an X between the two words. The letters are the font's own shapes with depth and round edges, in the
signs' oak (build_signs.py) on a walnut back; Pelari is build_rise.py's. On a clear ground.
Reads the scene, never saves it. -> art/exports/title/{thumb,readme}.png; scripts/compose-title.ts makes the files from them.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

ROOT = "/Users/eldigardonaz/Portfolio-Forge"
OUT = f"{ROOT}/art/exports/title"
os.makedirs(OUT, exist_ok=True)
arg = lambda n, d: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
sc = bpy.data.scenes.new("title")
bpy.context.window.scene = sc
font = bpy.data.fonts.load(f"{ROOT}/art/fonts/BagelFatOne-Regular.ttf")
OAK, WALNUT = bpy.data.materials["MAT_sign_board"].copy(), bpy.data.materials["MAT_sign_rail"]
p = next(n for n in OAK.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
p.inputs["Base Color"].links[0].from_node.inputs[7].default_value = (1.0, 0.74, 0.47, 1)  # (a little warmer: seen from far)
p.inputs["Roughness"].default_value = 0.42


def word(text, at, cut):
    """The word in oak on its walnut back, facing -y. cut: where in the tree it is cut from."""
    made = []
    for back in (False, True):
        c = bpy.data.curves.new("title_text", "FONT")
        c.body, c.font, c.size, c.align_x, c.space_character = text, font, 1.0, "CENTER", 1.06
        c.extrude, c.bevel_depth, c.bevel_resolution, c.resolution_u = 0.10, 0.03 if back else 0.028, 5, 16
        c.offset = 0.038 if back else 0.0
        o = bpy.data.objects.new("title_text", c)
        sc.collection.objects.link(o)
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(o)
        for v in me.vertices:  # stood up; the grain is laid out from the mesh's own origin
            v.co = Vector((v.co.x + cut, (0.15 if back else 0) - v.co.z, v.co.y))
        me.materials.clear()
        me.materials.append(WALNUT if back else OAK)
        m = bpy.data.objects.new("title_word", me)
        m.location = Vector(at) - Vector((cut, 0, 0))
        sc.collection.objects.link(m)
        made.append(m)
    return made


def pelari(pose, at, size):
    o = bpy.data.objects.new("title_pelari", bpy.data.objects[f"folderbox__rr_rise_{pose}"].data)
    o.location, o.scale = at, (size,) * 3
    sc.collection.objects.link(o)
    return [o]


def light(at, power, size, colour):
    d = bpy.data.lights.new("title_l", "AREA")
    d.energy, d.size, d.color = power, size, colour
    o = bpy.data.objects.new("title_l", d)
    o.location, o.rotation_euler = at, (Vector((0, 0, 0.5)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)


light((-3.5, -6, 6), 760, 3, (1, 0.93, 0.82))
light((5, -6, 1), 170, 4, (0.85, 0.85, 1))
light((3, 4, 5), 500, 2, (1, 0.7, 0.35))
w = bpy.data.worlds.new("title_w")
w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = (0.75, 0.7, 0.72, 1), 0.55
sc.world = w
cam = bpy.data.objects.new("title_cam", bpy.data.cameras.new("title_cam"))
cam.data.type, cam.rotation_euler = "ORTHO", (math.pi / 2, 0, 0)
sc.collection.objects.link(cam)
sc.camera = cam
r = sc.render
r.engine, r.film_transparent = "CYCLES", True
r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
sc.view_settings.view_transform = "Standard"
sc.cycles.samples, sc.cycles.use_denoising = int(arg("--samples", "96")), True
try:
    pf = bpy.context.preferences.addons["cycles"].preferences
    pf.compute_device_type = "METAL"
    pf.get_devices()
    for d in pf.devices:
        d.use = True
    sc.cycles.device = "GPU"
except Exception as e:  # noqa: BLE001  (the CPU does it too)
    print("GPU not used:", e)

SHOTS = {
    "thumb": (lambda: word("ELLISON\u2019S", (0, 0, 0.50), 3.1) + word("PORTFOLIO", (0, 0, -0.52), 17.3) + pelari("hang", (2.52, -0.14, -0.13), 0.95), (0.36, 0.42), 6.5, (2400, 1260)),
    "readme": (lambda: word("ELLISON\u2019S", (-3.15, 0, 0), 3.1) + word("PORTFOLIO", (3.15, 0, 0), 17.3) + pelari("star", (0, -0.2, -0.32), 0.98), (0, 0.42), 12.6, (2400, 500)),
}
for name, (make, (x, z), wide, size) in SHOTS.items():
    if arg("--only", name) != name:
        continue
    things = make()
    cam.location, cam.data.ortho_scale = (x, -12, z), wide
    (r.resolution_x, r.resolution_y), r.filepath = size, f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    for o in things:
        bpy.data.objects.remove(o)
    print("DONE", name, flush=True)
