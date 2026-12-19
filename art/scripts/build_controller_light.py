"""Step 5, object 4 (#80): the controller's status light (DESIGN.md, Controller: "a small status light on
the top edge of the shell ... a new small part on the Blender model").

A small domed pill let into the ridge at the top of the shell, between the d-pad and the buttons, where
both house cameras see it. Its colour is Lamplight Amber (DESIGN.md: it appears where something is lit).
At rest it is as good as dark; render_2d.py and src/room3d/controller.ts light it. Its material glows a
trace, so bake_realtime.py keeps it out of the texture sheet. Makes controller__light and its 3D copy
controller__light__rt. Run again, it replaces both:

  Blender -b scene.blend --scene House2D --python art/scripts/build_controller_light.py -- --save
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

LONG, WIDE, HIGH = 0.013, 0.0042, 0.0013  # m
AT_Y = 0.024  # on the ridge, the controller's own frame
AMBER = "F2B36B"


def linear(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return (*[x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c], 1)


for name in ("controller__light", "controller__light__rt"):
    if name in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
for old in [m for m in bpy.data.meshes if m.name.startswith("controller__light") and not m.users]:
    bpy.data.meshes.remove(old)

mat = bpy.data.materials.get("MAT_controller_light") or bpy.data.materials.new("MAT_controller_light")
mat.use_nodes = True
p = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
amber = linear(AMBER)
p.inputs["Base Color"].default_value = (*[c * 0.13 for c in amber[:3]], 1)  # an unlit amber lens
p.inputs["Roughness"].default_value = 0.25
p.inputs["Emission Color"].default_value = amber
p.inputs["Emission Strength"].default_value = 0.02

# the pill: rings of a stadium outline, drawn in and up over a low dome
R, STEPS = WIDE / 2, 8
half = (LONG - WIDE) / 2


def ring(k, z):
    pts = []
    for side in (1, -1):
        for i in range(STEPS + 1):
            a = math.pi * i / STEPS - math.pi / 2
            pts.append(Vector((side * (half + R * k * math.cos(a)), side * R * k * math.sin(a), z)))
    return pts


bm = bmesh.new()
rings = [[bm.verts.new(v) for v in ring(k, z)] for k, z in ((1, -0.0015), (1, HIGH * 0.35), (0.82, HIGH * 0.75), (0.45, HIGH))]
for a, b in zip(rings, rings[1:]):
    for i in range(len(a)):
        j = (i + 1) % len(a)
        bm.faces.new((a[i], a[j], b[j], b[i]))
bm.faces.new(rings[-1])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("controller__light")
bm.to_mesh(me)
bm.free()
me.materials.append(mat)
for f in me.polygons:
    f.use_smooth = True

body = bpy.data.objects["controller"]
shell = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
ok, at, n, _ = shell.ray_cast(Vector((0, AT_Y, 0.2)), Vector((0, 0, -1)))
assert ok, "no shell under the light"
n.normalize()
x = Vector((1, 0, 0))
y = n.cross(x).normalized()
place = Matrix.Translation(at) @ Matrix((x, y, n)).transposed().to_4x4()
for name, parent in (("controller__light", body), ("controller__light__rt", bpy.data.objects["controller__rt"])):
    o = bpy.data.objects.new(name, me if not name.endswith("__rt") else me.copy())
    for c in parent.users_collection:
        c.objects.link(o)
    o.parent = parent
    o.matrix_basis = place
    if name.endswith("__rt"):
        o["rt_source"] = "controller__light"
    print(f"LIGHT {name}: at {[round(v, 4) for v in at]}, {len(o.data.polygons)} faces, in {[c.name for c in o.users_collection]}", flush=True)
if "--save" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("LIGHT saved", bpy.data.filepath, flush=True)
