"""The flasks for the 3D room, close enough to talk to (Step 5, #80, #100).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/export_flasks.py
    npx tsx scripts/optimize-glb.ts --only flasks-fine     (it rewrites manifest.json: keep the other entries)

As export_mailbox.py: the copies in toy-flasks.glb are made for the view from across the room. This is the scene's own
model: its crocheted body with its stitches (colour and relief) baked sharp, most of the picture spent on the front that
is looked at, and the parts of all its faces (build_flask_faces.py) in plain colours. The room lights it, as it does the
loose toys. Nodes, each in the flask's own space: fine_<flask>, <flask>__eyes, and flaskface__<part>, which both flasks
wear (src/room3d/flask-talk.ts). Reads the scene and never saves it.
"""
import math
import os

import bmesh
import bpy

OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/room3d/raw/flasks-fine.glb"
W, H = 2048, 1024
D = bpy.data.objects
scratch = bpy.data.scenes.new("flasks_fine")
bpy.context.window.scene = scratch
scratch.render.engine = "CYCLES"
scratch.cycles.samples, scratch.cycles.device = 16, "GPU"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "METAL"
bsdf = lambda m: next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
vl = scratch.view_layers[0]
warp = lambda a: math.copysign(abs(a) ** 0.62, a)  # the front has most of the width


def unwrap(me):
    """Round the flask and up its side; the seam is at the back."""
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.new("fine")
    prof = sorted({round(v.co.z, 4): math.hypot(v.co.x, v.co.y) for v in bm.verts}.items())
    top = max(v.co.z for v in bm.verts)
    for f in bm.faces:
        c = f.calc_center_median()
        mid = math.atan2(c.x, -c.y) / math.pi
        for l in f.loops:
            x, y, z = l.vert.co
            a = math.atan2(x, -y) / math.pi if math.hypot(x, y) > 1e-5 else mid
            a += 2 * round((mid - a) / 2)  # (a face across the seam stays whole)
            r = math.hypot(x, y)
            # flat rings (under the base, the mouth's rim) would fold onto one line: they lean outward a little
            v = (z - (0.25 * (0.068 - r) if z < 0.004 else 0)) / top
            l[uv].uv = (0.5 + warp(max(-1.04, min(1.04, a))) * 0.48, 0.1 + 0.88 * max(-0.1, v))
    bm.to_mesh(me)
    bm.free()
    print("PROFILE", len(prof), "rings", flush=True)


def bake(o, kind, name):
    img = bpy.data.images.new(name, W, H, alpha=False, float_buffer=False)
    if kind == "NORMAL":
        img.colorspace_settings.name = "Non-Color"
    for m in o.data.materials:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image, n.name = img, "BAKE"
        for x in m.node_tree.nodes:
            x.select = False
        n.select = True
        m.node_tree.nodes.active = n
    scratch.render.bake.margin = 8
    if kind == "NORMAL":
        bpy.ops.object.bake(type="NORMAL")
    else:
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"})
    for m in o.data.materials:
        m.node_tree.nodes.remove(m.node_tree.nodes["BAKE"])
    img.pack()
    return img


def plain(src):
    m = bpy.data.materials.get(f"{src.name}_3d")
    if not m:
        m = bpy.data.materials.new(f"{src.name}_3d")
        m.use_nodes = True
        for k in ("Base Color", "Roughness"):
            bsdf(m).inputs[k].default_value = bsdf(src).inputs[k].default_value
    return m


def add(name, me, mats):
    o = bpy.data.objects.new(name, me)
    scratch.collection.objects.link(o)
    which = [p.material_index for p in me.polygons]
    me.materials.clear()
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set("material_index", which)  # (clear forgets them)
    return o


def flat(src, mod=True):
    me = bpy.data.meshes.new_from_object(src.evaluated_get(bpy.context.evaluated_depsgraph_get())) if mod else src.data.copy()
    me.transform(src.matrix_local if src.parent else src.matrix_basis.Identity(4))
    return me


relief = None  # the same stitches on both
for f in ("flask_paper", "flask_ra"):
    src = D[f]
    me = src.data.copy()
    unwrap(me)
    me.uv_layers["fine"].active = me.uv_layers["fine"].active_render = True
    o = add(f"fine_{f}", me, [m.copy() for m in src.data.materials])
    for x in scratch.objects:
        x.select_set(x is o, view_layer=vl)
    vl.objects.active = o
    colour, relief = bake(o, "DIFFUSE", f"{f}_colour"), relief or bake(o, "NORMAL", "flask_normal")
    m = bpy.data.materials.new(f"MAT_{f}_fine")
    m.use_nodes = True
    N, L, b = m.node_tree.nodes, m.node_tree.links, bsdf(m)
    b.inputs["Roughness"].default_value = 0.92
    t, n, nm = N.new("ShaderNodeTexImage"), N.new("ShaderNodeTexImage"), N.new("ShaderNodeNormalMap")
    t.image, n.image = colour, relief
    L.new(t.outputs["Color"], b.inputs["Base Color"])
    L.new(n.outputs["Color"], nm.inputs["Color"])
    L.new(nm.outputs["Normal"], b.inputs["Normal"])
    me.materials.clear()
    me.materials.append(m)
    me.polygons.foreach_set("material_index", [0] * len(me.polygons))
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    for part in ("smile", "cheeks", "bubbles", "eyes"):
        p = D[f"{f}__{part}"]
        q = add(f"{f}__{part}_fine", flat(p), [plain(x) for x in p.data.materials])
        q.parent = o
    print("BAKED", f, flush=True)
for p in bpy.data.collections["FLASK_faces"].objects:
    n = p.name.split("__")[1]
    if n not in ("bubble", "z"):
        q = add(f"{p.name}_fine", p.data.copy(), [plain(x) for x in p.data.materials])
        q.name = f"face_{n}"
vl.update()
for o in scratch.objects:
    o.select_set(True, view_layer=vl)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_cameras=False, export_lights=False,
                          export_yup=True, export_apply=True, export_normals=True, export_tangents=False, export_animations=False)
print(f"EXPORTED flasks-fine: {os.path.getsize(OUT) // 1024} KB raw", flush=True)
