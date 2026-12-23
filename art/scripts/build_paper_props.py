"""The small illustrations on the papers' pages (#100; owner, 2026-12-22: "there should be a special page for each
interest too"): one toy scene per interest, after the owner's own words about it, and one per school.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/build_paper_props.py

Made as the house's other toys, in their materials: a football in a scarf before its goal, a volleyball over its net, a
hand that touches a light ("shape an idea out of thin air"), a page being built from blocks with a pencil, three friends
and their ball; a graduation cap, and a pile of books. Collection PAPER_props, in no scene. Saves scene.blend. Safe to run
again: it rebuilds only its own objects.
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, "/Users/eldigardonaz/Portfolio-Forge/art/scripts")
from toy_parts import D, M, MM, add, ball, collection, disc, mat, part, plate, rod, rounded, star  # noqa: E402

LINEN, WALNUT, SEAM, DARK, TOMATO, LEAF = (M[n] for n in ("MAT_inlay_linen", "MAT_inlay_walnut", "MAT_inlay_seam", "MAT_thread_dark", "MAT_lacquer_tomato", "MAT_lacquer_leaf"))
BLUSH, BRASS = M["MAT_thread_blush"], M["MAT_brass_satin"]
collection("PAPER_props", "paperprop__")
GRASS = mat("MAT_prop_grass", (0.16, 0.40, 0.14), 0.95)
BLUE = mat("MAT_prop_blue", (0.05, 0.16, 0.48), 0.6)
SUN = mat("MAT_prop_sun", (0.90, 0.56, 0.07), 0.6)
SKIN = mat("MAT_prop_skin", (0.86, 0.60, 0.40), 0.8)
CORAL = mat("MAT_prop_coral", (0.80, 0.20, 0.16), 0.75)
LILAC = mat("MAT_prop_lilac", (0.42, 0.34, 0.72), 0.75)
TEAL = mat("MAT_prop_teal", (0.05, 0.36, 0.36), 0.7)
SPARK = mat("MAT_prop_spark", (1.0, 0.72, 0.22), 0.5, 0.0, 1.8)
NAVY = mat("MAT_prop_navy", (0.02, 0.03, 0.10), 0.85)


def ring(bm, r, tube, at, idx, rot=None, n=64, arc=360, flat=1.0):
    """A ring (or a part of one) facing -Y."""
    a0 = math.radians(-arc / 2)
    pts = [Vector((r * math.cos(a0 + math.radians(arc) * i / n), 0, r * math.sin(a0 + math.radians(arc) * i / n))) for i in range(n + 1)]
    if rot:
        pts = [rot @ p for p in pts]
    for p, q in zip(pts, pts[1:]):
        rod(bm, p + Vector(at), q + Vector(at), tube, idx)
    for p in (pts[0], pts[-1]):
        add(bm, ball, p + Vector(at), (tube,) * 3, None, idx)


def smile(bm, at, w, h, r, idx, n=10):
    p = [Vector(at) + Vector((w * (2 * i / n - 1), 0, -h * (1 - (2 * i / n - 1) ** 2))) for i in range(n + 1)]
    for a, b in zip(p, p[1:]):
        rod(bm, a, b, r, idx)
    for q in p:
        add(bm, ball, q, (r,) * 3, None, idx)


# ---------- Soccer: the ball, wrapped in a supporter's scarf, in front of its goal
src = D["blockintro__ball"].data
bm = bmesh.new()
bm.from_mesh(src)
bmesh.ops.scale(bm, vec=(0.62,) * 3, verts=bm.verts)
bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(0.5, 3, "X") @ Matrix.Rotation(0.35, 3, "Z"), verts=bm.verts)
bmesh.ops.translate(bm, vec=(14 * MM, -46 * MM, 34 * MM), verts=bm.verts)
for x in (-70, 70):
    rod(bm, (x * MM, 0, 0), (x * MM, 0, 92 * MM), 3.4 * MM, 0)
    rod(bm, (x * MM, 0, 92 * MM), (x * 0.96 * MM, 42 * MM, 0), 1.6 * MM, 0)
rod(bm, (-73.4 * MM, 0, 92 * MM), (73.4 * MM, 0, 92 * MM), 3.4 * MM, 0)
for i in range(1, 12):
    x = (-70 + 140 * i / 12) * MM
    rod(bm, (x, 0, 92 * MM), (x, 42 * MM, 0), 0.55 * MM, 0)
for i in range(1, 8):
    k = i / 8
    rod(bm, (-70 * MM, 42 * MM * k, 92 * MM * (1 - k)), (70 * MM, 42 * MM * k, 92 * MM * (1 - k)), 0.55 * MM, 0)
rounded(bm, (178 * MM, 128 * MM, 7 * MM), (0, -14 * MM, -4 * MM), 3 * MM, 3)
for i in range(18):  # the scarf: stripes round its foot, its ends over the grass
    a0, a1 = 2 * math.pi * i / 18, 2 * math.pi * (i + 1) / 18
    c, r = Vector((14 * MM, -46 * MM, 12 * MM)), 29 * MM
    rod(bm, c + Vector((r * math.cos(a0), r * math.sin(a0), 0)), c + Vector((r * math.cos(a1), r * math.sin(a1), 0)), 7 * MM, 4 if i % 2 else 5)
for i in range(6):
    rounded(bm, (7.6 * MM, 13 * MM, 4 * MM), ((40 + 7.4 * i) * MM, (-66 - 1.5 * i) * MM, 2 * MM), 1.5 * MM, 4 if i % 2 else 5, Matrix.Rotation(-0.2, 4, "Z"))
part("soccer", bm, [LINEN, WALNUT, SEAM, GRASS, CORAL, SUN], 60)

# ---------- Volleyball: its three-strip panels, over the net
bm = bmesh.new()
R, N = 40 * MM, 30
for axis in range(3):
    for sgn in (1, -1):
        grid = []
        for i in range(N + 1):
            row = []
            for j in range(N + 1):
                u, v = math.tan((2 * i / N - 1) * math.pi / 4), math.tan((2 * j / N - 1) * math.pi / 4)
                p = [0, 0, 0]
                p[axis], p[(axis + 1) % 3], p[(axis + 2) % 3] = sgn, u, v
                seam = i % 10 == 0 or j in (0, N)
                row.append(bm.verts.new(Vector(p).normalized() * R * (0.968 if seam else 1.0)))
            grid.append(row)
        for i in range(N):
            for j in range(N):
                f = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
                f.material_index = (0, 1, 2)[(i // 10 + axis) % 3]
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(0.5, 3, "X") @ Matrix.Rotation(0.55, 3, "Z"), verts=bm.verts)
bmesh.ops.translate(bm, vec=(18 * MM, -34 * MM, 98 * MM), verts=bm.verts)
for x in (-78, 78):
    rod(bm, (x * MM, 0, -4 * MM), (x * MM, 0, 88 * MM), 3.6 * MM, 3)
    add(bm, ball, (x * MM, 0, 90 * MM), (5 * MM,) * 3, None, 3)
for z in (80, 34):
    rounded(bm, (152 * MM, 3 * MM, 7 * MM), (0, 0, z * MM), 1.2 * MM, 1)
for i in range(1, 19):
    x = (-76 + 152 * i / 19) * MM
    rod(bm, (x, 0, 36 * MM), (x, 0, 78 * MM), 0.6 * MM, 1)
for i in range(1, 6):
    rod(bm, (-76 * MM, 0, (34 + 46 * i / 6) * MM), (76 * MM, 0, (34 + 46 * i / 6) * MM), 0.6 * MM, 1)
rounded(bm, (190 * MM, 96 * MM, 7 * MM), (0, -10 * MM, -4 * MM), 3 * MM, 2)
rounded(bm, (172 * MM, 2.4 * MM, 1.2 * MM), (0, -46 * MM, 0), 0.5 * MM, 1)
part("volleyball", bm, [BLUE, LINEN, SUN, WALNUT], 60)

# ---------- HCI: a hand, and the light it has just touched
bm = bmesh.new()
tilt = Matrix.Rotation(math.radians(-28), 4, "Y")
H = lambda x, y, z: tilt @ Vector((x * MM, y * MM, z * MM)) + Vector((30 * MM, 0, -22 * MM))


def limb(a, b, r, idx=0):
    rod(bm, H(*a), H(*b), r * MM, idx)
    for p in (a, b):
        add(bm, ball, H(*p), (r * MM,) * 3, None, idx)


add(bm, ball, H(4, 0, 0), (25 * MM, 14 * MM, 26 * MM), tilt, 0)  # palm
limb((-12, -3, 8), (-14, -4, 58), 7.6)  # the finger that points
limb((3, -8, 20), (3, -16, 6), 8)  # and three that are folded
limb((16, -8, 17), (15, -15, 4), 7.6)
limb((27, -6, 11), (25, -13, 0), 6.8)
limb((-18, -4, -10), (-26, -10, 12), 7.4)  # the thumb
limb((6, 0, -22), (8, 0, -34), 17)
add(bm, lambda t: bmesh.ops.create_cone(t, cap_ends=True, segments=48, radius1=1, radius2=1, depth=1), H(8.5, 0, -42), (23 * MM, 21 * MM, 22 * MM), tilt, 1)
add(bm, lambda t: bmesh.ops.create_cone(t, cap_ends=True, segments=48, radius1=1, radius2=1, depth=1), H(8.1, 0, -32), (24.5 * MM, 22.5 * MM, 6 * MM), tilt, 3)
tip = H(-14.5, -4, 74)
add(bm, ball, tip, (8 * MM,) * 3, None, 2)
for r, arc in ((19, 210), (30, 170), (41, 130)):
    ring(bm, r * MM, 1.9 * MM, tip, 4 if r == 30 else 2, Matrix.Rotation(math.radians(-118), 3, "Y"), 40, arc)
for a, l in ((152, 58), (118, 62), (84, 57)):
    d = Vector((math.cos(math.radians(a)), 0, math.sin(math.radians(a))))
    add(bm, ball, tip + d * l * MM, (3.4 * MM,) * 3, None, 5)
part("hci", bm, [SKIN, TEAL, SPARK, LINEN, CORAL, LILAC], 60)

# ---------- UI/UX: a page, put together from blocks, and the pencil that drew it
bm = bmesh.new()
rounded(bm, (150 * MM, 10 * MM, 108 * MM), (0, 0, 0), 4 * MM, 0)
rounded(bm, (150 * MM, 12 * MM, 16 * MM), (0, -0.6 * MM, 46.2 * MM), 4 * MM, 1)
for i, c in enumerate((2, 3, 4)):
    add(bm, ball, ((-64 + 10 * i) * MM, -7 * MM, 46 * MM), (3.4 * MM, 1.8 * MM, 3.4 * MM), None, c)
rounded(bm, (62 * MM, 7 * MM, 50 * MM), (-36 * MM, -6 * MM, 5 * MM), 3 * MM, 5)  # a picture: sun and hills
add(bm, ball, (-20 * MM, -10 * MM, 17 * MM), (7 * MM, 2 * MM, 7 * MM), None, 3)
plate(bm, [(-65 * MM, -18 * MM), (-8 * MM, -18 * MM), (-22 * MM, 0), (-32 * MM, -9 * MM), (-49 * MM, 10 * MM), (-65 * MM, -6 * MM)][::-1], 3 * MM, 4, 0.8 * MM, -9 * MM)
for i, l in enumerate((56, 48, 52)):
    rounded(bm, (l * MM, 5 * MM, 6 * MM), ((8 + l / 2) * MM, -5.5 * MM, (24 - 13 * i) * MM), 2 * MM, 1 if i == 0 else 6)
rounded(bm, (40 * MM, 8 * MM, 15 * MM), (28 * MM, -7 * MM, -17 * MM), 5 * MM, 2)  # the button everyone presses
for i, c in enumerate((3, 4, 5)):
    rounded(bm, (40 * MM, 6 * MM, 14 * MM), ((-46 + 46 * i) * MM, -5 * MM, -40 * MM), 3 * MM, c)
# the pencil
a, b = Vector((86 * MM, -24 * MM, 52 * MM)), Vector((50 * MM, -20 * MM, -20 * MM))
q = (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
L = (b - a).length
cyl = lambda n, r2: (lambda t: bmesh.ops.create_cone(t, cap_ends=True, segments=n, radius1=1, radius2=r2, depth=1))
at = lambda k: a + (b - a) * k
add(bm, cyl(6, 1), at(0.44), (6 * MM, 6 * MM, L * 0.72), q, 3)
add(bm, cyl(32, 0.32), at(0.88), (6 * MM, 6 * MM, L * 0.16), q, 7)
add(bm, cyl(24, 0.05), at(0.98), (2 * MM, 2 * MM, L * 0.06), q, 6)
add(bm, cyl(32, 1), at(0.055), (6.2 * MM, 6.2 * MM, L * 0.05), q, 8)
add(bm, cyl(32, 0.86), at(-0.005), (5.8 * MM, 5.8 * MM, L * 0.08), q, 2)
part("uiux", bm, [LINEN, BLUE, CORAL, SUN, LEAF, LILAC, DARK, SKIN, BRASS], 40)

# ---------- Hanging out with friends: three of them, side by side, and their ball
bm = bmesh.new()
for x, y, s, lean, c in ((-44, 2, 0.94, 7, 1), (0, -4, 1.06, -2, 2), (45, 2, 0.98, -8, 3)):
    t = Matrix.Translation((x * MM, y * MM, 0)) @ Matrix.Rotation(math.radians(lean), 4, "Y")
    k = s * MM
    P = lambda *v: t @ (Vector(v) * k)
    prof = [(0, 0), (17, 0), (19, 3), (18, 18), (14, 38), (10, 50), (0, 52)]
    rows = [[bm.verts.new(P(r * math.cos(2 * math.pi * j / 40), r * math.sin(2 * math.pi * j / 40), z)) for j in range(40)] for r, z in prof[1:-1]]
    for a_, b_ in zip(rows, rows[1:]):
        for j in range(40):
            bm.faces.new((a_[j], a_[(j + 1) % 40], b_[(j + 1) % 40], b_[j])).material_index = c
    bm.faces.new(rows[0][::-1]).material_index = c
    bm.faces.new(rows[-1]).material_index = c
    add(bm, ball, P(0, 0, 64), (18 * k,) * 3, None, 0)
    add(bm, ball, P(0, 2.5, 68), (18.8 * k, 18 * k, 16.5 * k), None, 4 if c == 1 else 5 if c == 2 else 8)  # hair
    for e in (-1, 1):
        add(bm, ball, P(e * 6.4, -17.2, 62), (1.9 * k, 1.2 * k, 2.5 * k), None, 4)
        add(bm, ball, P(e * 10.6, -14.6, 57), (2.8 * k, 1.0 * k, 1.8 * k), None, 6)
        sh = P(e * 14, -2, 40)  # arms round each other
        hand = P(e * 24, -9, 33)
        rod(bm, sh, hand, 4.4 * k, c)
        for p_ in (sh, hand):
            add(bm, ball, p_, (4.4 * k,) * 3, None, c)
    smile(bm, P(0, -17.6, 58.5), 4.6 * k, 3.2 * k, 0.8 * k, 4)
rounded(bm, (150 * MM, 78 * MM, 7 * MM), (0, -8 * MM, -4 * MM), 3 * MM, 7)
f0 = len(bm.faces)
m = src.copy()
t2 = bmesh.new()
t2.from_mesh(m)
bmesh.ops.scale(t2, vec=(0.25,) * 3, verts=t2.verts)
bmesh.ops.translate(t2, vec=(24 * MM, -36 * MM, 13.5 * MM), verts=t2.verts)
t2.to_mesh(m)
bm.from_mesh(m)
bm.faces.ensure_lookup_table()
for f in bm.faces[f0:]:
    f.material_index = (9, 5, 4)[f.material_index]
bpy.data.meshes.remove(m)
t2.free()
part("friends", bm, [SKIN, CORAL, SUN, BLUE, DARK, WALNUT, BLUSH, GRASS, SEAM, LINEN], 60)

# ---------- the schools: a cap with its tassel, and a pile of books with an apple
bm = bmesh.new()
add(bm, lambda t: bmesh.ops.create_cone(t, cap_ends=True, segments=64, radius1=1, radius2=0.94, depth=1), (0, 0, 10 * MM), (31 * MM, 31 * MM, 28 * MM), None, 0)
rounded(bm, (92 * MM, 92 * MM, 5 * MM), (0, 0, 27 * MM), 1.6 * MM, 0, Matrix.Rotation(math.pi / 4, 4, "Z"))
add(bm, ball, (0, 0, 30.5 * MM), (5 * MM, 5 * MM, 2.6 * MM), None, 1)
cord = [Vector(p) * MM for p in ((0, 0, 31), (-18, -20, 31.2), (-31, -33, 30.6), (-34, -36, 22), (-34.5, -36.5, 4))]
for a, b in zip(cord, cord[1:]):
    rod(bm, a, b, 1.1 * MM, 1)
    add(bm, ball, b, (1.1 * MM,) * 3, None, 1)
add(bm, ball, cord[-1], (3.4 * MM,) * 3, None, 1)
add(bm, lambda t: bmesh.ops.create_cone(t, cap_ends=True, segments=32, radius1=1, radius2=0.55, depth=1), cord[-1] + Vector((0, 0, -11 * MM)), (4.8 * MM, 4.8 * MM, 18 * MM), None, 1)
part("cap", bm, [NAVY, SUN], 40)
bm = bmesh.new()
z = 0
for (w, d, h, a, c) in ((104, 72, 17, 4, 1), (94, 66, 14, -7, 2), (84, 60, 19, 9, 3)):
    q = Matrix.Rotation(math.radians(a), 4, "Z")
    rounded(bm, ((w - 5) * MM, (d - 5) * MM, (h - 5) * MM), (0, 0, (z + h / 2) * MM), 0.8 * MM, 0, q)
    for s in (0, 1):
        rounded(bm, (w * MM, d * MM, 2.8 * MM), (0, 0, (z + 1.4 + s * (h - 2.8)) * MM), 1.1 * MM, c, q)
    rounded(bm, (4 * MM, d * MM, h * MM), q @ Vector((-w / 2 * MM, 0, (z + h / 2) * MM)), 1.8 * MM, c, q)
    z += h
rows = []
for i in range(25):  # an apple: a ball with a dip at its stalk and its foot
    th = math.pi * i / 24
    r = 16 * MM * (1 - 0.36 * math.exp(-((th / 0.42) ** 2)) - 0.16 * math.exp(-(((math.pi - th) / 0.35) ** 2)))
    rows.append([bm.verts.new((r * math.sin(th) * math.cos(2 * math.pi * j / 40) + 8 * MM, r * math.sin(th) * math.sin(2 * math.pi * j / 40), (z + 14.6) * MM + r * math.cos(th))) for j in range(40)])
for a_, b_ in zip(rows, rows[1:]):
    for j in range(40):
        bm.faces.new((a_[j], b_[j], b_[(j + 1) % 40], a_[(j + 1) % 40])).material_index = 4
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
rod(bm, (8 * MM, 0, (z + 23) * MM), (10.5 * MM, 0, (z + 34) * MM), 1.1 * MM, 5)
add(bm, ball, (17 * MM, 0, (z + 32) * MM), (8 * MM, 1.4 * MM, 3.6 * MM), Matrix.Rotation(-0.4, 4, "Y"), 6)
part("books", bm, [LINEN, LEAF, SUN, BLUE, TOMATO, WALNUT, LEAF], 40)

bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
print("paper props built and saved:", [(o.name.split("__")[1], len(o.data.polygons)) for o in bpy.data.collections["PAPER_props"].objects])
