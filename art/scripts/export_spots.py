"""Where a toy that was moved lies in the flat house's picture: its label's anchor and its landing pad, as
export_layout.py works them out, put into the committed layouts and nothing else (a fresh export_layout.py
brings back entries they leave out, #82). Headless; scene.blend is only read:

  Blender -b scene.blend --scene House2D --python art/scripts/export_spots.py -- block_vault
"""
import json
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sc = bpy.data.scenes["House2D"]
for artboard in ("desktop", "phone"):
    path = f"{REPO}/src/generated/house2d-layout-{artboard}.json"
    layout = json.load(open(path))
    cam = bpy.data.objects[f"CAM_house2d_{artboard}"]
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = (int(v) for v in cam["render_size"])
    bpy.context.view_layer.update()

    def proj(w):
        p = world_to_camera_view(sc, cam, Vector(w))
        return round(p.x, 4), round(1 - p.y, 4)

    for name in sys.argv[sys.argv.index("--") + 1:]:
        o = bpy.data.objects[name]
        ps = [proj(x.matrix_world @ Vector(c)) for x in [o, *o.children_recursive]
              if x.type in {"MESH", "CURVE", "FONT"} and not x.hide_render and x.name in sc.objects for c in x.bound_box]
        xs = [p[0] for p in ps]
        layout["labels"][name] = [round((min(xs) + max(xs)) / 2, 4), min(p[1] for p in ps)]
        layout["pads"][name] = list(proj(o.matrix_world.translation))
        print("SPOT", artboard, name, layout["labels"][name], layout["pads"][name])
    with open(path, "w") as f:
        json.dump(layout, f, separators=(",", ":"), ensure_ascii=False)
