"""Renders the 14 toy glyphs (ASSETS.md, "Other renders"; Step 3, #41): one orthographic render
of each section's object through its CAM_glyph_<section> (art/scripts/build_cameras.py), the
object alone on a transparent film, in Daylight.

  /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
      --python art/scripts/render_glyphs.py -- [--samples 128] [--only github,contact]

Masters are 384 x 384, 16-bit PNG, in art/exports/glyphs/raw/ (gitignored); scripts/compose-glyphs.ts
makes the 96 and 192 px AVIF and PNG files. Then the sticker art (checkpoint 3): each skill sticker
straight down without its label (512 px on the long side, art/exports/stickers/raw/).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
OUT = f"{REPO}/art/exports/glyphs/raw"
os.makedirs(OUT, exist_ok=True)
sc = bpy.data.scenes["House2D"]

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(argv[argv.index("--samples") + 1]) if "--samples" in argv else 128
ONLY = set(argv[argv.index("--only") + 1].split(",")) if "--only" in argv else set()

_src = open(f"{REPO}/art/scripts/build_lighting.py").read()
exec(_src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', ""))
set_mood(sc, "daylight")  # noqa: F821

r = sc.render
r.resolution_x = r.resolution_y = 384
r.resolution_percentage = 100
r.film_transparent = True
r.use_border = False
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "16"
sc.cycles.samples, sc.cycles.use_denoising = SAMPLES, True

orig = {o.name: o.hide_render for o in sc.objects}
for cam in sorted((o for o in sc.objects if o.name.startswith("CAM_glyph_")), key=lambda o: o.name):
    section = cam.name.removeprefix("CAM_glyph_")
    if ONLY and section not in ONLY:
        continue
    target = bpy.data.objects[cam["glyph_target"]]
    keep = {target.name, *(c.name for c in target.children_recursive)}
    for o in sc.objects:
        o.hide_render = orig[o.name] if (o.name in keep or o.type == "LIGHT") else True
    sc.camera = cam
    r.filepath = f"{OUT}/{section}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("RENDERED", section, flush=True)
for o in sc.objects:
    o.hide_render = orig[o.name]
print("DONE glyphs", flush=True)

# ---------------------------------------------------------------- sticker art
# Each skill sticker without its label (the label is always DOM text): die-cut back, white edge
# and glyph, straight down, in even light. A temporary scene (this run is headless and never
# saves), so the room's lights and world are untouched. Out: art/exports/stickers/raw/<id>.png
if not ONLY or "stickers" in ONLY:
    SOUT = f"{REPO}/art/exports/stickers/raw"
    os.makedirs(SOUT, exist_ok=True)
    tmp = bpy.data.scenes.new("TMP_sticker_render")
    lib = bpy.data.collections["STICKER_library"]
    lib.hide_render = False  # a library collection, off for the room's renders; this run never saves
    tmp.collection.children.link(lib)
    world = bpy.data.worlds.new("TMP_sticker_world")
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (1, 1, 1, 1)
    bg.inputs["Strength"].default_value = 0.6
    tmp.world = world
    sun = bpy.data.objects.new("TMP_sticker_sun", bpy.data.lights.new("TMP_sticker_sun", "SUN"))
    sun.data.energy = 2.5
    sun.rotation_euler = (math.radians(25), math.radians(-15), 0)
    tmp.collection.objects.link(sun)
    cd = bpy.data.cameras.new("TMP_sticker_cam")
    cd.type = "ORTHO"
    camo = bpy.data.objects.new("TMP_sticker_cam", cd)
    tmp.collection.objects.link(camo)
    tmp.camera = camo
    try:
        tmp.render.engine = "CYCLES"
    except TypeError as e:
        print("engine:", e)
    tmp.cycles.samples, tmp.cycles.use_denoising = SAMPLES, True
    tmp.view_settings.view_transform = "AgX"
    tr = tmp.render
    tr.film_transparent = True
    tr.image_settings.file_format, tr.image_settings.color_mode, tr.image_settings.color_depth = "PNG", "RGBA", "16"
    for o in bpy.data.collections["STICKER_library"].objects:
        pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
        lo = Vector([min(p[i] for p in pts) for i in range(3)])
        hi = Vector([max(p[i] for p in pts) for i in range(3)])
        size = hi - lo
        long_side = max(size.x, size.y) * 1.08
        camo.location = ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z + 1.0)
        camo.rotation_euler = (0, 0, 0)
        cd.ortho_scale = long_side
        if size.x >= size.y:
            tr.resolution_x, tr.resolution_y = 512, max(8, round(512 * size.y / size.x))
        else:
            tr.resolution_x, tr.resolution_y = max(8, round(512 * size.x / size.y)), 512
        tr.resolution_percentage = 100
        tr.filepath = f"{SOUT}/{o.name.removeprefix('sticker_')}.png"
        bpy.ops.render.render(write_still=True, scene=tmp.name)
        print("RENDERED sticker", o.name, flush=True)
    print("DONE stickers", flush=True)
