"""The mailbox for the 3D room, close enough to look in the eye (Step 5, #80, object 14, #100).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/export_mailbox.py
    npx tsx scripts/optimize-glb.ts --only mailbox-fine     (it rewrites manifest.json: keep the other entries)

As export_desk.py: the copy in mailbox.glb is made for the view from across the room, with its light baked in while it
is shut. This is the scene's own model, with the parts of its other faces (build_mailbox_face.py), in plain colours: the
room lights it, as it does the loose toys, so its flap and letter are lit wherever they are. Its nodes, in the
envelope's own space (src/room3d/mailbox.ts hangs them on the old one's place): mailbox__body, flap, flag, letter, and
the face's parts, each about its own hinge or middle. Reads the scene and never saves it.
"""
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/room3d/raw/mailbox-fine.glb"
D = bpy.data.objects
root = D["mailbox"]
FACE = ("eyes", "smile", "shine", "brow_l", "brow_r", "eyes_shut", "eyes_happy", "mouth_small", "mouth_open", "mouth_grin", "mouth_worried")
BODY = ["mailbox", *(f"mailbox__{n}" for n in ("cap", "cheeks", "foot", "foot_piping", "piping", "pivot", "post"))]
scratch = bpy.data.scenes.new("mailbox_export")
bsdf = lambda m: next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
dg = bpy.context.evaluated_depsgraph_get()
inv = root.matrix_world.inverted()


def plain(src):
    name = f"{src.name}_3d"
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        for k in ("Base Color", "Metallic", "Roughness"):
            bsdf(m).inputs[k].default_value = bsdf(src).inputs[k].default_value
    return m


def node(name, objs, pivot=None, tris=None):
    """One node of these objects, about `pivot` (their middle if none), brought down to about `tris` triangles."""
    bm, mats = bmesh.new(), []
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        me.transform(inv @ o.matrix_world)
        n = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        slots = [plain(s.material) for s in o.material_slots if s.material]
        for m in slots:
            if m not in mats:
                mats.append(m)
        for f in bm.faces[n:]:
            f.material_index = mats.index(slots[min(f.material_index, len(slots) - 1)])
    bmesh.ops.triangulate(bm, faces=bm.faces)
    if pivot is None:
        lo, hi = (Vector(tuple(g(v.co[i] for v in bm.verts) for i in range(3))) for g in (min, max))
        pivot = (lo + hi) / 2
    bmesh.ops.translate(bm, vec=-pivot, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new(f"{name}_3d", me)
    o["pf_part"] = name
    o.location = pivot
    scratch.collection.objects.link(o)
    if tris and len(me.polygons) > tris:
        d = o.modifiers.new("fewer", "DECIMATE")
        d.ratio = tris / len(me.polygons)
    print("PART", name, len(me.polygons), "->", tris or "all", flush=True)


for o in [D[f"mailbox__{n}"] for n in FACE]:
    o.hide_viewport = False
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
at = lambda n: inv @ D[n].matrix_world.translation
node("mailbox__body", [D[n] for n in BODY], Vector(), 9000)
node("mailbox__flap", [D["mailbox__flap"], D["mailbox__flap_piping"]], at("mailbox__flap"), 1800)
node("mailbox__flag", [D["mailbox__flag"]], at("mailbox__flag"))
node("mailbox__letter", [D["mailbox__letter"]])
for n in FACE:
    node(f"mailbox__{n}", [D[f"mailbox__{n}"]], None, 900 if n.startswith("mouth") else 700)

taken = {o.name for o in root.children_recursive}
for o in list(scratch.objects):  # (the scene's own hold these names)
    if o["pf_part"] in taken:
        D[o["pf_part"]].name = f"src_{o['pf_part']}"
    o.name = o["pf_part"]
bpy.context.window.scene = scratch
vl = scratch.view_layers[0]
vl.update()
for o in scratch.objects:
    o.select_set(True, view_layer=vl)
print("HINGES (glTF axes)", {n: [round(v, 5) for v in (D[f"mailbox__{n}"].location.x, D[f"mailbox__{n}"].location.z, -D[f"mailbox__{n}"].location.y)] for n in ("flap", "flag")})
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_cameras=False, export_lights=False,
                          export_yup=True, export_apply=True, export_normals=True, export_animations=False)
print(f"EXPORTED mailbox: {os.path.getsize(OUT) // 1024} KB raw", flush=True)
