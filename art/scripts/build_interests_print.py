"""The Interests papers on the desk, written on (owner, 2026-12-12, #50: "the papers are VERY empty!").

The top sheet of papers_interests becomes a handwritten list: "Interests" over every interest
(content/site.ts, interests, word for word), each with a small inked tick box, in Kalam like the
tabs. The sheets under it keep one interest each. Its own old heading is hidden, not deleted.

Run inside Blender:  exec(open(".../art/scripts/build_interests_print.py").read())
Idempotent: removes its own objects (papers_interests__print*) first.
"""
import bmesh
import bpy
from mathutils import Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
ROOT = bpy.data.objects["papers_interests"]
INTERESTS = ["Soccer", "Volleyball", "HCI", "UI/UX Engineering", "Hanging out with friends"]  # content/site.ts

for o in [o for o in ROOT.children_recursive if o.name.startswith("papers_interests__print")]:
    bpy.data.objects.remove(o, do_unlink=True)
for d in (bpy.data.meshes, bpy.data.curves):
    for x in [x for x in d if x.name.startswith("papers_interests__print") and x.users == 0]:
        d.remove(x)

sheets = [o for o in ROOT.children if o.name.startswith("papers_interests__sheet_") and o.type == "MESH" and not o.name.endswith("_heading")]


def top(o):
    return max((o.matrix_world @ Vector(c)).z for c in o.bound_box)


SHEET = max(sheets, key=top)
for h in [o for o in ROOT.children if o.name == SHEET.name + "_heading"]:
    h.hide_render = h.hide_viewport = True          # its single-interest heading, replaced by the list
COL = SHEET.users_collection[0]
dg = bpy.context.evaluated_depsgraph_get()
se = SHEET.evaluated_get(dg)
ws = [SHEET.matrix_world @ Vector(c) for c in SHEET.bound_box]
X0, X1 = min(v.x for v in ws), max(v.x for v in ws)
Y0, Y1 = min(v.y for v in ws), max(v.y for v in ws)
INK = bpy.data.materials["MAT_ink"]
KALAM = bpy.data.fonts.get("Kalam Regular") or bpy.data.fonts.load(f"{REPO}/art/fonts/Kalam-Regular.ttf", check_existing=True)


def top_z(x, y):
    inv = SHEET.matrix_world.inverted()
    ok, loc, _n, _i = se.ray_cast(inv @ Vector((x, y, 2.0)), (inv.to_3x3() @ Vector((0, 0, -1))).normalized())
    return (SHEET.matrix_world @ loc).z if ok else max(v.z for v in ws)


def keep(o):
    COL.objects.link(o)
    o.parent = ROOT
    o.matrix_parent_inverse = ROOT.matrix_world.inverted()
    return o


def write(name, body, x, y, size, align="LEFT", rot=0.0):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body, cu.font, cu.size = body, KALAM, size
    cu.align_x, cu.align_y = align, "CENTER"
    cu.offset = 0.00006
    cu.materials.append(INK)
    o = bpy.data.objects.new(name, cu)
    o.location = (x, y, top_z(x, y) + 0.00012)
    o.rotation_euler = (0, 0, rot)
    return keep(o)


def box(name, cx, cy, s, ticked):
    """a small hand-inked square, and a tick in it"""
    bm = bmesh.new()
    z = top_z(cx, cy) + 0.0001
    w = 0.0007

    def stroke(a, b):
        d = (Vector(b) - Vector(a))
        n = Vector((-d.y, d.x)).normalized() * w / 2
        q = [Vector(a) + n, Vector(b) + n, Vector(b) - n, Vector(a) - n]
        bm.faces.new([bm.verts.new((cx + p.x, cy + p.y, z)) for p in q])
    h = s / 2
    for a, b in (((-h, -h), (h, -h * 0.94)), ((h, -h * 0.94), (h * 1.03, h)), ((h * 1.03, h), (-h, h * 0.97)), ((-h, h * 0.97), (-h, -h))):
        stroke(a, b)
    if ticked:
        stroke((-h * 0.55, 0.0), (-h * 0.1, -h * 0.55))
        stroke((-h * 0.1, -h * 0.55), (h * 0.85, h * 0.95))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(INK)
    return keep(bpy.data.objects.new(name, me))


W, H = X1 - X0, Y1 - Y0
write("papers_interests__print_heading", "Interests", (X0 + X1) / 2, Y1 - 0.045, 0.030, align="CENTER", rot=0.015)
y = Y1 - 0.095
for i, name in enumerate(INTERESTS):
    bx = X0 + 0.030
    box(f"papers_interests__print_box_{i}", bx, y, 0.011, True)
    write(f"papers_interests__print_item_{i}", name, bx + 0.014, y - 0.0008, 0.0145, rot=0.01 * ((-1) ** i))
    y -= 0.036

bpy.ops.wm.save_as_mainfile(filepath=f"{REPO}/scene.blend")
print("interests print on", SHEET.name, ":", len(INTERESTS), "lines")
