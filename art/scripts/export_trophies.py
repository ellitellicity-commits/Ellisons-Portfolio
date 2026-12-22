"""The trophies for the 3D room, close enough to read (Step 5, #80, object 11).

In the 3D room the camera moves in on the trophy shelf, where the flat house cuts to a close-up. The
trophies in extras.glb are cut down for the view from across the room (a six-sided cup, no engraving), so
this exports the scene's own full models: every curve, and the engraved lines as the cut letters they are.
Nothing is baked: brass, walnut and enamel are plain materials, lit in the browser by the room itself, so
the brass reflects it (look.ts, patchLoose).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/export_trophies.py
    npx tsx scripts/optimize-glb.ts --only trophies     (it rewrites manifest.json: keep the other entries)

Reads the scene and never saves it. Writes art/exports/room3d/raw/trophies.glb.
"""
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

REPO = "/Users/eldigardonaz/Portfolio-Forge"
OUT = f"{REPO}/art/exports/room3d/raw/trophies.glb"
TROPHIES = ("trophy_1_cup", "trophy_2_bolt", "trophy_3_plaque", "trophy_4_medal")
# what moves by itself: the bolt rocks, the medal swings
PARTS = {
    "trophy_2_bolt__bolt": ("bolt", "enamel", "sparks"),
    "trophy_4_medal__medal": ("medal", "field", "thunderbird", "thunderbird_details", "ribbon"),
}
GREY = 0.35  # the veneer's mean, so its brightest grain stays under 1
VENEER_M = 0.6  # the walnut veneer image spans this much (MAT_walnut's mapping)

dg = bpy.context.evaluated_depsgraph_get()
scratch = bpy.data.scenes.new("trophies_export")


def linear(name):
    p = next(n for n in bpy.data.materials[name].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    v = lambda k: p.inputs[k].default_value
    return tuple(v("Base Color")), v("Metallic"), v("Roughness")


def walnut_image():
    """A 512 px piece of the scene's own veneer, in grey: its dark brown is in the vertex colour (WALNUT),
    because the file's compression breaks a colour this dark into pink and green blocks."""
    nodes = bpy.data.materials["MAT_walnut"].node_tree.nodes
    src = nodes["TEX63_diff"].image
    w, h = src.size
    px = np.empty(w * h * 4, dtype=np.float32)
    src.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)[: h // 512 * 512, : w // 512 * 512, :3]
    px = px.reshape(512, h // 512, 512, w // 512, 3).mean(axis=(1, 3))
    lin = np.where(px <= 0.04045, px / 12.92, ((px + 0.055) / 1.055) ** 2.4)
    lum = lin @ np.array([0.2126, 0.7152, 0.0722])
    tone = np.repeat(np.clip((lum / lum.mean())[..., None], 0.3, 2.2) ** 1.2 * GREY, 3, axis=2)
    srgb = np.where(tone <= 0.0031308, tone * 12.92, 1.055 * np.clip(tone, 0, 1) ** (1 / 2.4) - 0.055)
    img = bpy.data.images.new("trophies_walnut", 512, 512)
    img.pixels.foreach_set(np.dstack([srgb, np.ones((512, 512))]).astype(np.float32).ravel())
    img.pack()
    return img


def plain(name):
    out = bpy.data.materials.get(f"{name}_3d")
    if out:
        return out
    out = bpy.data.materials.new(f"{name}_3d")
    out.use_nodes = True
    nt = out.node_tree
    p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    if name == "MAT_walnut":
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = walnut_image()
        nt.links.new(tex.outputs["Color"], p.inputs["Base Color"])
        p.inputs["Metallic"].default_value, p.inputs["Roughness"].default_value = 0.0, 0.62
    elif name == "plate":
        # a flat brass plate is a mirror, and what it faces here is the dark end of the room: the words on
        # it could not be read. The render's plates catch a lamp; this one takes the room's light on its face
        p.inputs["Base Color"].default_value = (0.66, 0.42, 0.14, 1)
        p.inputs["Metallic"].default_value, p.inputs["Roughness"].default_value = 0.3, 0.5
    else:
        p.inputs["Base Color"].default_value, p.inputs["Metallic"].default_value, p.inputs["Roughness"].default_value = linear(name)
    return out


def box_uv(bm, layer):
    for f in bm.faces:
        n = f.normal
        a = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            c = l.vert.co
            u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[a]  # (the grain runs along the wider way)
            l[layer].uv = (u / VENEER_M, v / VENEER_M)


def carved(name):
    return any(k in name for k in ("lion_", "thunderbird"))


def tint(o):
    """What a part's colour is multiplied by: the walnut's brown, and the mane darker than the face it frames."""
    if o.data.materials[0].name == "MAT_walnut":
        ramp = bpy.data.materials["MAT_walnut"].node_tree.nodes["Color Ramp"].color_ramp.elements
        return [(a + b) / 2 * 0.75 / GREY for a, b in zip(ramp[0].color[:3], ramp[1].color[:3])]
    return [0.34, 0.27, 0.24] if o.name.endswith("lion_mane") else [1, 1, 1]


def shade_hollows(bm, tree):
    """The carvings' hollows, darker, as vertex colour: the room's light has no shadows this small, and
    without them the lion's face goes flat. 48 rays a point, against all of the carving."""
    rays = []
    for i in range(48):
        z = 1 - (i + 0.5) / 48
        a = i * 2.399963
        r = math.sqrt(1 - z * z)
        rays.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    layer = bm.verts.layers.float_color.get("Color")
    for v in bm.verts:
        q = v.normal.to_track_quat("Z", "Y")
        open_ = got = 0.0
        for d in rays:
            got += d.z
            if tree.ray_cast(v.co + v.normal * 2e-4, q @ d, 0.02)[0] is None:
                open_ += d.z
        k = 0.08 + 0.92 * (open_ / got) ** 1.6
        c = v[layer]
        v[layer] = (c[0] * k, c[1] * k, c[2] * k, 1)


def part(name, sources, frame):
    """One mesh of the evaluated sources, in the space of `frame`."""
    me = bpy.data.meshes.new(name)
    mats, whole = [], bmesh.new()
    carving = bmesh.new()
    for o in sources:
        if carved(o.name):
            ev = o.evaluated_get(dg)
            tmp = ev.to_mesh().copy()
            ev.to_mesh_clear()
            tmp.transform(frame.inverted() @ o.matrix_world)
            carving.from_mesh(tmp)
    tree = BVHTree.FromBMesh(carving)
    carving.free()
    whole.loops.layers.uv.new("UVMap")
    whole.verts.layers.float_color.new("Color")
    for o in sources:
        ev = o.evaluated_get(dg)
        src = ev.to_mesh()
        bm = bmesh.new()
        bm.from_mesh(src)
        ev.to_mesh_clear()
        bm.transform(frame.inverted() @ o.matrix_world)
        if o.matrix_world.determinant() < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.normal_update()
        if "__text" in o.name:
            # the letters are filled flush with the plate: only their faces show
            front = Vector((0, -1, 0))
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.dot(front) < 0.9], context="FACES")
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
            bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(16), verts=bm.verts, edges=bm.edges)
        for uv in list(bm.loops.layers.uv):
            bm.loops.layers.uv.remove(uv)
        box_uv(bm, bm.loops.layers.uv.new("UVMap"))
        for old in list(bm.verts.layers.float_color):
            bm.verts.layers.float_color.remove(old)
        white = bm.verts.layers.float_color.new("Color")
        for v in bm.verts:
            v[white] = (*tint(o), 1)
        if carved(o.name):
            shade_hollows(bm, tree)
        mat = plain("plate" if o.name.endswith("plate") else o.data.materials[0].name)
        if mat not in mats:
            mats.append(mat)
        for f in bm.faces:
            f.material_index = mats.index(mat)
        tmp = bpy.data.meshes.new("tmp")
        bm.to_mesh(tmp)
        bm.free()
        whole.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
    bmesh.ops.triangulate(whole, faces=whole.faces)
    whole.to_mesh(me)
    whole.free()
    for m in mats:
        me.materials.append(m)
    me.color_attributes.active_color = me.color_attributes["Color"]
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    ob = bpy.data.objects.new(f"{name}_3d", me)
    ob["pf_part"], ob["pf_group"] = name, "trophies"
    scratch.collection.objects.link(ob)
    return ob


tris = 0
for tid in TROPHIES:
    root = bpy.data.objects[tid]
    kids = [o for o in root.children_recursive if o.type == "MESH" and not o.name.endswith("__rt") and not o.hide_render]
    moving = {p: [o for o in kids if o.name.split("__")[1] in names] for p, names in PARTS.items() if p.startswith(tid)}
    still = [o for o in kids if not any(o in m for m in moving.values())]
    frame = root.matrix_world.copy()
    body = part(tid, still, frame)
    body.matrix_world = frame
    made = [body]
    for name, objs in moving.items():
        m = part(name, objs, frame)
        m.parent = body
        m.matrix_parent_inverse = Matrix()
        made.append(m)
    for m in made:
        tris += len(m.data.polygons)
        print("PART", m["pf_part"], len(m.data.polygons), "triangles", flush=True)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.context.window.scene = scratch
vl = scratch.view_layers[0]
vl.update()
for o in scratch.objects:
    o.select_set(True, view_layer=vl)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_extras=True, export_cameras=False,
                          export_lights=False, export_yup=True, export_apply=True, export_normals=True, export_animations=False,
                          export_image_format="JPEG", export_vertex_color="ACTIVE", export_draco_mesh_compression_enable=False)
print(f"EXPORTED trophies: {tris} triangles, {os.path.getsize(OUT) // 1024} KB raw", flush=True)
