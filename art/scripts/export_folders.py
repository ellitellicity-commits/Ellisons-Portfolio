"""The hanging folders for the 3D room when the view is at the box (Step 5, #80, object 15, #100).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/export_folders.py
    npx tsx scripts/optimize-glb.ts --only folders-fine     (it rewrites manifest.json: keep the other entries)

The ones in folderbox.glb have their light baked in as they hang, dark where the next one hides them, so they cannot be
lifted out. These are the scene's own, in plain colours, lit by the room as the loose toys are. Nodes, in the box's own
space: folder_01..11 (each its card, hooks, papers and tab), and build_open_folder.py's open_folder__*, about its hinge.
The Runonrise folder has its own file and its own way of opening. Reads the scene and never saves it.
"""
import math
import os

import bmesh
import bpy

OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/room3d/raw/folders-fine.glb"
D = bpy.data.objects
box = D["folder_box"]
scratch = bpy.data.scenes.new("folders_export")
bsdf = lambda m: next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
dg = bpy.context.evaluated_depsgraph_get()
inv = box.matrix_world.inverted()


def plain(src):
    name = f"{src.name}_3d"
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        for k in ("Base Color", "Metallic", "Roughness"):
            bsdf(m).inputs[k].default_value = bsdf(src).inputs[k].default_value
    return m


def node(name, meshes):
    bm, mats = bmesh.new(), []
    for me, slots in meshes:
        n = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        own = [plain(m) for m in slots]
        for m in own:
            if m not in mats:
                mats.append(m)
        for f in bm.faces[n:]:
            f.material_index = mats.index(own[min(f.material_index, len(own) - 1)])
    bmesh.ops.triangulate(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new(f"{name}_3d", me)
    o["pf_part"] = name
    scratch.collection.objects.link(o)
    print("PART", name, len(me.polygons), [m.name for m in mats], flush=True)


def baked(o):
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    me.transform(inv @ o.matrix_world)
    if o.name.startswith("logo_"):  # (a patch is glued on: nobody sees the backs of its pieces, and their sides are half a
        # millimetre: only its own rim keeps its side)
        bm = bmesh.new()
        bm.from_mesh(me)
        mid = [(min(v.co[i] for v in bm.verts) + max(v.co[i] for v in bm.verts)) / 2 for i in (0, 2)]
        r = max(v.co.x for v in bm.verts) - mid[0]
        rim = lambda f: all(math.hypot(v.co.x - mid[0], v.co.z - mid[1]) > 0.97 * r for v in f.verts)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > -0.5 and not (rim(f) and f.normal.y < 0.5)], context="FACES")
        bm.to_mesh(me)
        bm.free()
    return me, [s.material for s in o.material_slots if s.material]


for f in sorted((o for o in box.children if o.name.startswith("folder_") and o.name[7:9].isdigit() and o.name != "folder_00_runonrise"), key=lambda o: o.name):
    node(f.name, [baked(o) for o in f.children_recursive if o.type in ("MESH", "FONT") and not o.name.endswith("__rt") and not o.hide_render])
    f.name = f"src_{f.name}"
for o in bpy.data.collections["FOLDER_open"].objects:
    node(o.name, [(o.data, list(o.data.materials))])
    o.name = f"src_{o.name}"
for o in scratch.objects:
    o.name = o["pf_part"]
bpy.context.window.scene = scratch
vl = scratch.view_layers[0]
vl.update()
for o in scratch.objects:
    o.select_set(True, view_layer=vl)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_cameras=False, export_lights=False,
                          export_yup=True, export_apply=True, export_normals=True, export_animations=False)
print(f"EXPORTED folders: {sum(len(o.data.polygons) for o in scratch.objects)} triangles, {os.path.getsize(OUT) // 1024} KB raw", flush=True)
