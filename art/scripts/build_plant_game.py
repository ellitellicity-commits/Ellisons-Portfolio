"""The laptop's plant game (#97; Step 5, object 13): a sunflower in a pot at six stages, the seven odd things
it asks for, and what it wears in bloom. All in a scene of its own, "PlantGame": nothing in the room changes.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --python art/scripts/build_plant_game.py [-- --dry]

Safe to run again: it rebuilds its own scene. Saves scene.blend (not with --dry). render_plant_game.py renders it.
Every sprite is an empty GAME_<name> with its parts under it, all at the origin:
- pot, plant_0..5 (0 a sprout, 5 full bloom), wear_sunglasses, wear_scarf   share one frame: they stack
- face_pot_<mood>, face_4_<mood>, face_5_<mood>   its face, in the same frame: on the pot until it flowers, then on the flower
- milk, song, coffee, story, sunglasses, joke, scarf                        each in a square frame
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

DRY = "--dry" in sys.argv
FONT = "/Users/eldigardonaz/Portfolio-Forge/art/fonts/BagelFatOne-Regular.ttf"
if old := bpy.data.scenes.get("PlantGame"):
    for o in list(old.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.scenes.remove(old)
sc = bpy.data.scenes.new("PlantGame")
pi, sin, cos = math.pi, math.sin, math.cos


def mat(name, colour, rough=0.55, metal=0.0):
    m = bpy.data.materials.get(f"MAT_game_{name}") or bpy.data.materials.new(f"MAT_game_{name}")
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*colour, 1)
    p.inputs["Roughness"].default_value, p.inputs["Metallic"].default_value = rough, metal
    return m


LEAF, STEM = mat("leaf", (0.13, 0.34, 0.075)), mat("stem", (0.2, 0.42, 0.1))
PETAL, PETAL_IN = mat("petal", (0.72, 0.36, 0.0), 0.6), mat("petal_inner", (0.6, 0.22, 0.0), 0.6)
SEED, SEED_IN = mat("seed", (0.1, 0.042, 0.016), 0.6), mat("seed_inner", (0.26, 0.12, 0.03), 0.6)
CLAY, SOIL = mat("clay", (0.56, 0.2, 0.095), 0.7), mat("soil", (0.06, 0.033, 0.02), 0.95)
CREAM, RED = mat("cream", (0.86, 0.79, 0.65), 0.5), mat("red", (0.62, 0.07, 0.05), 0.45)
BLUE, NAVY = mat("blue", (0.2, 0.36, 0.56), 0.5), mat("navy", (0.03, 0.055, 0.11), 0.5)
BRASS, BLACK = mat("brass", (0.86, 0.6, 0.22), 0.28, 1.0), mat("black", (0.012, 0.012, 0.015), 0.12)
COFFEE, OLIVE = mat("coffee", (0.09, 0.035, 0.012), 0.2), mat("olive", (0.3, 0.33, 0.13), 0.5)


def group(name):
    e = bpy.data.objects.new(f"GAME_{name}", None)
    sc.collection.objects.link(e)
    return e


def obj(name, parent, bm, mats, smooth=True, bevel=0.0):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(f"{parent.name}__{name}", me)
    sc.collection.objects.link(o)
    o.parent = parent
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, 4, "ANGLE"
    return o


def lathe(profile, n=64):
    bm = bmesh.new()
    rings = [[bm.verts.new((r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), z)) for i in range(n)] for r, z in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    return bm


def tube(points, radius, closed=False, n=14):
    """A round tube through the points (Vectors); radius a number or a function of 0..1."""
    bm, rings, N = bmesh.new(), [], len(points)
    side = Vector((0, 1, 0))
    for i, p in enumerate(points):
        a, b = points[(i - 1) % N if closed else max(0, i - 1)], points[(i + 1) % N if closed else min(N - 1, i + 1)]
        t = (b - a).normalized()
        u = (side - t * side.dot(t)).normalized() if abs(side.dot(t)) < 0.98 else Vector((1, 0, 0))
        w = t.cross(u)
        r = radius(i / (N - 1)) if callable(radius) else radius
        rings.append([bm.verts.new(p + (u * cos(2 * pi * k / n) + w * sin(2 * pi * k / n)) * r) for k in range(n)])
    for i in range(N if closed else N - 1):
        a, b = rings[i], rings[(i + 1) % N]
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if not closed:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])
    return bm


def box(w, d, h, at=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bm.transform(Matrix.Translation(at) @ Matrix.Diagonal((w, d, h, 1)))
    return bm


def slab(outline, thick, y=0.0):
    """A flat shape standing up, facing the camera (-y): outline of (x, z)."""
    bm = bmesh.new()
    f, b = ([bm.verts.new((x, y + s * thick / 2, z)) for x, z in outline] for s in (-1, 1))
    bm.faces.new(f)
    bm.faces.new(b[::-1])
    for i in range(len(f)):
        j = (i + 1) % len(f)
        bm.faces.new((f[i], b[i], b[j], f[j]))
    return bm


def rounded(w, h, r, cx=0.0, cz=0.0, n=8):
    return [(cx + sx * (w / 2 - r) + r * cos(a), cz + sz * (h / 2 - r) + r * sin(a))
            for sx, sz, a0 in ((1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi), (1, -1, 3 * pi / 2)) for a in (a0 + pi / 2 * i / n for i in range(n + 1))]


def words(name, parent, text, size, at, material, extrude=0.02):
    c = bpy.data.curves.new(f"{parent.name}__{name}", "FONT")
    c.body, c.size, c.extrude, c.align_x, c.align_y = text, size, extrude, "CENTER", "CENTER"
    c.font = bpy.data.fonts.load(FONT, check_existing=True)
    c.materials.append(material)
    o = bpy.data.objects.new(f"{parent.name}__{name}", c)
    sc.collection.objects.link(o)
    o.parent = parent
    o.location, o.rotation_euler = at, (pi / 2, 0, 0)
    return o


# ------------------------------------------------------------------ the pot
SOIL_Z = 0.72
g = group("pot")
obj("clay", g, lathe([(0, 0), (0.36, 0), (0.385, 0.02), (0.475, 0.56), (0.545, 0.575), (0.56, 0.6), (0.565, 0.77), (0.55, 0.8), (0.5, 0.8), (0.48, 0.77), (0.47, 0.66)]), [CLAY])
bm = lathe([(0.476, SOIL_Z - 0.03), (0.42, SOIL_Z), (0.2, SOIL_Z + 0.025), (0, SOIL_Z + 0.03)])
for v in bm.verts:
    v.co.z += 0.014 * sin(v.co.x * 41) * cos(v.co.y * 37)
obj("soil", g, bm, [SOIL])


# ------------------------------------------------------------------ the sunflower
def leaf(length, width, rise, fall):
    """Along x, across y, veined by a fold down its middle."""
    bm, U, V = bmesh.new(), 14, 8
    rows = []
    for i in range(U + 1):
        u = i / U
        w = width * (sin(pi * u ** 0.62) ** 0.85 if 0 < u < 1 else 0.02)
        rows.append([bm.verts.new((length * u, w * v, length * (rise * u - fall * u * u) + 0.16 * w * abs(v) - 0.05 * w * v * v)) for v in (2 * k / V - 1 for k in range(V + 1))])
    for a, b in zip(rows, rows[1:]):
        for k in range(V):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    return bm


def stem_at(h, t):
    return Vector((0.055 * sin(t * 2.6) * min(1, h), 0, SOIL_Z + h * t))


def petals(bm, count, r0, length, width, lift, turn, cup):
    """A ring of petals round the head's axis (z), opened by `lift` radians from flat (0) to shut (pi / 2)."""
    for k in range(count):
        a = 2 * pi * (k + turn) / count
        L = length * (1 + 0.07 * sin(k * 2.4))
        rows, U, V = [], 8, 4
        for i in range(U + 1):
            u = i / U
            w = width * (sin(pi * min(0.985, 0.12 + 0.88 * u) ** 0.9))
            r, z = r0 + L * u * cos(lift), L * u * sin(lift) - cup * u * u
            rows.append([bm.verts.new(Matrix.Rotation(a, 3, "Z") @ Vector((r, w * v, z + 0.25 * w * v * v))) for v in (2 * j / V - 1 for j in range(V + 1))])
        for p, q in zip(rows, rows[1:]):
            for j in range(V):
                bm.faces.new((p[j], p[j + 1], q[j + 1], q[j]))


def solid(o, t):
    m = o.modifiers.new("thick", "SOLIDIFY")
    m.thickness, m.offset = t, 0
    s = o.modifiers.new("round", "SUBSURF")
    s.levels = s.render_levels = 1
    return o


FACE = Matrix.Rotation(math.radians(80), 4, "X")  # the head looks at the visitor, a little up


HONEY = mat("honey", (0.62, 0.3, 0.075), 0.55)


def plate(r, q):
    """How far out the smooth round of a head of radius r is, q from its middle."""
    return 0.2 * r - 0.1 * r * (q / (0.5 * r)) ** 2.2


def head(g, at, r, lift, seeds=True):
    top = Matrix.Translation(at) @ FACE
    for name, n, turn, length, width, li, m in (("petals_back", 17, 0.5, 0.98, 0.17, lift - 0.06, PETAL_IN), ("petals", 17, 0.0, 0.92, 0.165, lift + 0.1, PETAL)):
        bm = bmesh.new()
        petals(bm, n, r * 0.52, r * length * 0.62, r * width, li, turn, 0.06 * r)
        bm.transform(top)
        solid(obj(name, g, bm, [m]), 0.012 * r)
    bm = lathe([(0, 0.17 * r), (0.3 * r, 0.15 * r), (0.48 * r, 0.09 * r), (0.56 * r, 0), (0.45 * r, -0.12 * r), (0.12 * r, -0.2 * r), (0, -0.2 * r)], 40)
    bm.transform(top)
    obj("disc", g, bm, [SEED])
    bm = bmesh.new()
    N = 170
    for k in range(N):
        q = 0.53 * r * math.sqrt((k + 0.5) / N)
        a = k * 2.399963
        z = 0.17 * r - 0.1 * r * (q / (0.5 * r)) ** 2.2
        s = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.026 * r, matrix=Matrix.Translation((q * cos(a), q * sin(a), z)))
        for f in {f for v in s["verts"] for f in v.link_faces}:
            f.material_index = 0 if q > 0.485 * r else 1
    bm.transform(top)
    obj("seeds", g, bm, [SEED, SEED_IN])
    # its face is on a smooth round in the middle, the seeds all round it
    bm = lathe([(0, plate(r, 0))] + [(0.44 * r * k / 10, plate(r, 0.44 * r * k / 10)) for k in range(1, 11)] + [(0.455 * r, plate(r, 0.455 * r) - 0.035 * r)], 48)
    bm.transform(top)
    obj("plate", g, bm, [HONEY])
    bm = bmesh.new()  # green sepals behind
    petals(bm, 11, r * 0.4, r * 0.34, r * 0.11, lift + 0.05, 0.25, 0.02)
    bm.transform(top @ Matrix.Translation((0, 0, -0.09 * r)))
    solid(obj("sepals", g, bm, [LEAF]), 0.02 * r)


STAGES = [  # height, leaves (how far up, turn in degrees: 0 right, 180 left, minus toward the visitor; length)
    (0.2, [(1, 8, 0.24), (1, 172, 0.24)]),
    (0.46, [(0.6, -14, 0.36), (0.72, 190, 0.38), (1, 30, 0.2), (1, 155, 0.2)]),
    (0.8, [(0.36, -16, 0.46), (0.48, 195, 0.48), (0.74, 12, 0.4), (0.84, 170, 0.38), (1, -40, 0.18), (1, 215, 0.18)]),
    (1.08, [(0.3, -16, 0.52), (0.4, 196, 0.54), (0.62, 10, 0.46), (0.72, 172, 0.44)]),
    (1.26, [(0.27, -16, 0.56), (0.36, 196, 0.58), (0.56, 10, 0.5), (0.65, 172, 0.48)]),
    (1.4, [(0.25, -16, 0.6), (0.34, 196, 0.62), (0.53, 10, 0.54), (0.61, 172, 0.52)]),
]
for i, (h, leaves) in enumerate(STAGES):
    g = group(f"plant_{i}")
    r0 = 0.024 + 0.006 * i
    obj("stem", g, tube([stem_at(h, k / 16) - Vector((0, 0, 0.04 if k == 0 else 0)) for k in range(17)], lambda t, r=r0: r * (1.15 - 0.35 * t)), [STEM])
    for k, (t, deg, length) in enumerate(leaves):
        bm = leaf(length, length * (0.36 if i else 0.3), 0.62 if t < 1 else 0.95, 0.5)
        bm.transform(Matrix.Translation(stem_at(h, t)) @ Matrix.Rotation(math.radians(deg), 4, "Z") @ Matrix.Rotation(math.radians(24), 4, "X" if deg < 90 else "X"))
        solid(obj(f"leaf_{k}", g, bm, [LEAF]), 0.014)
    tip = stem_at(h, 1) + Vector((0, -0.03, 0.02))
    if i == 3:  # a bud, a little yellow showing
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=0.115)
        bm.transform(Matrix.Translation(tip + Vector((0, 0, 0.1))) @ Matrix.Diagonal((1, 1, 1.12, 1)))
        obj("bud", g, bm, [PETAL])
        bm = bmesh.new()
        petals(bm, 9, 0.1, 0.22, 0.065, 1.32, 0, -0.03)
        bm.transform(Matrix.Translation(tip + Vector((0, 0, 0.0))))
        solid(obj("sepals", g, bm, [LEAF]), 0.016)
    elif i == 4:
        head(g, tip + Vector((0, -0.02, 0.06)), 0.4, 0.75)
    elif i == 5:
        head(g, tip + Vector((0, -0.04, 0.1)), 0.66, 0.1)
BLOOM = stem_at(STAGES[5][0], 1) + Vector((0, -0.07, 0.12))


# ------------------------------------------------------------------ sunglasses, scarf (given, and worn)
def sunglasses(g, at, s, tilt):
    M = Matrix.Translation(at) @ Matrix.Rotation(tilt, 4, "X") @ Matrix.Diagonal((s, s, s, 1))
    for side in (-1, 1):
        shape = [(side * x, z) for x, z in rounded(0.44, 0.34, 0.13, 0.27, 0)]
        frame = [(side * x, z) for x, z in rounded(0.52, 0.42, 0.16, 0.27, 0)]
        for name, sh, th, y, m in (("frame", frame, 0.05, 0.0, RED), ("lens", shape, 0.05, -0.015, BLACK)):
            bm = slab(sh, th, y)
            bm.transform(M)
            obj(f"{name}_{side}", g, bm, [m], smooth=False, bevel=0.012 * s)
        bm = slab([(side * (0.12 + 0.05 * a + 0.09 * b), 0.09 - 0.16 * a + 0.02 * b) for a, b in ((0, 0), (0, 1), (1, 1), (1, 0))], 0.004, -0.043)
        bm.transform(M)
        obj(f"glint_{side}", g, bm, [CREAM], smooth=False)
    bm = tube([Vector((x, -0.005, 0.07 + 0.035 * cos(x * 20))) for x in (-0.06, -0.03, 0, 0.03, 0.06)], 0.024)
    bm.transform(M)
    obj("bridge", g, bm, [RED])


def scarf(g, at, s, loop=0.3):
    """A knitted ring in two colours with two tails hanging in front."""
    M = Matrix.Translation(at) @ Matrix.Diagonal((s, s, s, 1))
    N = 72
    ring = [Vector((loop * cos(2 * pi * k / N), loop * 0.8 * sin(2 * pi * k / N), 0.02 * sin(4 * pi * k / N))) for k in range(N)]
    bm = tube(ring, 0.105, closed=True, n=16)
    bm.faces.ensure_lookup_table()
    for k, f in enumerate(bm.faces):
        f.material_index = (k // 16 // 6) % 2
    for v in bm.verts:  # the knit's ridges
        a = math.atan2(v.co.y, v.co.x)
        v.co.z += 0.008 * sin(a * 36)
    bm.transform(M)
    obj("ring", g, bm, [RED, CREAM])
    for name, x, length, lean in (("tail_a", 0.07, 0.56, 0.16), ("tail_b", -0.05, 0.44, -0.2)):
        bm, W, H = bmesh.new(), 6, 28
        rows = [[bm.verts.new((x + lean * (j / H) + 0.17 * (i / W - 0.5), -loop * 0.8 - 0.1 - 0.02 * sin(j * 0.9), -length * j / H)) for i in range(W + 1)] for j in range(H + 1)]
        for j in range(H):
            for i in range(W):
                bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i])).material_index = (j // 4) % 2
        bm.transform(M)
        o = obj(name, g, bm, [RED, CREAM])
        solid(o, 0.045 * s)
        for i in range(5):
            fx = x + lean + 0.15 * (i / 4 - 0.5)
            bm = tube([Vector((fx, -loop * 0.8 - 0.1, -length)), Vector((fx + 0.01 * (i - 2), -loop * 0.8 - 0.1, -length - 0.085))], 0.013, n=8)
            bm.transform(M)
            obj(f"{name}_fringe_{i}", g, bm, [CREAM])


sunglasses(group("wear_sunglasses"), BLOOM + Vector((0, -0.2, 0.1)), 0.52, math.radians(-10))
scarf(group("wear_scarf"), stem_at(STAGES[5][0], 0.5), 0.6)
sunglasses(group("sunglasses"), Vector((0, 0, 0)), 0.98, math.radians(-6))
scarf(group("scarf"), Vector((0, 0, 0.2)), 0.98, 0.32)

# ------------------------------------------------------------------ its face (owner, 2026-12-23: "an expressive face")
# Drawn flat, one unit from its middle to its side, then laid on the pot's round front or on the flower's smooth middle.
INK, SPARK = mat("ink", (0.022, 0.012, 0.012), 0.12), mat("spark", (1, 0.98, 0.92), 0.3)
BLUSH, MOUTH, TONGUE, TEAR = mat("blush", (0.86, 0.17, 0.14), 0.6), mat("mouth", (0.13, 0.012, 0.018), 0.4), mat("tongue", (0.8, 0.17, 0.17), 0.35), mat("tear", (0.25, 0.62, 0.95), 0.05)


def on_pot(x, out, z):
    s, z = 0.37, 0.305 + 0.35 * z
    r = 0.385 + (z - 0.02) * 0.09 / 0.54 + out * s
    a = x * s / 0.44
    return Vector((r * sin(a), -r * cos(a), z))


def on_head(at, r):
    top = Matrix.Translation(at) @ FACE

    def place(x, out, z):
        s = 0.37 * r
        return top @ Vector((x * s, z * s, plate(r, s * math.hypot(x, z)) + out * s))
    return place


def face(name, place, mood):
    g, n = group(name), [0]

    def part(bm, m):  # a flat part, laid on
        for v in bm.verts:
            v.co = place(v.co.x, -v.co.y, v.co.z)
        n[0] += 1
        obj(f"part_{n[0]}", g, bm, [m])

    def ball(x, z, w, h, m, out=0.0, deep=0.07, turn=0.0):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=1, matrix=Matrix.Translation((x, -out, z)) @ Matrix.Rotation(turn, 4, "Y") @ Matrix.Diagonal((w, deep, h, 1)))
        part(bm, m)

    def line(pts, thick=0.052, m=INK, out=0.02):
        P = [Vector((x, -out, z)) for x, z in pts]
        part(tube(P, lambda t: thick * (0.62 + 0.38 * sin(pi * t))), m)
        for p in (P[0], P[-1]):
            ball(p.x, p.z, thick * 0.64, thick * 0.64, m, out, thick * 0.64)

    def arc(x, z, w, h, k=14):  # up in the middle by h (minus: down)
        return [(x + w * (2 * i / k - 1), z + h * (1 - (2 * i / k - 1) ** 2)) for i in range(k + 1)]

    def shape(pts, m, out, thick=0.05):
        part(slab(pts, thick, -out), m)

    def laugh(z, w, h, tongue=0.62):  # an open mouth, its top a gentle curve
        up = arc(0, z, w, -0.07, 20)
        low = [(w * cos(a), z - h * sin(a) ** 0.8) for a in (pi * i / 24 for i in range(1, 24))]
        shape(up + low, MOUTH, 0.03)
        t = [(w * tongue * cos(a), z - h * 0.93 + h * 0.36 * max(0, sin(a))) if sin(a) > 0 else (w * tongue * cos(a), z - h * 0.93 + h * 0.02 * sin(a)) for a in (2 * pi * i / 28 for i in range(28))]
        t = [(x, max(q, z - h * max(0.0, 1 - (x / w) ** 2) ** 0.4 + 0.02)) for x, q in t]
        shape(t, TONGUE, 0.055, 0.03)

    def eyes(w=0.17, h=0.25, look=0.0, z=0.16):
        for x in (-0.47, 0.47):
            ball(x, z, w, h, INK, 0.0, 0.1)
            ball(x + look * 0.5 - 0.05, z + h * 0.42, w * 0.4, w * 0.44, SPARK, 0.095, 0.03)
            ball(x + look * 0.5 + 0.06, z - h * 0.38, w * 0.2, w * 0.22, SPARK, 0.09, 0.03)

    def brows(z, slant, w=0.17, lift=0.05):  # slant: their inner ends up (plus) or down
        for s in (-1, 1):
            line([(s * (0.47 + w * (1 - 2 * i / 10)), z + slant * (2 * i / 10 - 1) + lift * (1 - (2 * i / 10 - 1) ** 2)) for i in range(11)], 0.042)

    def cheeks(k=1.0):
        for x in (-0.84, 0.84):
            ball(x, -0.17, 0.15 * k, 0.1 * k, BLUSH, 0.0, 0.03)

    cheeks(1.25 if mood in ("happy", "wow") else 1.0)
    if mood == "ask":
        eyes(look=0.05)
        brows(0.55, 0.05)
        laugh(-0.24, 0.19, 0.22)
    elif mood == "blink":
        for x in (-0.47, 0.47):
            line(arc(x, 0.12, 0.17, -0.09))
        laugh(-0.24, 0.19, 0.22)
    elif mood == "ooh":
        eyes(0.18, 0.27, 0.07, 0.18)
        brows(0.63, 0.03)
        ball(0, -0.36, 0.1, 0.13, MOUTH, 0.0, 0.05)
    elif mood == "happy":
        for x in (-0.47, 0.47):
            line(arc(x, 0.06, 0.2, 0.2), 0.06)
        laugh(-0.16, 0.34, 0.42)
    elif mood == "yuck":
        for s in (-1, 1):
            line([(s * 0.63, 0.3), (s * 0.34, 0.14), (s * 0.63, -0.02)], 0.055)
        brows(0.5, -0.09, lift=0.0)
        line([(-0.3 + 0.6 * i / 24, -0.32 + 0.045 * sin(i / 24 * 4 * pi)) for i in range(25)], 0.05)
        ball(0.13, -0.45, 0.1, 0.15, TONGUE, 0.03, 0.05)
    elif mood == "sad":
        eyes(0.165, 0.22, -0.04, 0.1)
        brows(0.48, 0.1, lift=0.0)
        line(arc(0, -0.46, 0.2, 0.13), 0.05)
        ball(0.66, -0.2, 0.06, 0.09, TEAR, 0.05, 0.05)
        ball(0.66, -0.12, 0.03, 0.07, TEAR, 0.05, 0.035)
    else:  # wow: stars in its eyes
        for x in (-0.47, 0.47):
            ball(x, 0.18, 0.21, 0.28, INK, 0.0, 0.1)
            star = [(x + (0.15 if k % 2 == 0 else 0.066) * cos(pi / 2 + k * pi / 5), 0.2 + (0.15 if k % 2 == 0 else 0.066) * sin(pi / 2 + k * pi / 5)) for k in range(10)]
            shape(star, mat("star", (1, 0.72, 0.1), 0.3), 0.115, 0.03)
            ball(x + 0.08, 0.02, 0.035, 0.04, SPARK, 0.09, 0.03)
        brows(0.68, 0.03)
        laugh(-0.16, 0.38, 0.5)


MOODS = ("ask", "blink", "ooh", "happy", "yuck", "sad", "wow")
FACES = {"pot": on_pot, "4": on_head(stem_at(STAGES[4][0], 1) + Vector((0, -0.05, 0.08)), 0.4), "5": on_head(stem_at(STAGES[5][0], 1) + Vector((0, -0.07, 0.12)), 0.66)}
for where, place in FACES.items():
    for mood in MOODS:
        face(f"face_{where}_{mood}", place, mood)

# ------------------------------------------------------------------ milk
g = group("milk")
turn = Matrix.Rotation(math.radians(-26), 4, "Z")
bm = box(0.54, 0.54, 0.66, (0, 0, -0.17))
bm.transform(turn)
obj("carton", g, bm, [CREAM], smooth=False, bevel=0.012)
bm = bmesh.new()  # the gable
A = [bm.verts.new(p) for p in ((-0.27, -0.27, 0.16), (0.27, -0.27, 0.16), (0.27, 0.27, 0.16), (-0.27, 0.27, 0.16), (-0.27, 0, 0.4), (0.27, 0, 0.4))]
for q in ((0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4), (3, 2, 1, 0)):
    bm.faces.new([A[i] for i in q])
bm.transform(turn)
obj("gable", g, bm, [BLUE], smooth=False, bevel=0.01)
bm = box(0.54, 0.035, 0.12, (0, 0, 0.44))
bm.transform(turn)
obj("crimp", g, bm, [CREAM], smooth=False, bevel=0.008)
bm = box(0.548, 0.548, 0.17, (0, 0, -0.4))
bm.transform(turn)
obj("band", g, bm, [BLUE], smooth=False, bevel=0.012)
o = words("word", g, "MILK", 0.2, (0, 0, 0), BLUE, 0.006)
o.matrix_local = turn @ Matrix.Translation((0, -0.275, -0.07)) @ Matrix.Rotation(pi / 2, 4, "X")

# ------------------------------------------------------------------ a song: two joined notes in brass
g = group("song")
for x, z in ((-0.24, -0.38), (0.27, -0.3)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=0.17)
    bm.transform(Matrix.Translation((x, 0, z)) @ Matrix.Rotation(math.radians(-22), 4, "Y") @ Matrix.Diagonal((1.12, 0.7, 0.8, 1)))
    obj(f"head_{x}", g, bm, [BRASS])
    obj(f"stem_{x}", g, tube([Vector((x + 0.155, 0, z + 0.03)), Vector((x + 0.155, 0, z + 0.78))], 0.03), [BRASS])
obj("beam", g, slab([(-0.115, 0.29), (0.455, 0.37), (0.455, 0.54), (-0.115, 0.46)], 0.1), [BRASS], smooth=False, bevel=0.02)

# ------------------------------------------------------------------ coffee
g = group("coffee")
bm = lathe([(0, -0.4), (0.25, -0.4), (0.29, -0.37), (0.33, 0.2), (0.335, 0.24), (0.32, 0.255), (0.3, 0.24), (0.29, 0.1)])
bm.transform(Matrix.Translation((-0.08, 0, 0)))
obj("mug", g, bm, [BLUE])
bm = lathe([(0.301, 0.17), (0, 0.175)])
bm.transform(Matrix.Translation((-0.08, 0, 0)))
obj("coffee", g, bm, [COFFEE])
obj("handle", g, tube([Vector((0.2 + 0.2 * sin(a), 0, -0.07 + 0.19 * cos(a))) for a in (pi * k / 20 for k in range(21))], 0.045), [BLUE])
for k, x in enumerate((-0.2, -0.05, 0.1)):
    obj(f"steam_{k}", g, tube([Vector((x + 0.035 * sin(6.5 * t + k), 0, 0.33 + 0.27 * t * (1 - 0.12 * (k != 1)))) for t in (j / 14 for j in range(15))], lambda t: 0.026 * sin(pi * (0.12 + 0.82 * t))), [CREAM])

# ------------------------------------------------------------------ a bedtime story: a navy book, a moon on it
g = group("story")
lean = Matrix.Rotation(math.radians(-8), 4, "Y") @ Matrix.Rotation(math.radians(-24), 4, "Z")
for name, b, m, bev in (("cover", box(0.68, 0.17, 0.88), NAVY, 0.02), ("pages", box(0.65, 0.12, 0.84, (0.03, 0, 0)), CREAM, 0.004)):
    if name == "cover":
        b = bmesh.new()
        for y in (-0.085, 0.085):
            t = box(0.68, 0.025, 0.88, (0, y, 0))
            me = bpy.data.meshes.new("t")
            t.to_mesh(me)
            t.free()
            b.from_mesh(me)
            bpy.data.meshes.remove(me)
        t = box(0.03, 0.195, 0.88, (-0.335, 0, 0))
        me = bpy.data.meshes.new("t")
        t.to_mesh(me)
        t.free()
        b.from_mesh(me)
        bpy.data.meshes.remove(me)
    b.transform(lean)
    obj(name, g, b, [m], smooth=False, bevel=0.006 if name == "cover" else 0)
bm, N, rows = bmesh.new(), 26, []  # the moon: a strip between its two arcs
for k in range(N + 1):
    a, c = math.radians(50 + 260 * k / N), math.radians(70 + 220 * k / N)
    rim = ((0.02 + 0.19 * cos(a), 0.04 + 0.19 * sin(a)), (0.095 + 0.155 * cos(c), 0.04 + 0.155 * sin(c)))
    rows.append([bm.verts.new((x, y, z)) for y in (-0.112, -0.09) for x, z in rim])
for p, q in zip(rows, rows[1:]):
    for i, j in ((0, 1), (1, 3), (3, 2), (2, 0)):
        bm.faces.new((p[i], p[j], q[j], q[i]))
bm.transform(lean)
obj("moon", g, bm, [BRASS], smooth=False)
for k, (x, z, r) in enumerate(((0.19, 0.24, 0.05), (0.21, -0.13, 0.036), (-0.17, 0.3, 0.032))):
    bm = slab([(x + (r if j % 2 == 0 else r * 0.42) * cos(pi / 2 + j * pi / 5), z + (r if j % 2 == 0 else r * 0.42) * sin(pi / 2 + j * pi / 5)) for j in range(10)], 0.02, -0.102)
    bm.transform(lean)
    obj(f"star_{k}", g, bm, [BRASS], smooth=False)

# ------------------------------------------------------------------ a joke: a speech bubble, laughing
g = group("joke")
R = rounded(1.04, 0.66, 0.24, 0, 0.09, 12)
i = max(range(len(R)), key=lambda k: -R[k][1] * 10 - abs(R[k][0] + 0.28))
low = [k for k in range(len(R)) if abs(R[k][1] + 0.24) < 1e-6]
at = next(k for k in range(len(R)) if abs(R[k][1] + 0.24) < 1e-3 and R[k][0] < 0)
R[at + 1:at + 1] = [(-0.2, -0.24), (-0.34, -0.47), (-0.02, -0.24)]
obj("bubble", g, slab(R, 0.16), [RED], smooth=False, bevel=0.035)
words("word", g, "HA HA", 0.31, (0, -0.095, 0.1), CREAM, 0.02)

# ------------------------------------------------------------------ the meadow behind it: sky, hills, trees, a lit round of grass
# (seen 14 degrees from above, what is far away stands higher in the picture: a hill 7 m back rises 1.7 by that alone)
def lump(bm, at, size, sub=3):
    v = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1, matrix=Matrix.Translation(at) @ Matrix.Diagonal((*size, 1)))["verts"]
    return v


g = group("meadow")
SKY = bpy.data.materials.get("MAT_game_sky") or bpy.data.materials.new("MAT_game_sky")
SKY.use_nodes = True
nt = SKY.node_tree
nt.nodes.clear()
geo, sep, ramp, em, out = (nt.nodes.new(f"ShaderNode{n}") for n in ("NewGeometry", "SeparateXYZ", "ValToRGB", "Emission", "OutputMaterial"))
div = nt.nodes.new("ShaderNodeMapRange")
div.inputs["From Min"].default_value, div.inputs["From Max"].default_value = -0.7, 0.8
r = ramp.color_ramp
r.elements[0].position, r.elements[0].color = 0.0, (0.52, 0.83, 0.86, 1)
r.elements[1].position, r.elements[1].color = 1.0, (0.035, 0.2, 0.5, 1)
r.elements.new(0.45).color = (0.14, 0.5, 0.75, 1)
nt.links.new(geo.outputs["Position"], sep.inputs[0])
nt.links.new(sep.outputs["Z"], div.inputs["Value"])
nt.links.new(div.outputs[0], ramp.inputs[0])
nt.links.new(ramp.outputs[0], em.inputs["Color"])
nt.links.new(em.outputs[0], out.inputs["Surface"])
obj("sky", g, box(24, 0.1, 14, (0, 9, 2)), [SKY], smooth=False)
GRASS, GRASS_2, GRASS_3 = mat("grass", (0.1, 0.33, 0.06), 0.9), mat("grass_far", (0.1, 0.36, 0.17), 0.9), mat("grass_farther", (0.12, 0.38, 0.33), 0.9)
LIT, CLOUD, BARK = mat("grass_lit", (0.33, 0.62, 0.12), 0.8), mat("cloud", (0.93, 0.96, 1.0), 0.9), mat("bark", (0.2, 0.1, 0.05), 0.9)
for name, m, hills in (("far", GRASS_3, ((-4.2, 7, -2.2, 4, 1.6, 2.3), (0.8, 7.6, -2.3, 4.4, 1.5, 2.1), (5.2, 7, -2.2, 3.6, 1.5, 2.6))),
                       ("mid", GRASS_2, ((-2.6, 4.6, -1.9, 3.8, 1.5, 1.8), (3.4, 4.4, -1.85, 4, 1.6, 1.8)))):
    bm = bmesh.new()
    for x, y, z, sx, sy, sz in hills:
        lump(bm, (x, y, z), (sx, sy, sz), 5)
    obj(name, g, bm, [m])
bm = bmesh.new()
lump(bm, (0, 0.6, -1.5), (7, 4.4, 1.5), 6)
obj("near", g, bm, [GRASS])
obj("round", g, lathe([(1.05, -0.1), (1.05, 0.0), (1.0, 0.035), (0, 0.04)], 96), [LIT])
bm = bmesh.new()
trunk = bmesh.new()
for x, y, z, k in ((-3.1, 3.4, -0.35, 0.95), (-2.2, 3.9, -0.3, 0.65), (3.0, 3.3, -0.35, 1.0), (3.75, 3.8, -0.3, 0.75), (2.2, 4.1, -0.3, 0.5)):
    for dx, dz, q in ((0, 0.75, 0.5), (-0.3, 0.52, 0.36), (0.32, 0.5, 0.38), (0.05, 1.12, 0.34)):
        lump(bm, (x + dx * k, y, z + dz * k), (q * k, q * k * 0.9, q * k * 0.92))
    t = lathe([(0.09 * k, 0), (0.07 * k, 0.5 * k)], 12)
    t.transform(Matrix.Translation((x, y, z - 0.1)))
    me = bpy.data.meshes.new("t")
    t.to_mesh(me)
    t.free()
    trunk.from_mesh(me)
    bpy.data.meshes.remove(me)
obj("trees", g, bm, [LEAF])
obj("trunks", g, trunk, [BARK])
bm = bmesh.new()
for x, z, k in ((-1.7, 0.42, 0.75), (1.75, 0.58, 0.9), (-3.4, 0.62, 0.5)):
    for dx, dz, q in ((0, 0, 0.42), (-0.42, -0.08, 0.28), (0.44, -0.07, 0.31), (0.16, 0.17, 0.3)):
        lump(bm, (x + dx * k, 8, z + dz * k), (q * k * 1.25, 0.25, q * k * 0.8))
p = next(n for n in CLOUD.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
p.inputs["Emission Color"].default_value, p.inputs["Emission Strength"].default_value = (0.8, 0.9, 1.0, 1), 0.45  # (too far back for the lamps)
obj("clouds", g, bm, [CLOUD])
import random  # noqa: E402
rnd = random.Random(7)
blades, dots = bmesh.new(), bmesh.new()
for _ in range(620):
    a, q = rnd.uniform(0, 2 * pi), rnd.uniform(1.12, 3.4)
    x, y = q * cos(a), q * sin(a) * 0.75 + 0.3
    k = max(0.0, 1 - (x / 7) ** 2 - ((y - 0.6) / 4.4) ** 2)
    z = -1.5 + 1.5 * math.sqrt(k)
    h, w, lean = rnd.uniform(0.08, 0.2), 0.02, rnd.uniform(-0.05, 0.05)
    blades.faces.new([blades.verts.new(p) for p in ((x - w, y, z - 0.02), (x + w, y, z - 0.02), (x + lean, y, z + h))])
    if rnd.random() < 0.1:
        colour = rnd.choice((0, 1, 2))
        for f in {f for v in lump(dots, (x + 0.05, y - 0.03, z + h * 0.9), (0.045, 0.03, 0.045), 2) for f in v.link_faces}:
            f.material_index = colour
obj("blades", g, blades, [LIT], smooth=False)
obj("dots", g, dots, [CREAM, PETAL, mat("pink", (0.85, 0.3, 0.42), 0.6)])

# ------------------------------------------------------------------ light, world, camera
w = bpy.data.worlds.get("WORLD_plant_game") or bpy.data.worlds.new("WORLD_plant_game")
w.use_nodes = True
b = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
b.inputs["Color"].default_value, b.inputs["Strength"].default_value = (1.0, 0.93, 0.84, 1), 0.55
sc.world = w
for name, at, size, power, colour in (("key", (-2.6, -4, 4.6), 2.2, 330, (1, 0.9, 0.76)), ("fill", (3.6, -3.4, 1.6), 3, 90, (0.8, 0.88, 1)), ("rim", (1.6, 3.4, 4), 2, 240, (1, 0.86, 0.66))):
    L = bpy.data.lights.get(f"GAME_{name}") or bpy.data.lights.new(f"GAME_{name}", "AREA")
    L.size, L.energy, L.color = size, power, colour
    o = bpy.data.objects.new(f"GAME_{name}", L)
    o.location, o.rotation_euler = at, (Vector((0, 0, 1.0)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)
c = bpy.data.cameras.get("CAM_game") or bpy.data.cameras.new("CAM_game")
c.type = "ORTHO"
o = bpy.data.objects.new("CAM_game", c)
sc.collection.objects.link(o)
sc.camera = o
print("GAME", len(sc.objects), "objects", sum(len(o.data.polygons) for o in sc.objects if o.type == "MESH"), "faces", flush=True)
if not DRY:
    bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
    print("SAVED scene.blend", flush=True)
