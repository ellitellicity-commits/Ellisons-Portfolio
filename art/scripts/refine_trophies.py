"""The owner's fixes to the two ThunderHacks trophies (2026-12-22, #80):
- the cup's bolt, crumpled where it was wrapped onto the cup: a clean raised bolt that follows the cup's
  curve, in pale gold on a dark border, so it stands out
- the cup's handles, whose lower ends stopped short of it: they run into the cup, with a small joint at each end
- the big bolt's tip, which ran down over its stick: it stands on a small brass ball on top of the stick

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --python art/scripts/refine_trophies.py [-- --dry]

Saves scene.blend (not with --dry). Running it again changes nothing more. The low-poly copies (`__rt`) are
left as they are: the 3D room shows the full trophies in their place (export_trophies.py).
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

MM = 0.001
CUP, BIG = "trophy_1_cup", "trophy_2_bolt"
coll = bpy.data.collections["GLB_extras"]


def material(name, color, metallic, roughness):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Metallic"].default_value, p.inputs["Roughness"].default_value = metallic, roughness
    m.use_fake_user = True
    return m


def put(name, bm, mat, root):
    """The mesh (mm, in the trophy's own space) as this part, in place of the one it had."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.transform(Matrix.Scale(MM, 4))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.get(name)
    if o:
        old, o.data = o.data, me
        o.modifiers.clear()
        if not old.users:
            bpy.data.meshes.remove(old)
        me.name = name
    else:
        o = bpy.data.objects.new(name, me)
        coll.objects.link(o)
        o.parent = bpy.data.objects[root]
    bpy.context.view_layer.update()
    o.matrix_world = bpy.data.objects[root].matrix_world.copy()
    return o


# ---- the cup's bolt
BOLT = [(-3.2, 22), (9.6, 22), (3.4, 5.2), (11.2, 5.2), (-6.6, -23), (-1.4, -3.4), (-10.2, -3.4)]
MID_Z = 181.0


def cup_y(x, z, out):
    r = 39.0 + (z - 160.0) * 8.0 / 42.0 + out  # one clean cone over the cup's wall there
    return -math.sqrt(r * r - x * x)


def grown(pts, d):
    """The outline, d further out all round (mitred)."""
    out, n = [], len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    s = 1 if area > 0 else -1
    for i in range(n):
        a, b, c = (Vector(pts[(i + k) % n]) for k in (-1, 0, 1))
        n1, n2 = ((q - p).normalized() for p, q in ((a, b), (b, c)))
        n1, n2 = Vector((n1.y, -n1.x)) * s, Vector((n2.y, -n2.x)) * s
        m = (n1 + n2).normalized()
        out.append(tuple(b + m * min(d / max(0.25, m.dot(n1)), 2.6 * d)))
    return out


def on_cup(pts, front, back):
    """A plate of this outline, bent round the cup: its face `front` mm out of the wall, its back inside it."""
    bm = bmesh.new()
    flat = [bm.verts.new((x, 0, z)) for x, z in pts]
    for tri in tessellate_polygon([[Vector((x, z, 0)) for x, z in pts]]):
        bm.faces.new([flat[i] for i in tri])
    for _ in range(3):
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=1, use_grid_fill=True)
    face = list(bm.faces)
    rim = [e for e in bm.edges if e.is_boundary]
    side = bmesh.ops.extrude_edge_only(bm, edges=rim)["geom"]
    low = {v for v in side if isinstance(v, bmesh.types.BMVert)}
    for v in bm.verts:
        x, z = v.co.x, v.co.z + MID_Z
        v.co = (x, cup_y(x, z, back if v in low else front), z)
    for f in face:
        f.smooth = True
    for e in rim:
        e.smooth = False
    return bm


pale = material("MAT_gold_pale", (0.96, 0.82, 0.52), 1.0, 0.32)
put(f"{CUP}__bolt_border", on_cup(grown(BOLT, 1.7), 2.0, -3.0), bpy.data.materials["MAT_antique_field"], CUP)
put(f"{CUP}__bolt", on_cup(BOLT, 3.4, -3.0), pale, CUP)

# ---- its handles
PATH = [(44.2, 196.0), (47.9, 195.2), (53.6, 194.9), (59.1, 194.7), (64.1, 194.0), (68.5, 192.0), (72.0, 188.0), (74.3, 182.4),
        (74.8, 176.9), (73.7, 171.4), (71.4, 166.1), (68.0, 160.9), (64.0, 156.0), (60.0, 152.5), (55.7, 150.5), (51.2, 149.2),
        (46.4, 148.4), (41.3, 147.2), (36.5, 145.8), (32.0, 144.3), (28.0, 142.8)]


def spline(pts, k=3):
    p = [Vector((x, 0, z)) for x, z in pts]
    out = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for j in range(k):
            t = j / k
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [*out, p[-1]]


def handle(side):
    bm, line, rings = bmesh.new(), spline(PATH), []
    for i, c in enumerate(line):
        t = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        n = Vector((0, 1, 0)).cross(t)
        rings.append([bm.verts.new(c + 3.5 * (math.cos(a) * n + math.sin(a) * Vector((0, 1, 0)))) for a in (k * math.tau / 16 for k in range(16))])
    for a, b in zip(rings, rings[1:]):
        for k in range(16):
            bm.faces.new((a[k], a[(k + 1) % 16], b[(k + 1) % 16], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    for at, lean in (((46.4, 0, 195.7), 12), ((31.6, 0, 144.2), 28)):  # the joints: flat beads against the wall
        m = Matrix.Translation(at) @ Matrix.Rotation(math.radians(lean), 4, "Y") @ Matrix.Diagonal((2.6, 5.6, 5.6, 1))
        bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1, matrix=m)
    if side < 0:
        for v in bm.verts:
            v.co.x *= -1
    for f in bm.faces:
        f.smooth = len(f.verts) < 16
    return bm


for name, side in (("handle_R", 1), ("handle_L", -1)):
    put(f"{CUP}__{name}", handle(side), bpy.data.materials["MAT_brass"], CUP)

# ---- the big bolt on its stick
root = bpy.data.objects[BIG]
if not root.get("pf_tip_centred"):  # the tip over the middle of the stick
    for n in ("bolt", "enamel", "sparks"):
        o = bpy.data.objects[f"{BIG}__{n}"]
        o.matrix_world = Matrix.Translation(root.matrix_world.to_3x3() @ Vector((2.9 * MM, 0, 0))) @ o.matrix_world
    root["pf_tip_centred"] = True
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=4, radius2=4, depth=54, matrix=Matrix.Translation((0, 0, 58 + 27)))
for f in bm.faces:
    f.smooth = len(f.verts) == 4
for e in bm.edges:
    e.smooth = all(len(f.verts) == 4 for f in e.link_faces)
put(f"{BIG}__rod", bm, bpy.data.materials["MAT_brass"], BIG)
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=7.2, matrix=Matrix.Translation((0, 0, 115.6)))
bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=5.6, radius2=5.6, depth=2.4, matrix=Matrix.Translation((0, 0, 108.4)))
for f in bm.faces:
    f.smooth = len(f.verts) <= 4
for e in bm.edges:
    if any(len(f.verts) > 4 for f in e.link_faces):
        e.smooth = False
put(f"{BIG}__ball", bm, bpy.data.materials["MAT_brass"], BIG)

if "--dry" not in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
    print("SAVED scene.blend", flush=True)
