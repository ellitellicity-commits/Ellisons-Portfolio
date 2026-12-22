"""The inside of the desk laptop (Step 5, #80, object 13): it opens on click, so it needs a screen, a keyboard
and a trackpad. Closed, all of it is hidden between lid and base: nothing changes in the rendered house.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/refine_laptop.py [-- --dry]

Safe to run again: it rebuilds its own pieces. Saves scene.blend (not with --dry).
- desk_laptop__screen    black glass on the lid's inside (child of the lid)
- desk_laptop__display   the lit area, 16:10: the house lays its own live screen exactly over it (child of the lid)
- desk_laptop__keys, desk_laptop__keywell, desk_laptop__trackpad   on the base
- desk_laptop__hinge     the bar between them
- desk_laptop__deck, desk_laptop__legends   the glossy top of the base, and what is printed on the keys (#97, owner)
"""
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

DRY = "--dry" in sys.argv
D = bpy.data.objects
ROOT, LID = D["desk_laptop"], D["desk_laptop__lid"]
BASE_TOP, LID_UNDER = 0.008, 0.0085  # metres, in the laptop's own frame (half a millimetre between them)
for n in ("screen", "display", "keys", "keywell", "trackpad", "hinge", "deck", "legends"):
    if o := D.get(f"desk_laptop__{n}"):
        bpy.data.objects.remove(o, do_unlink=True)


def material(name, colour, rough, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*colour, 1)
    p.inputs["Roughness"].default_value, p.inputs["Metallic"].default_value = rough, metal
    return m


GLASS = material("MAT_laptop_glass", (0.012, 0.013, 0.016), 0.06)
DISPLAY = material("MAT_laptop_display", (0.016, 0.02, 0.028), 0.22)
KEY = material("MAT_laptop_key", (0.022, 0.023, 0.027), 0.24)  # glossy, as the owner asked (#97)
WELL = material("MAT_laptop_well", (0.09, 0.095, 0.105), 0.35)
PAD = material("MAT_laptop_pad", (0.4, 0.43, 0.48), 0.16)
DECK = material("MAT_laptop_deck", (0.3, 0.335, 0.38), 0.2, 0.9)
LEGEND = material("MAT_laptop_legend", (0.86, 0.87, 0.9), 0.4)


def slabs(name, boxes, mat, parent, bevel=0.0):
    """Rounded flat boxes (x0, y0, x1, y1, z0, z1, corner radius) in the laptop's frame, as one object."""
    bm = bmesh.new()
    for x0, y0, x1, y1, z0, z1, r in boxes:
        import math
        ring = []
        for cx, cy, a0 in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
            n = 5 if r > 0.002 else 3
            ring += [(cx + r * math.cos(math.radians(a0 + 90 * i / (n - 1))), cy + r * math.sin(math.radians(a0 + 90 * i / (n - 1)))) for i in range(n)]
        lo, hi = ([bm.verts.new((x, y, z)) for x, y in ring] for z in (z0, z1))
        bm.faces.new(hi)
        bm.faces.new(lo[::-1])
        for i in range(len(ring)):
            j = (i + 1) % len(ring)
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    me = bpy.data.meshes.new(f"desk_laptop__{name}")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new(f"desk_laptop__{name}", me)
    for c in LID.users_collection:
        c.objects.link(o)
    o.parent = parent
    bpy.context.view_layer.update()
    o.matrix_world = ROOT.matrix_world.copy()
    return o


# the lid's inside: glass to 3 mm from the edge, the display 16:10 in it, a wider border at the hinge
slabs("screen", [(-0.149, -0.103, 0.149, 0.103, LID_UNDER - 0.0001, LID_UNDER + 0.0001, 0.007)], GLASS, LID)
W = 0.284
slabs("display", [(-W / 2, 0.093 - W / 1.6, W / 2, 0.093, LID_UNDER - 0.00015, LID_UNDER, 0.002)], DISPLAY, LID)

# the keyboard: five rows and a bottom row with the long space bar
P, GAP, X0, Y_TOP = 0.0186, 0.0022, -0.1302, 0.0835
rows = [
    [1] * 13 + [1.0],
    [1] + [1] * 12 + [1],
    [1.5] + [1] * 11 + [1.5],
    [2] + [1] * 10 + [2],
    [1, 1, 1, 1.25, 5.25, 1.25, 1, 1, 1.25],
]
# what each key says: two characters (the shifted one above), one, or a word ("<" a word at the left edge, ">" at the right)
LEGENDS = [
    ["~`", "!1", "@2", "#3", "$4", "%5", "^6", "&7", "*8", "(9", ")0", "_-", "+=", ">del"],
    ["<tab", *"QWERTYUIOP", "{[", "}]", "|\\"],
    ["<caps", *"ASDFGHJKL", ":;", "\"'", ">enter"],
    ["<shift", *"ZXCVBNM", "<,", ">.", "?/", ">shift"],
    ["<ctrl", "<fn", "<alt", "<cmd", "", ">cmd", ">alt", "\u2190", "\u2192"],
]
keys, marks = [], []
for r, row in enumerate(rows):
    x, y1 = X0, Y_TOP - r * P
    for u, mark in zip(row, LEGENDS[r], strict=True):
        marks.append((mark, x, y1 - P + GAP, x + u * P - GAP, y1))
        keys.append((x, y1 - P + GAP, x + u * P - GAP, y1, BASE_TOP + 0.00005, BASE_TOP + 0.0003, 0.0016))
        x += u * P
right = X0 + 14 * P - GAP
slabs("deck", [(-0.1485, -0.1085, 0.1485, 0.1085, BASE_TOP - 0.0003, BASE_TOP + 0.00003, 0.008)], DECK, ROOT)
slabs("keywell", [(X0 - 0.003, Y_TOP - 5 * P + GAP - 0.003, right + 0.003, Y_TOP + 0.003, BASE_TOP - 0.0002, BASE_TOP + 0.00008, 0.004)], WELL, ROOT)
slabs("keys", keys, KEY, ROOT)
slabs("trackpad", [(-0.05, -0.099, 0.05, -0.0165, BASE_TOP - 0.0002, BASE_TOP + 0.0001, 0.005)], PAD, ROOT)
slabs("hinge", [(-0.11, 0.0995, 0.11, 0.1055, 0.0035, 0.0088, 0.002)], KEY, ROOT)
# what is printed on them: real letters, flat, a hair above each key
FONT = bpy.data.fonts.load("/Users/eldigardonaz/Portfolio-Forge/art/fonts/Nunito-SemiBold-instance.ttf", check_existing=True)
bm = bmesh.new()


def arrow(cx, cy, way):
    s = 0.0021
    bm.faces.new([bm.verts.new((cx + way * a * s, cy + b * s, TOP)) for a, b in ((1, 0), (-0.8, way), (-0.8, -way))])


def write(text, size, x, y, align):
    c = bpy.data.curves.new("legend", "FONT")
    c.body, c.size, c.font, c.align_x, c.align_y, c.resolution_u = text, size, FONT, align, "CENTER", 3
    o = bpy.data.objects.new("legend", c)  # (never linked: the room would be worked out again for every letter)
    me = bpy.data.meshes.new_from_object(o)
    me.transform(Matrix.Translation((x, y, TOP)))
    bm.from_mesh(me)
    bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.meshes.remove(me)
    bpy.data.curves.remove(c)


TOP = BASE_TOP + 0.00033
for mark, x0, y0, x1, y1 in marks:
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    if mark in ("\u2190", "\u2192"):
        arrow(cx, cy, 1 if mark == "\u2192" else -1)
    elif len(mark) == 2 and not mark.isalpha():  # the shifted sign above its own
        write(mark[0], 0.0062, cx, cy + 0.0036, "CENTER")
        write(mark[1], 0.0066, cx, cy - 0.0036, "CENTER")
    elif len(mark) == 1:
        write(mark, 0.0098, cx, cy, "CENTER")
    elif mark:
        left = mark[0] == "<"
        write(mark[1:], 0.0052, x0 + 0.0022 if left else x1 - 0.0022, cy - 0.0028, "LEFT" if left else "RIGHT")
bmesh.ops.triangulate(bm, faces=bm.faces)
if sum(f.normal.z for f in bm.faces) < 0:
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
me = bpy.data.meshes.new("desk_laptop__legends")
bm.to_mesh(me)
bm.free()
me.materials.append(LEGEND)
o = bpy.data.objects.new("desk_laptop__legends", me)
for c in LID.users_collection:
    c.objects.link(o)
o.parent = ROOT
bpy.context.view_layer.update()
o.matrix_world = ROOT.matrix_world.copy()
print("LEGENDS", len(me.polygons), "triangles", flush=True)
print("LAPTOP rows", [sum(r) for r in rows], len(keys), "keys", flush=True)
if not DRY:
    bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
    print("SAVED scene.blend", flush=True)
