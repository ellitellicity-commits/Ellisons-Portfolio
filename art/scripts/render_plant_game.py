"""Renders the plant game's sprites (#97) from the scene "PlantGame" (build_plant_game.py), each alone on a
transparent film. Reads scene.blend and never saves it.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --python art/scripts/render_plant_game.py -- [--samples 96] [--only milk,pot]

Out: art/exports/plant-game/raw/<name>.png: 640 x 800 for the pot, the plant, its faces and what it wears (one shared
frame, so they stack), 384 x 384 for the seven things, 1536 x 656 for the meadow behind the game. scripts/compose-plant-game.ts encodes them.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/plant-game/raw"
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
arg = lambda k, d=None: argv[argv.index(f"--{k}") + 1] if f"--{k}" in argv else d
OUT = arg("out", OUT)
os.makedirs(OUT, exist_ok=True)
sc = bpy.data.scenes["PlantGame"]
sc.render.engine = "CYCLES"
sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.device = int(arg("samples", 96)), True, "GPU"
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.view_settings.exposure = -0.2
r = sc.render
r.film_transparent, r.resolution_percentage = True, 100
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "16"
cam = sc.camera
UP = math.radians(14)  # looking a little down on it
ONLY = set(arg("only").split(",")) if arg("only") else None
for g in sorted((o for o in sc.objects if o.type == "EMPTY"), key=lambda o: o.name):
    name = g.name.removeprefix("GAME_")
    if ONLY and name not in ONLY:
        continue
    # (a face throws its shadow on what it is on, which itself is not in the picture)
    base = sc.objects[f"GAME_{'pot' if name[5:8] == 'pot' else 'plant_' + name[5]}"] if name.startswith("face_") else None
    for o in sc.objects:
        if o.type in ("MESH", "FONT"):
            o.hide_render = o.parent != g and o.parent != base
            o.is_shadow_catcher = base is not None and o.parent == base
    tall = name in ("pot", "meadow") or name.startswith(("plant_", "wear_", "face_"))
    mid = Vector((0, 0, 1.4 if tall else 0.0))
    cam.data.ortho_scale = 3.1 if tall else 1.34  # the frame's longer side
    r.resolution_x, r.resolution_y = (640, 800) if tall else (384, 384)
    if name == "meadow":  # behind everything, 7.44 wide and 3.18 high in the plant's own units (plant-game.css counts on it)
        mid = Vector((0, 0, 1.334))
        cam.data.ortho_scale, r.resolution_x, r.resolution_y = 7.44, 1536, 656
    r.film_transparent = name != "meadow"
    cam.location = mid + Vector((0, -8 * math.cos(UP), 8 * math.sin(UP)))
    cam.rotation_euler = (mid - cam.location).to_track_quat("-Z", "Y").to_euler()
    r.filepath = f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("SPRITE", name, flush=True)
print("SPRITES DONE", flush=True)
