"""Renders the 14 toy glyphs (ASSETS.md, "Other renders"; Step 3, #41): one orthographic render
of each section's object through its CAM_glyph_<section> (art/scripts/build_cameras.py), the
object alone on a transparent film, in Daylight.

  /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
      --python art/scripts/render_glyphs.py -- [--samples 128] [--only github,contact]

Masters are 384 x 384, 16-bit PNG, in art/exports/glyphs/raw/ (gitignored); scripts/compose-glyphs.ts
makes the 96 and 192 px AVIF and PNG files.
"""
import os
import sys

import bpy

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
