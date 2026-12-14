"""Renders the welcome note's paper and the "Welcome note" tag (scene NoteArt, build_note_art.py).

  /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene NoteArt \
      --python art/scripts/render_note_art.py -- [--samples 128]

Writes art/exports/note/raw/paper.png (960 x 960) and tag.png (560 x 240): 16-bit RGBA, film
transparent, the shadows caught. scripts/compose-note.ts encodes them for the page.
"""
import os
import sys
import time

import bpy

REPO = "/Users/eldigardonaz/Portfolio-Forge"
OUT = f"{REPO}/art/exports/note/raw"
os.makedirs(OUT, exist_ok=True)
sc = bpy.data.scenes["NoteArt"]
assert bpy.context.scene == sc, "run with: blender -b scene.blend --scene NoteArt --python ..."
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(argv[argv.index("--samples") + 1]) if "--samples" in argv else 128

r = sc.render
r.film_transparent = True
r.resolution_percentage = 100
r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGBA"
r.image_settings.color_depth = "16"
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.seed = SAMPLES, True, 7
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    sc.cycles.device = "GPU"
except Exception as e:  # CPU is fine, only slower
    print("GPU not used:", e)

for name in ("paper", "tag"):
    cam = bpy.data.objects[f"CAM_note_{name}"]
    sc.camera = cam
    r.resolution_x, r.resolution_y = (int(v) for v in cam["render_size"])
    r.filepath = f"{OUT}/{name}.png"
    t = time.time()
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print(f"RENDERED note {name} {time.time() - t:.0f}s", flush=True)
