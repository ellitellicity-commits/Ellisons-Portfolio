"""The TV, the framed photo and the folder on the door for the 3D room (Step 6, #125): scene.blend is read, never saved.

    Blender -b scene.blend --scene Room --python art/scripts/export_keepsakes.py
    npx tsx scripts/optimize-glb.ts --only keepsakes

build_keepsakes.py's own models with plain materials, lit in the browser by the room itself (look.ts, patchLoose).
Each root is one mesh (door_folder's origin is its nail, so it swings from it); the TV has a screen for the day and one
for the night. Writes art/exports/room3d/raw/keepsakes.glb.
"""
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
OUT = f"{REPO}/art/exports/room3d/raw/keepsakes.glb"
GREY, VENEER_M = 0.35, 0.6  # as in export_trophies.py
dg = bpy.context.evaluated_depsgraph_get()
scratch = bpy.data.scenes.new("keepsakes_export")


def walnut_image():
    """The scene's own veneer in grey, its dark brown in the vertex colour (export_trophies.py says why)."""
    src = bpy.data.materials["MAT_walnut"].node_tree.nodes["TEX63_diff"].image
    w, h = src.size
    px = np.empty(w * h * 4, dtype=np.float32)
    src.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)[: h // 512 * 512, : w // 512 * 512, :3].reshape(512, h // 512, 512, w // 512, 3).mean(axis=(1, 3))
    lum = np.where(px <= 0.04045, px / 12.92, ((px + 0.055) / 1.055) ** 2.4) @ np.array([0.2126, 0.7152, 0.0722])
    tone = np.repeat(np.clip((lum / lum.mean())[..., None], 0.3, 2.2) ** 1.2 * GREY, 3, axis=2)
    srgb = np.where(tone <= 0.0031308, tone * 12.92, 1.055 * np.clip(tone, 0, 1) ** (1 / 2.4) - 0.055)
    img = bpy.data.images.new("keepsakes_walnut", 512, 512)
    img.pixels.foreach_set(np.dstack([srgb, np.ones((512, 512))]).astype(np.float32).ravel())
    img.pack()
    return img


def plain(name):
    out = bpy.data.materials.get(f"{name}_3d")
    if out:
        return out
    src = next(n for n in bpy.data.materials[name].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    out = bpy.data.materials.new(f"{name}_3d")
    out.use_nodes = True
    nt = out.node_tree
    p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    for k in ("Base Color", "Metallic", "Roughness"):
        p.inputs[k].default_value = src.inputs[k].default_value
    image, glows = None, src.inputs["Emission Color"].is_linked and not src.inputs["Base Color"].is_linked
    if name == "MAT_walnut":
        image = walnut_image()
        p.inputs["Metallic"].default_value, p.inputs["Roughness"].default_value = 0.0, 0.62
    elif name in ("MAT_brass_satin", "MAT_brass"):  # (as the trophies' plates: a mirror would show the dark end of the room)
        p.inputs["Base Color"].default_value = (0.42, 0.26, 0.085, 1)
        p.inputs["Metallic"].default_value, p.inputs["Roughness"].default_value = 0.3, 0.5
    elif src.inputs["Base Color"].is_linked or glows:
        image = next(n for n in bpy.data.materials[name].node_tree.nodes if n.type == "TEX_IMAGE").image
    if image:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = image
        nt.links.new(tex.outputs["Color"], p.inputs["Emission Color" if glows else "Base Color"])
    if glows:
        p.inputs["Emission Strength"].default_value = 1.0  # (the room sets how bright: look.ts)
    return out


def part(name, sources, frame):
    whole, mats = bmesh.new(), []
    whole.loops.layers.uv.new("UVMap")
    whole.verts.layers.float_color.new("Color")
    ramp = bpy.data.materials["MAT_walnut"].node_tree.nodes["Color Ramp"].color_ramp.elements
    brown = [(a + b) / 2 * 0.5 / GREY for a, b in zip(ramp[0].color[:3], ramp[1].color[:3])]
    for o in sources:
        mat = o.data.materials[0].name
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(frame.inverted() @ o.matrix_world)
        bm.normal_update()
        if "_words" in o.name or o.name in ("door_folder__name", "door_folder__sub"):
            # printed: only the face of the letters shows
            f0 = (frame.inverted() @ o.matrix_world).to_3x3() @ Vector((0, 0, 1))
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.dot(f0) < 0.9], context="FACES")
        uv = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
        if mat == "MAT_walnut":
            for f in bm.faces:
                a = max(range(3), key=lambda i: abs(f.normal[i]))
                for l in f.loops:
                    c = l.vert.co
                    l[uv].uv = [q / VENEER_M for q in ((c.y, c.z), (c.x, c.z), (c.x, c.y))[a]]
        layer = bm.verts.layers.float_color.new("Color")
        for v in bm.verts:
            v[layer] = (*(brown if mat == "MAT_walnut" else (1, 1, 1)), 1)
        m = plain(mat)
        if m not in mats:
            mats.append(m)
        for f in bm.faces:
            f.material_index = mats.index(m)
        tmp = bpy.data.meshes.new("tmp")
        bm.to_mesh(tmp)
        bm.free()
        whole.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
    bmesh.ops.triangulate(whole, faces=whole.faces)
    me = bpy.data.meshes.new(name)
    whole.to_mesh(me)
    whole.free()
    for m in mats:
        me.materials.append(m)
    me.color_attributes.active_color = me.color_attributes["Color"]
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    ob = bpy.data.objects.new(f"{name}_3d", me)
    ob["pf_part"], ob["pf_group"] = name, "keepsakes"
    ob.matrix_world = frame
    scratch.collection.objects.link(ob)
    return ob


tris = 0
for rid in ("tv", "photo_frame", "door_folder"):
    root = bpy.data.objects[rid]
    frame = root.matrix_world.copy()
    if rid == "door_folder":
        frame = frame @ Matrix.Translation(bpy.data.objects["door_folder__nail"].matrix_basis.translation)
    kids = sorted((o for o in root.children_recursive if o.type == "MESH" and o.name != "tv__screen"), key=lambda o: o.name)
    made = [part(rid, kids, frame)]
    if rid == "tv":
        s = bpy.data.objects["tv__screen"]
        for t in ("day", "night"):
            s.data.materials[0] = bpy.data.materials[f"MAT_keep_screen_{t}"]
            m = part(f"tv__screen_{t}", [s], frame)
            m.parent, m.matrix_parent_inverse, m.matrix_basis = made[0], Matrix(), Matrix()
            made.append(m)
    for m in made:
        tris += len(m.data.polygons)
        print("PART", m["pf_part"], len(m.data.polygons), "triangles", flush=True)
# the front door's knob, round: the one that came with the room is cut down to a few faces, and it is right beside the
# folder now. The same model, a little fuller, so it covers that one
knob = bpy.data.objects["door__knob"]
pts = [knob.matrix_world @ v.co for v in knob.data.vertices]
inside = [p for p in pts if p.x > -0.04]  # (the visitor's side of the door)
mid = Vector((0, *((min(p[i] for p in inside) + max(p[i] for p in inside)) / 2 for i in (1, 2))))
fuller = Matrix.Translation(mid) @ Matrix.Diagonal((1, 1.07, 1.07, 1)) @ Matrix.Translation(-mid)
twin = bpy.data.objects.new("door_knob_twin", knob.data.copy())
bm = bmesh.new()
bm.from_mesh(twin.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if (knob.matrix_world @ v.co).x < -0.075], context="VERTS")
for v in bm.verts:
    v.co.x += 0.003  # (in front of it as well)
bm.to_mesh(twin.data)
bm.free()
twin.data.shade_smooth()
twin.matrix_world = fuller @ knob.matrix_world
scratch.collection.objects.link(twin)
scratch.view_layers[0].update()
k = part("door_knob", [twin], Matrix.Translation(mid))
scratch.collection.objects.unlink(twin)
print("PART door_knob", len(k.data.polygons), "triangles", [round(v, 3) for v in mid], flush=True)
bpy.context.window.scene = scratch
vl = scratch.view_layers[0]
vl.update()
for o in scratch.objects:
    o.select_set(True, view_layer=vl)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_extras=True, export_cameras=False,
                          export_lights=False, export_yup=True, export_apply=True, export_normals=True, export_animations=False,
                          export_image_format="AUTO", export_vertex_color="ACTIVE", export_draco_mesh_compression_enable=False)
print(f"EXPORTED keepsakes: {tris} triangles, {os.path.getsize(OUT) // 1024} KB raw", flush=True)
