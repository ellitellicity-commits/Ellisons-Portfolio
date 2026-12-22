"""What the toy engine needs to run (Step 5, #80, object 17; DESIGN.md, "Toy bridge and engine"): the brass side rods on
its wheels, and the puff of steam, soft cotton wool.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/build_engine_motion.py

In metres. A rod is about its own middle, lying along y; the puff about its own middle, one unit across, to be scaled.
Kept in the collection TRAIN_motion, not in any scene (the parked engine in the pictures has no rods to be seen at its
size); export_engine.py puts them on. Saves scene.blend. Safe to run again.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

AXLES = (0.036, 0.008, -0.030)  # the three axles along the engine (its bridge__engine_wheels)
col = bpy.data.collections.get("TRAIN_motion") or bpy.data.collections.new("TRAIN_motion")
col.use_fake_user = True
for o in list(col.objects):
    bpy.data.meshes.remove(o.data, do_unlink=True)

# ---- the rod: a flat bar with a round eye and a pin at each axle
mid = (AXLES[0] + AXLES[2]) / 2
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((0.0011, AXLES[0] - AXLES[2], 0.0024, 1)))
for y in AXLES:
    for r, w, x in ((0.0024, 0.0013, 0), (0.0012, 0.0022, 0.0002)):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=r, radius2=r, depth=w, matrix=Matrix.Translation((x, y - mid, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
me = bpy.data.meshes.new("engine__rod")
bm.to_mesh(me)
bm.free()
me.materials.append(bpy.data.materials["MAT_brass"])
col.objects.link(bpy.data.objects.new("engine__rod", me))

# ---- the puff: a few round tufts grown together
random.seed(17)
meta = bpy.data.metaballs.new("puff_tmp")
meta.resolution, meta.threshold = 0.07, 0.4
for i in range(11):
    e = meta.elements.new()
    a = i * 2.4
    k = 0 if i == 0 else 0.2 + 0.09 * random.random()
    e.co = (k * math.cos(a), k * math.sin(a), 0 if i == 0 else random.uniform(-0.17, 0.2))
    e.radius = 0.36 if i == 0 else random.uniform(0.2, 0.3)
tmp = bpy.data.objects.new("puff_tmp", meta)
bpy.context.scene.collection.objects.link(tmp)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
bpy.data.objects.remove(tmp, do_unlink=True)
bpy.data.metaballs.remove(meta)
size = max(max(v.co[i] for v in me.vertices) - min(v.co[i] for v in me.vertices) for i in range(3))
me.transform(Matrix.Scale(1 / size, 4))
me.name = "engine__puff"
m = bpy.data.materials.get("MAT_cotton_wool") or bpy.data.materials.new("MAT_cotton_wool")
m.use_nodes = True
p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = (0.9, 0.88, 0.84, 1), 1.0
me.materials.clear()
me.materials.append(m)
for f in me.polygons:
    f.use_smooth = True
col.objects.link(bpy.data.objects.new("engine__puff", me))
bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
print("engine parts built and saved:", [f"{o.name} {len(o.data.polygons)}" for o in col.objects])
