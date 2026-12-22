"""The inside of the desk laptop (Step 5, #80, object 13): it opens on click, so it needs a screen, a keyboard
and a trackpad. Closed, all of it is hidden between lid and base: nothing changes in the rendered house.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/refine_laptop.py [-- --dry]

Safe to run again: it rebuilds its own pieces. Saves scene.blend (not with --dry).
- desk_laptop__screen    black glass on the lid's inside (child of the lid)
- desk_laptop__display   the lit area, 16:10: the house lays its own live screen exactly over it (child of the lid)
- desk_laptop__keys, desk_laptop__keywell, desk_laptop__trackpad   on the base
- desk_laptop__hinge     the bar between them
"""
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

DRY = "--dry" in sys.argv
D = bpy.data.objects
ROOT, LID = D["desk_laptop"], D["desk_laptop__lid"]
BASE_TOP, LID_UNDER = 0.008, 0.0085  # metres, in the laptop's own frame (half a millimetre between them)
for n in ("screen", "display", "keys", "keywell", "trackpad", "hinge"):
    if o := D.get(f"desk_laptop__{n}"):
        bpy.data.objects.remove(o, do_unlink=True)


def material(name, colour, rough, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*colour, 1)
    p.inputs["Roughness"].default_value, p.inputs["Metallic"].default_value = rough, metal
    return m


GLASS = material("MAT_laptop_glass", (0.012, 0.013, 0.016), 0.16)
DISPLAY = material("MAT_laptop_display", (0.016, 0.02, 0.028), 0.22)
KEY = material("MAT_laptop_key", (0.035, 0.036, 0.04), 0.55)
WELL = material("MAT_laptop_well", (0.2, 0.21, 0.23), 0.6)
PAD = material("MAT_laptop_pad", (0.42, 0.44, 0.48), 0.38)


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
    [1.5] + [1] * 12 + [0.5],
    [1.75] + [1] * 11 + [1.25],
    [2.25] + [1] * 10 + [1.75],
    [1, 1, 1, 1.25, 5.25, 1.25, 1, 1, 1.25],
]
keys = []
for r, row in enumerate(rows):
    x, y1 = X0, Y_TOP - r * P
    for u in row:
        keys.append((x, y1 - P + GAP, x + u * P - GAP, y1, BASE_TOP + 0.00005, BASE_TOP + 0.0003, 0.0016))
        x += u * P
right = X0 + 14 * P - GAP
slabs("keywell", [(X0 - 0.003, Y_TOP - 5 * P + GAP - 0.003, right + 0.003, Y_TOP + 0.003, BASE_TOP - 0.0002, BASE_TOP + 0.00008, 0.004)], WELL, ROOT)
slabs("keys", keys, KEY, ROOT)
slabs("trackpad", [(-0.05, -0.099, 0.05, -0.0165, BASE_TOP - 0.0002, BASE_TOP + 0.0001, 0.005)], PAD, ROOT)
slabs("hinge", [(-0.11, 0.0995, 0.11, 0.1055, 0.0035, 0.0088, 0.002)], KEY, ROOT)
print("LAPTOP rows", [sum(r) for r in rows], len(keys), "keys", flush=True)
if not DRY:
    bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
    print("SAVED scene.blend", flush=True)
