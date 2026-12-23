"""The Runonrise folder for the 3D room when the view is at the box (Step 5, #80, object 16, #100): the hanging one, and
build_hero_folder.py's, which opens.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/export_hero.py
    npx tsx scripts/optimize-glb.ts --only runonrise-fine     (it rewrites manifest.json: keep the other entries)

As export_folders.py: plain colours, in the box's own space, lit by the room as the loose toys are. The hanging one's cover
keeps the supplied mark, laid on the cover's own indigo in one picture (glTF has no way to mix the two). Reads the scene
and never saves it.
"""
import os

import bpy
import numpy as np

OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/room3d/raw/runonrise-fine.glb"
D = bpy.data.objects
box = D["folder_box"]
bsdf = lambda m: next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
mark = bpy.data.images.load("/Users/eldigardonaz/Portfolio-Forge/assets/brand/runonrise-mark.png", check_existing=True)
w, h = mark.size
px = np.array(mark.pixels[:], dtype=np.float32).reshape(h, w, 4)
a = px[:, :, 3:4]
srgb = np.array([0x1B, 0x15, 0x8F], dtype=np.float32) / 255
flat = np.concatenate([px[:, :, :3] * a + srgb * (1 - a), np.ones_like(a)], axis=2)
# (outside the picture the cover goes on: a wide margin of it, or the mark's edge would run on across the folder)
PAD = 0.25
pw, ph = round(w * PAD), round(h * PAD)
wide = np.ones((h + 2 * ph, w + 2 * pw, 4), dtype=np.float32)
wide[:, :, :3] = srgb
wide[ph:ph + h, pw:pw + w] = flat
flat = wide
img = bpy.data.images.new("runonrise_brand_cover", w + 2 * pw, h + 2 * ph)  # (_brand_: optimize-glb.ts never quantises its colours)
img.pixels[:] = flat.ravel()
img.filepath_raw, img.file_format = OUT.replace("runonrise-fine.glb", "runonrise-cover.png"), "PNG"
img.save()


def plain(src):
    name = f"{src.name}_3d"
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    if src.name == "MAT_folder_runonrise":
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image, t.extension = img, "EXTEND"
        m.node_tree.links.new(t.outputs["Color"], bsdf(m).inputs["Base Color"])
        bsdf(m).inputs["Roughness"].default_value = 0.18
    else:
        for k in ("Base Color", "Metallic", "Roughness", "Coat Weight", "Coat Roughness"):
            bsdf(m).inputs[k].default_value = bsdf(src).inputs[k].default_value
    return m


scratch = bpy.data.scenes.new("hero_export")
mark.name = "runonrise_brand_mark"
dg = bpy.context.evaluated_depsgraph_get()
inv = box.matrix_world.inverted()
parts = []
hero = D["folder_00_runonrise"]
for o in hero.children_recursive:
    if o.type not in ("MESH", "FONT") or o.name.endswith("__rt") or o.hide_render:
        continue
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    me.transform(inv @ o.matrix_world)
    parts.append((o.name.replace("folder_00_runonrise__", "hero_box__"), me, [s.material for s in o.material_slots if s.material]))
for o in bpy.data.collections["FOLDER_hero_open"].objects:
    parts.append((o.name, o.data.copy(), list(o.data.materials)))
    o.name = f"src_{o.name}"
for name, me, mats in parts:
    if name == "hero_box__folder":
        for uv in me.uv_layers:
            for d in uv.data:
                d.uv = ((d.uv[0] * w + pw) / (w + 2 * pw), (d.uv[1] * h + ph) / (h + 2 * ph))
    me.materials.clear()
    for m in mats:
        me.materials.append(m if m.name == "MAT_hero_mark" else plain(m))
    o = bpy.data.objects.new(name, me)
    scratch.collection.objects.link(o)
    print("PART", o.name, len(me.polygons), [m.name for m in me.materials], [u.name for u in me.uv_layers], flush=True)
bpy.context.window.scene = scratch
vl = scratch.view_layers[0]
vl.update()
for o in scratch.objects:
    o.select_set(True, view_layer=vl)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_cameras=False, export_lights=False,
                          export_yup=True, export_apply=True, export_normals=True, export_animations=False)
print(f"EXPORTED hero: {os.path.getsize(OUT) // 1024} KB raw", flush=True)
