"""The Runonrise folder that opens in the visitor's hands in the 3D room (Step 5, #80, object 16, #100): "the staple",
the most special of the folders (owner, 2026-12-22).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/build_hero_folder.py

The hero folder's own finish (DESIGN.md, folder box): thick glossy indigo board, edged in brass, four white tabs on its
right side (Role, Backend, Security, Frontend), indigo sheets inside, and on its cover the supplied mark, as it is, on a
piece of its own (hero_open__mark), so the sails can bring it. Made like build_open_folder.py's, same size and hinge. Kept in
the collection FOLDER_hero_open, not in any scene; export_hero.py makes the 3D file. Saves scene.blend. Safe to run again.
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from folder_parts import H, M, SHEET_H, SHEET_W, W, mat, outline, slab  # noqa: E402

BOARD = 0.003
MARK_H = 0.17
col = bpy.data.collections.get("FOLDER_hero_open") or bpy.data.collections.new("FOLDER_hero_open")
col.use_fake_user = True
for o in list(col.objects):
    bpy.data.meshes.remove(o.data, do_unlink=True)

card, sheet = mat("MAT_hero_open", "#1B158F", 0.18), mat("MAT_hero_sheet", "#1B158F", 0.6)
p = next(n for n in card.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
p.inputs["Coat Weight"].default_value, p.inputs["Coat Roughness"].default_value = 1.0, 0.12
h, sh = H / 2, SHEET_H / 2
back, cover = outline(0, -h, W, h, 0.008), outline(-W, -h, 0, h, 0.008)
slab(col, "hero_open__back", [(back, 0, BOARD, 0)], card)
slab(col, "hero_open__cover", [(cover, 0, BOARD, 0)], card)


def edging(name, pts):
    """A brass wire round the board's edge."""
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", 0.0019, 2
    s = c.splines.new("POLY")
    s.points.add(len(pts) - 1)
    s.use_cyclic_u = True
    for q, (x, z) in zip(s.points, pts):
        q.co = (x, BOARD / 2, z, 1)
    tmp = bpy.data.objects.new("tmp", c)
    bpy.context.scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(c)
    me.name = name
    me.materials.clear()
    me.materials.append(M["MAT_brass"])
    col.objects.link(bpy.data.objects.new(name, me))


edging("hero_open__edge", back)
edging("hero_open__cover_edge", cover)
at = lambda side: outline(side * W / 2 - SHEET_W / 2, -sh, side * W / 2 + SHEET_W / 2, sh, 0.0015)
slab(col, "hero_open__pages", [(at(-1), -0.0012, 0.0008, 0)], sheet)
slab(col, "hero_open__sheet", [(at(1), -0.0012 - 0.0006 * i, 0.0004, 0) for i in range(3)], sheet)
# the four tabs stick out on the right, one under the other
tab = SHEET_H / 4
slab(col, "hero_open__tabs", [(outline(W - 0.02, sh - tab * i - 0.052, W + 0.013, sh - tab * i - 0.012, 0.004), -0.0006, 0.0004, 0) for i in range(4)], M["MAT_plastic_white"])

# the supplied mark on the cover's outside: read from behind the open cover, so it is right way round once it is shut
img = bpy.data.images.load("/Users/eldigardonaz/Portfolio-Forge/assets/brand/runonrise-mark.png", check_existing=True)
mw = MARK_H * img.size[0] / img.size[1]
m = M.get("MAT_hero_mark") or M.new("MAT_hero_mark")
m.use_nodes = True
nt = m.node_tree
nt.nodes.clear()
tex, bs, out = nt.nodes.new("ShaderNodeTexImage"), nt.nodes.new("ShaderNodeBsdfPrincipled"), nt.nodes.new("ShaderNodeOutputMaterial")
tex.image, tex.extension = img, "EXTEND"
bs.inputs["Roughness"].default_value = 0.35
nt.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
nt.links.new(tex.outputs["Alpha"], bs.inputs["Alpha"])
nt.links.new(bs.outputs[0], out.inputs[0])
x, y = -W / 2, BOARD + 0.0004
me = bpy.data.meshes.new("hero_open__mark")
me.from_pydata([(x + mw / 2, y, -MARK_H / 2), (x - mw / 2, y, -MARK_H / 2), (x - mw / 2, y, MARK_H / 2), (x + mw / 2, y, MARK_H / 2)], [], [(0, 1, 2, 3)])
uv = me.uv_layers.new(name="UVMap")
for lp, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
    lp.uv = c
me.materials.append(m)
me.update()
assert me.polygons[0].normal.y > 0.9
col.objects.link(bpy.data.objects.new("hero_open__mark", me))

bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
print("hero folder built and saved:", [f"{o.name} {len(o.data.polygons)}" for o in col.objects])
