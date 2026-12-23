"""The toy engine for the 3D room while it moves (Step 5, #80, object 17).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/export_engine.py
    npx tsx scripts/optimize-glb.ts --only engine-fine     (it rewrites manifest.json: keep the other entries)

The parked one in bridge.glb is one piece with its light baked in. This is the same engine in plain colours, lit by the
room, about its own place on the track and facing +z: engine__body, engine__axle_1..3 (each about its own axle),
engine__rod (one side; the room uses it twice) and engine__puff. Reads the scene and never saves it.
"""
import os

import bmesh
import bpy
from mathutils import Matrix

OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/room3d/raw/engine-fine.glb"
AXLES, AXLE_Z = (-0.036, -0.008, 0.030), 0.0068  # along y as it stands parked (front at -y); wheels' middle
D = bpy.data.objects
root = D["bridge__engine"]
off = Matrix.Translation(-root.matrix_world.translation)
bsdf = lambda m: next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
scratch = bpy.data.scenes.new("engine_export")
dg = bpy.context.evaluated_depsgraph_get()


def plain(src):
    name = f"{src.name}_3d"
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        for k in ("Base Color", "Metallic", "Roughness"):
            bsdf(m).inputs[k].default_value = bsdf(src).inputs[k].default_value
    return m


body, axles, mats = bmesh.new(), [bmesh.new() for _ in AXLES], []


def add(bm, me, slots, keep=None):
    one = bmesh.new()
    one.from_mesh(me)
    one.faces.ensure_lookup_table()
    own = [plain(m) for m in slots]
    for m in own:
        if m not in mats:
            mats.append(m)
    for f in one.faces:
        f.material_index = mats.index(own[min(f.material_index, len(own) - 1)])
    if keep:
        bmesh.ops.delete(one, geom=[f for f in one.faces if not keep(f.calc_center_median())], context="FACES")
    bmesh.ops.triangulate(one, faces=one.faces)
    t = bpy.data.meshes.new("t")
    one.to_mesh(t)
    one.free()
    bm.from_mesh(t)


for o in [root, *root.children_recursive]:
    if o.type != "MESH" or o.hide_render or o.name.endswith("__rt"):
        continue
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    me.transform(off @ o.matrix_world)
    slots = [s.material for s in o.material_slots if s.material]
    if o.name.endswith(("_wheels", "_hubs")):
        for bm, y in zip(axles, AXLES):
            add(bm, me, slots, lambda c, y=y: abs(c.y - y) < 0.0125)
    else:
        add(body, me, slots)


def node(name, bm, at=(0, 0, 0)):
    bmesh.ops.translate(bm, vec=[-v for v in at], verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    scratch.collection.objects.link(o)
    print("PART", name, len(me.polygons), flush=True)
    return o


node("engine__body", body)
for i, (bm, y) in enumerate(zip(axles, AXLES)):
    node(f"engine__axle_{i + 1}", bm, (0, y, AXLE_Z))
for n in ("engine__rod", "engine__puff"):
    me = D[n].data.copy()
    slots = [plain(m) for m in me.materials]
    me.materials.clear()
    for m in slots:
        me.materials.append(m)
    D[n].name = f"src_{n}"
    scratch.collection.objects.link(bpy.data.objects.new(n, me))
    print("PART", n, len(me.polygons), flush=True)
bpy.context.window.scene = scratch
vl = scratch.view_layers[0]
vl.update()
for o in scratch.objects:
    o.select_set(True, view_layer=vl)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_cameras=False, export_lights=False,
                          export_yup=True, export_apply=True, export_normals=True, export_animations=False)
print(f"EXPORTED engine: {os.path.getsize(OUT) // 1024} KB raw", flush=True)
