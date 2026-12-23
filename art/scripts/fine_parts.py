"""For the exporters of toys that are held up to the visitor in the 3D room (export_blocks.py and others; #80, #100).

The copies in the toys' own GLBs are made for the view from across the room. These take the scene's own model, in its
toy's own space: what has a drawn surface (wood grain, wool) is baked sharp into one picture, everything else keeps its
plain colour, and the room lights it all, as it does the loose toys. `import fine_parts` after adding this folder to
sys.path, then node() for each piece and finish(). Never saves the scene.
"""
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

D = bpy.data.objects
RAW = "/Users/eldigardonaz/Portfolio-Forge/art/exports/room3d/raw"
room = bpy.context.window.scene
scratch = bpy.data.scenes.new("fine_parts")
scratch.render.engine = "CYCLES"
scratch.cycles.samples, scratch.cycles.device = 16, "GPU"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for _d in prefs.devices:
    _d.use = _d.type == "METAL"


def bsdf(m):
    return next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def drawn(m):
    return bsdf(m).inputs["Base Color"].is_linked


def plain(src):
    name = f"{src.name}_3d"
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        for k in ("Base Color", "Metallic", "Roughness", "Emission Color", "Emission Strength"):
            bsdf(m).inputs[k].default_value = bsdf(src).inputs[k].default_value
    return m


def node(name, objs, inv, pivot=(0, 0, 0), parent=None, size=0, skip=()):
    """One node of these objects (or meshes), seen from their toy (`inv`: from the world into it), about `pivot`. `size`: the
    picture its drawn surfaces are baked into, px (0: it has none)."""
    bpy.context.window.scene = room
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    pieces = []
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        me.transform(Matrix.Translation(-Vector(pivot)) @ inv @ o.matrix_world)
        p = D.new(f"{o.name}_piece", me)
        scratch.collection.objects.link(p)
        pieces.append(p)
    bpy.context.window.scene = scratch
    vl = scratch.view_layers[0]
    for x in scratch.objects:
        x.select_set(x in pieces, view_layer=vl)
    o = vl.objects.active = pieces[0]
    if len(pieces) > 1:
        bpy.ops.object.join()
    me = o.data
    for lay in list(me.uv_layers):
        me.uv_layers.remove(lay)
    mats = [s.material for s in o.material_slots]
    if size and any(m and drawn(m) for m in mats):
        uv = me.uv_layers.new(name="fine")
        uv.uv.foreach_set("vector", [-1.0] * 2 * len(me.loops))  # (off the picture, or what is not unwrapped is painted over it all)
        bpy.ops.object.mode_set(mode="EDIT")
        scratch.tool_settings.mesh_select_mode = (False, False, True)
        e = bmesh.from_edit_mesh(me)
        for f in e.faces:
            f.select_set(drawn(mats[f.material_index]))
        bmesh.update_edit_mesh(me)
        bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.006)
        bpy.ops.object.mode_set(mode="OBJECT")
        img = bpy.data.images.new(f"{name}_colour", size, size, alpha=False)
        for i, m in enumerate(mats):  # (its own copies, so the picture is asked of them alone)
            c = o.material_slots[i].material = m.copy()
            t = c.node_tree.nodes.new("ShaderNodeTexImage")
            t.image = img
            for x in c.node_tree.nodes:
                x.select = x == t  # (never `is`: each look at a node is a new object)
            c.node_tree.nodes.active = t
            for k in ("Metallic",):
                bsdf(c).inputs[k].default_value = 0 if drawn(m) else bsdf(c).inputs[k].default_value
        scratch.render.bake.margin = 6
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"})
        px = img.pixels[:]
        assert max(px[0::4]) > 0.2, f"{name}: its picture came out black"
        img.pack()
        wood = bpy.data.materials.new(f"MAT_{name}_fine")
        wood.use_nodes = True
        t = wood.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = img
        wood.node_tree.links.new(t.outputs["Color"], bsdf(wood).inputs["Base Color"])
        bsdf(wood).inputs["Roughness"].default_value = next(bsdf(m).inputs["Roughness"].default_value for m in mats if drawn(m))
        for i, m in enumerate(mats):
            o.material_slots[i].material = wood if drawn(m) else plain(m)
    else:
        for i, m in enumerate(mats):
            if m:
                o.material_slots[i].material = plain(m)
    o.name, me.name = name, name
    if parent:
        o.parent = parent
        o.location = Vector(pivot) - Vector(parent.get("pivot", (0, 0, 0)))
    else:
        o.location = pivot
    o["pivot"] = tuple(pivot)
    print("PIECE", name, len(me.polygons), "faces", [m.name for m in me.materials if m][:4], flush=True)
    return o


def finish(name):
    vl = scratch.view_layers[0]
    bpy.context.window.scene = scratch
    vl.update()
    for o in scratch.objects:
        o.select_set(True, view_layer=vl)
    out = f"{RAW}/{name}.glb"
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_cameras=False, export_lights=False,
                              export_yup=True, export_apply=True, export_normals=True, export_animations=False)
    print(f"EXPORTED {name}: {os.path.getsize(out) // 1024} KB raw", flush=True)
