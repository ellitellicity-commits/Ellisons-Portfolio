"""A low bookcase on the right wall (owner, Step 3, #41: option B for the new blank right wall).

Decoration only, never clickable, quieter than the toys (Quiet Clutter Rule). It stands against the
right wall toward the front of the room, clear of the folder box and the desk chair:
- carcass in painted linen like the door and window trim, an oak top like the toy box lid,
  a recessed plinth and one fixed shelf;
- two shelves of books in the desk books' cloth colours (navy, olive, oat, red, chambray), spines
  to the room, page edges on top; a short flat stack and a leaning book break the rows;
- on top: a small snake plant (the corner plant's own meshes, linked, at half size), a flat
  stack of two books and an olive glazed jar.

Run inside Blender:  exec(open(".../art/scripts/build_bookcase.py").read())
Rebuilds everything under the "bookcase" root; touches nothing else.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix

COLL = bpy.data.collections["GLB_furniture"]
M = bpy.data.materials
PAINT, OAK, PAGES, GLAZE = M["MAT_paint_linen"], M["MAT_oak_lid"], M["MAT_paper"], M["MAT_glaze_olive"]
CLOTH = [M[f"MAT_book_cloth_{c}"] for c in ("navy", "olive", "oat", "red", "chambray")]

# World coordinates. The right wall's beadboard face is x = 3.188 and its skirting comes out to
# x = 3.17, so the back panel stands at 3.168. y runs along the wall, the case spans y 0.05..1.05.
BACK_X, DEPTH = 3.168, 0.28
FRONT_X = BACK_X - DEPTH
Y0, Y1 = 0.05, 1.05
H, T = 0.90, 0.022            # height to the top's underside, panel thickness
TOP_T, OVER = 0.026, 0.015     # oak top thickness, overhang (front and sides)
PLINTH, KICK = 0.07, 0.02      # plinth height, recess
SHELF_Z = 0.47                 # middle shelf, top face

# ---------------------------------------------------------------- clean up
root = bpy.data.objects.get("bookcase")
if root:
    for ob in [*root.children_recursive, root]:
        data = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        if data is not None and data.users == 0 and isinstance(data, bpy.types.Mesh):
            bpy.data.meshes.remove(data)

root = bpy.data.objects.new("bookcase", None)
root.empty_display_size = 0.1
COLL.objects.link(root)


def box(bm, mn, mx, mat_index=0):
    c = [(a + b) / 2 for a, b in zip(mn, mx)]
    s = [b - a for a, b in zip(mn, mx)]
    r = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*s, 1.0)))
    faces = {f for v in r["verts"] for f in v.link_faces}
    for f in faces:
        f.material_index = mat_index
    return faces


def obj(name, bm, mats, bevel, parent=root):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    COLL.objects.link(o)
    o.parent = parent
    md = o.modifiers.new("Bevel", "BEVEL")  # every hard edge bevelled (DESIGN.md, Bevels)
    md.width, md.segments, md.profile = bevel, 3, 0.5
    md.limit_method = "ANGLE"
    md.harden_normals = True
    return o


# ---------------------------------------------------------------- carcass
bm = bmesh.new()
box(bm, (FRONT_X, Y0, 0.0), (BACK_X, Y0 + T, H))                       # left side (toward the front of the room)
box(bm, (FRONT_X, Y1 - T, 0.0), (BACK_X, Y1, H))                       # right side
box(bm, (FRONT_X + KICK, Y0 + T, 0.0), (BACK_X, Y1 - T, PLINTH))       # recessed plinth
box(bm, (FRONT_X, Y0 + T, PLINTH), (BACK_X, Y1 - T, PLINTH + T))       # bottom shelf
box(bm, (FRONT_X, Y0 + T, SHELF_Z - T), (BACK_X - 0.008, Y1 - T, SHELF_Z))  # middle shelf
box(bm, (BACK_X - 0.008, Y0 + T, PLINTH), (BACK_X, Y1 - T, H))         # back panel
box(bm, (FRONT_X, Y0 + T, H - T), (BACK_X, Y1 - T, H))                 # underside of the top
obj("bookcase__carcass", bm, [PAINT], 0.0016)

bm = bmesh.new()
box(bm, (FRONT_X - OVER, Y0 - OVER, H), (BACK_X, Y1 + OVER, H + TOP_T))
obj("bookcase__top", bm, [OAK], 0.003)


# ---------------------------------------------------------------- books
def book(bm, x_front, y0, thick, height, depth, z0, cloth_index, lean=0.0, lie=False):
    """One book: cloth all round, page edges on the top (or on the side facing up when lying)."""
    if lie:
        mn, mx = (x_front, y0, z0), (x_front + depth, y0 + height, z0 + thick)
    else:
        mn, mx = (x_front, y0, z0), (x_front + depth, y0 + thick, z0 + height)
    faces = box(bm, mn, mx, cloth_index)
    page_axis = (0, 0, 1) if not lie else (0, 1, 0)
    for f in faces:
        f.normal_update()
        if f.normal.dot(page_axis) > 0.9:
            f.material_index = len(CLOTH)  # pages
    if lean:
        pivot = (x_front, y0 + thick, z0) if lean > 0 else (x_front, y0, z0)
        verts = list({v for f in faces for v in f.verts})
        rot = Matrix.Translation(pivot) @ Matrix.Rotation(lean, 4, "X") @ Matrix.Translation([-p for p in pivot])
        bmesh.ops.transform(bm, matrix=rot, verts=verts)


rng = random.Random(41)
bm = bmesh.new()
inner_y0, inner_y1 = Y0 + T + 0.004, Y1 - T - 0.004
for z0, max_h, layout in ((PLINTH + T, SHELF_Z - T - PLINTH - T - 0.03, "lower"), (SHELF_Z, H - T - SHELF_Z - 0.03, "upper")):
    y = inner_y0
    if layout == "upper":
        # a short flat stack at the near end of the upper shelf
        for i, (th, w, d) in enumerate(((0.032, 0.235, 0.18), (0.026, 0.215, 0.165), (0.022, 0.19, 0.15))):
            book(bm, FRONT_X + 0.025, y + 0.004 * i, th, w, d, z0 + sum((0.032, 0.026, 0.022)[:i]), rng.randrange(len(CLOTH)), lie=True)
        y += 0.26
    end = inner_y1 - (0.10 if layout == "upper" else 0.0)  # room for the leaning book
    while True:
        th = rng.uniform(0.018, 0.042)
        if y + th > end:
            break
        hgt = rng.uniform(0.62, 1.0) * max_h
        d = rng.uniform(0.15, 0.21)
        book(bm, FRONT_X + rng.uniform(0.012, 0.03), y, th, hgt, d, z0, rng.randrange(len(CLOTH)))
        y += th + rng.uniform(0.0, 0.003)
    if layout == "upper":
        # the last book leans against the row
        lean_h, lean = 0.8 * max_h, math.radians(14)
        book(bm, FRONT_X + 0.02, y + lean_h * math.sin(lean) + 0.002, 0.03, lean_h, 0.18, z0, 3, lean=lean)
obj("bookcase__books", bm, [*CLOTH, PAGES], 0.0008)

# ---------------------------------------------------------------- on top
TOP_Z = H + TOP_T
bm = bmesh.new()
book(bm, FRONT_X + 0.03, 0.30, 0.03, 0.24, 0.17, TOP_Z, 0, lie=True)
book(bm, FRONT_X + 0.04, 0.315, 0.024, 0.21, 0.15, TOP_Z + 0.03, 2, lie=True)
obj("bookcase__top_books", bm, [*CLOTH, PAGES], 0.0008)

# olive glazed jar, lathed
bm = bmesh.new()
profile = [(0.0, 0.0), (0.040, 0.0), (0.046, 0.012), (0.050, 0.05), (0.046, 0.095), (0.034, 0.112), (0.032, 0.125), (0.0, 0.125)]
verts = [bm.verts.new((r, 0.0, z)) for r, z in profile]
edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=40, use_merge=True)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)  # the spin faced every face in: the jar baked black
bmesh.ops.translate(bm, vec=(FRONT_X + 0.13, 0.62, TOP_Z), verts=bm.verts)
jar = obj("bookcase__jar", bm, [GLAZE], 0.001)
for p in jar.data.polygons:
    p.use_smooth = True

# a small snake plant: the corner plant's own meshes, linked, at half size
plant_src = bpy.data.objects["plant"]
small = bpy.data.objects.new("bookcase__plant", None)
small.empty_display_size = 0.05
COLL.objects.link(small)
small.parent = root
small.location = (FRONT_X + 0.15, 0.88, TOP_Z)
small.scale = (0.5, 0.5, 0.5)
small.rotation_euler = (0, 0, math.radians(35))
for child in plant_src.children:
    c = bpy.data.objects.new("bookcase__plant_" + child.name.split("__")[-1], child.data)
    COLL.objects.link(c)
    c.parent = small
    c.matrix_parent_inverse.identity()
    c.matrix_basis = plant_src.matrix_world.inverted() @ child.matrix_world
    for md in child.modifiers:
        new = c.modifiers.new(md.name, md.type)
        for prop in ("width", "segments", "limit_method", "harden_normals", "profile", "levels", "render_levels"):
            if hasattr(md, prop):
                setattr(new, prop, getattr(md, prop))

print("bookcase built:", sorted(o.name for o in root.children_recursive))
