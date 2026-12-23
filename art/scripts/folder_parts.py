"""Shared by the folders that open in the 3D room (build_open_folder.py, build_hero_folder.py): flat pieces of card and
paper, cut from an outline. In metres, facing -y, the hinge on the z axis.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

M = bpy.data.materials
W, H = 0.27, 0.31  # one side; open it is 0.54 x 0.31
SHEET_W, SHEET_H = 0.238, 0.284  # the sheets the words lie on (src/house/folder-place.ts)


def lin(h):
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (*(f(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)), 1)


def mat(name, colour, rough=0.75):
    m = M.get(name) or M.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = lin(colour), rough
    return m


def outline(x0, z0, x1, z1, r, tab=None):
    """A rounded rectangle; tab = (from, to, height) along its top edge."""
    pts = []
    for cx, cz, a in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        pts += [(cx + r * math.cos(math.radians(a + 15 * i)), cz + r * math.sin(math.radians(a + 15 * i))) for i in range(7)]
    if tab:
        a, b, h = tab
        pts[7:7] = [(b + 0.006, z1), (b, z1 + h - 0.003), (b - 0.003, z1 + h), (a + 0.003, z1 + h), (a, z1 + h - 0.003), (a - 0.006, z1)]
    return pts


def slab(col, name, shapes, m):
    """Flat pieces: (outline, y of the face to the viewer, thickness, turn in degrees)."""
    bm = bmesh.new()
    for pts, y, t, turn in shapes:
        one = bmesh.new()
        f = one.faces.new([one.verts.new((x, y, z)) for x, z in pts])
        out = bmesh.ops.extrude_face_region(one, geom=[f])["geom"]
        bmesh.ops.translate(one, vec=(0, t, 0), verts=[v for v in out if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(one, faces=one.faces)
        c = Vector((sum(p[0] for p in pts) / len(pts), 0, sum(p[1] for p in pts) / len(pts)))
        bmesh.ops.transform(one, matrix=Matrix.Translation(c) @ Matrix.Rotation(math.radians(turn), 4, "Y") @ Matrix.Translation(-c), verts=one.verts)
        me = bpy.data.meshes.new("t")
        one.to_mesh(me)
        one.free()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    return o
