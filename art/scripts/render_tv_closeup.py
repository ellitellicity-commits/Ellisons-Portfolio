"""The loading screen's way out of the TV (owner, 2026-12-23, #125): the corner of the flat house round the TV, 2.5 times
as sharp as the room's own picture, so the camera can start inside the TV and pull back to where the room is seen from.
The same camera, light and settings as the room (render_2d.py), so it lies on the room exactly.

  Blender -b scene.blend --scene House2D --python art/scripts/render_tv_closeup.py -- --mood lamplit|daylight [--quad]

Writes art/exports/loading/tv/<mood>.png (gitignored) and src/generated/tv-loading.json: the region, and the corners of the
TV's picture, both as fractions of the room's picture. --quad: only the numbers. scripts/compose-tv-loading.ts goes next.
"""
import json
import os
import sys

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
own = sys.argv[sys.argv.index("--") + 1:]
mood = own[own.index("--mood") + 1]
QUAD = "--quad" in own
OUT_DIR = f"{REPO}/art/exports/loading/tv"
os.makedirs(OUT_DIR, exist_ok=True)
REGION = (0.72, 0.315, 1.0, 0.735)  # x0, y0, x1, y1 from the top left: enough round the TV to fill a phone held upright
SCALE = 250

src = open(f"{REPO}/art/scripts/render_2d.py").read()
line = '    render_region(f"{OUT}/reference.png", None)\n'
assert src.count(line) == 1
src = src.replace(line, "    TV_CLOSEUP()\n")


def closeup():
    g = globals()
    w, h, scene, camera = g["W_PX"], g["H_PX"], g["sc"], g["cam"]
    s = bpy.data.objects["tv__screen"]
    me, uv = s.data, s.data.uv_layers.active.data
    at = np.array([[*uv[lp.index].uv, 1.0] for lp in me.loops])
    to = np.array([me.vertices[lp.vertex_index].co[:] for lp in me.loops])
    fit, *_ = np.linalg.lstsq(at, to, rcond=None)  # where the picture's own corners would be: the glass rounds them off
    quad = []
    for u, v in ((0, 1), (1, 1), (1, 0), (0, 0)):  # from the top left, clockwise
        p = world_to_camera_view(scene, camera, s.matrix_world @ Vector(np.array([u, v, 1.0]) @ fit))
        quad.append([round(p.x, 5), round(1 - p.y, 5)])
    uvs = at[:, :2]
    print("QUAD", quad, "picture used", uvs.min(0).round(3), uvs.max(0).round(3), flush=True)
    body = [world_to_camera_view(scene, camera, o.matrix_world @ Vector(c)) for o in bpy.data.objects["tv"].children_recursive
            if o.type == "MESH" and "ear" not in o.name for c in o.bound_box]
    box = [min(p.x for p in body), 1 - max(p.y for p in body), max(p.x for p in body), 1 - min(p.y for p in body)]
    x0, y0, x1, y1 = (round(REGION[0] * w), round(REGION[1] * h), round(REGION[2] * w), round(REGION[3] * h))
    path = f"{REPO}/src/generated/tv-loading.json"
    old = json.load(open(path)) if os.path.exists(path) else {}
    json.dump({**old, "generated_by": "art/scripts/render_tv_closeup.py", "room": [w, h], "region": [round(x0 / w, 5), round(y0 / h, 5), round(x1 / w, 5), round(y1 / h, 5)],
               "quad": quad, "tv": [round(v, 4) for v in box]}, open(path, "w"), indent=1)
    if QUAD:
        return
    scene.render.resolution_percentage = SCALE
    g["render_region"](f"{OUT_DIR}/{mood}.png", (x0, y0, x1, y1))
    scene.render.resolution_percentage = 100


sys.argv = [*sys.argv[:sys.argv.index("--") + 1], "--artboard", "desktop", "--mood", mood, "--reference", "--skip-plate", "--only", "none", "--out", f"{REPO}/art/exports/loading/tv/raw"]
TV_CLOSEUP = closeup
exec(compile(src, "render_2d.py", "exec"), globals())
print("TV CLOSEUP DONE", mood, flush=True)
