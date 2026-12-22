"""Where each photo print lies in the flat house's picture (Step 5, object 5, #80): the four corners of
its paper, fanned out and squared up into a stack, so the photos can fly up from there into their
gallery and back (src/house/photo-flight.ts). Headless; scene.blend is only read:

  Blender -b scene.blend --scene House2D --python art/scripts/export_print_quads.py -- --artboard desktop

Writes src/generated/print-quads.json: per artboard, `rest` and `stack`, per print (its photo's name),
eight fractions of the artboard: top-left, top-right, bottom-right, bottom-left of the photo as it is read.
"""
import json
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Quaternion, Vector

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = f"{REPO}/src/generated/print-quads.json"
ARTBOARD = sys.argv[sys.argv.index("--artboard") + 1]
sc = bpy.data.scenes["House2D"]
cam = bpy.data.objects[f"CAM_house2d_{ARTBOARD}"]
sc.camera = cam
sc.render.resolution_x, sc.render.resolution_y = (int(v) for v in cam["render_size"])
bpy.context.view_layer.update()

p = bpy.data.objects["photo_prints"]
found = {"rest": {}, "stack": {}}
for k in p.children:
    if "__print_" not in k.name or k.name not in sc.objects or k.type != "MESH":
        continue
    xs, ys = [v.co.x for v in k.data.vertices], [v.co.y for v in k.data.vertices]
    z = max(v.co.z for v in k.data.vertices)
    corners = [Vector((x, y, z)) for x, y in ((min(xs), max(ys)), (max(xs), max(ys)), (max(xs), min(ys)), (min(xs), min(ys)))]
    loc, q, s = (p.matrix_world.inverted() @ k.matrix_world).decompose()
    for pose, (loc2, q2) in {"rest": (loc, q), "stack": (Vector((loc.x * 0.1, loc.y * 0.1, loc.z)), Quaternion().slerp(q, 0.2))}.items():
        out = []
        for c in corners:
            v = world_to_camera_view(sc, cam, p.matrix_world @ (loc2 + q2 @ Vector(a * b for a, b in zip(c, s))))
            out += [round(v.x, 4), round(1 - v.y, 4)]
        found[pose][k.name.split("__print_")[1]] = out
assert len(found["rest"]) == 5, list(found["rest"])
all_ = json.load(open(OUT)) if os.path.exists(OUT) else {}
all_[ARTBOARD] = found
with open(OUT, "w") as f:
    json.dump(all_, f, separators=(",", ":"))
print("QUADS", ARTBOARD, json.dumps(found))
