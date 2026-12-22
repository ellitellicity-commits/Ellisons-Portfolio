"""The crocheted flasks' other faces, so they can talk (#100; owner, 2026-12-22: "the Flasks actually TALK").

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --python art/scripts/build_flask_faces.py

At rest a flask keeps its own button eyes, blush and stitched smile. These are the parts of its other faces, laid on
the belly's real surface in the flask's own space (front toward -Y, base at 0): eyes shut and happy, and mouths, each
large enough to cover the smile. With them a yarn bubble and a knitted z, for the excited one and the sleepy one. All in
the collection FLASK_faces, which is in no scene: render_flask_frames.py and export_flask_faces.py take them from
there. Saves scene.blend. Safe to run again: it rebuilds only its own objects.
"""
import math

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

D = bpy.data.objects
flask = D["flask_paper"]
COL = bpy.data.collections.get("FLASK_faces") or bpy.data.collections.new("FLASK_faces")
COL.use_fake_user = True
for o in list(COL.objects):
    bpy.data.meshes.remove(o.data, do_unlink=True)
bm = bmesh.new()
me = flask.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
bm.from_mesh(me)
belly = BVHTree.FromBMesh(bm)
bm.free()
MM = 0.001


def on(x, z, h=0.0):
    """The point of the belly at x, z (mm), h mm in front of it."""
    hit, n, *_ = belly.ray_cast(Vector((x * MM, -0.2, z * MM)), Vector((0, 1, 0)))
    n = Vector((0, -1, 0)).lerp(n.normalized(), 0.5).normalized()
    return hit + n * h * MM


def mat(name, colour, rough):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = colour, rough
    return m


DARK, BLUSH = bpy.data.materials["MAT_thread_dark"], bpy.data.materials["MAT_thread_blush"]
INSIDE = mat("MAT_flask_mouth", (0.018, 0.004, 0.012, 1), 0.95)
WOOL = mat("MAT_flask_bubble", (0.80, 0.77, 0.86, 1), 0.95)
SLEEP = mat("MAT_flask_z", (0.62, 0.70, 0.46, 1), 0.95)


def part(name, b, mats):
    m = bpy.data.meshes.new(f"flaskface__{name}")
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(m)
    b.free()
    m.polygons.foreach_set("use_smooth", [True] * len(m.polygons))
    for x in mats:
        m.materials.append(x)
    o = bpy.data.objects.new(f"flaskface__{name}", m)
    COL.objects.link(o)
    return o


def tube(b, pts, r, closed=False, n=8, idx=0, twist=0.0):
    """A round thread along pts; `twist`: two strands' worth of rope relief, mm-free (part of r)."""
    rings, count = [], len(pts)
    for i, p in enumerate(pts):
        a, c = (pts[i - 1], pts[(i + 1) % count]) if closed else (pts[max(0, i - 1)], pts[min(count - 1, i + 1)])
        t = (c - a).normalized()
        s = t.cross(Vector((0, 1, 0)))
        s = s.normalized() if s.length > 1e-6 else Vector((1, 0, 0))
        u = s.cross(t)
        ring = []
        for j in range(n):
            g = 2 * math.pi * j / n
            q = r * (1 + twist * math.cos(3 * g + i * 0.55))
            ring.append(b.verts.new(p + s * math.cos(g) * q + u * math.sin(g) * q))
        rings.append(ring)
    for i in range(count if closed else count - 1):
        a, c = rings[i], rings[(i + 1) % count]
        for j in range(n):
            f = b.faces.new((a[j], a[(j + 1) % n], c[(j + 1) % n], c[j]))
            f.material_index = idx
    if not closed:
        for ring in (rings[0], rings[-1]):
            c = b.verts.new(sum((v.co for v in ring), Vector()) / n + (ring[0].co - ring[0].co))
            for j in range(n):
                b.faces.new((ring[j], ring[(j + 1) % n], c)).material_index = idx


def bez(a, b, c, n=12):
    return [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]) for t in (i / n for i in range(n + 1))]


def line(name, strokes, r=0.95):
    b = bmesh.new()
    for s in strokes:
        tube(b, [on(x, z, 0.55) for x, z in s], r * MM)
    return part(name, b, [DARK])


EYES = (-13.5, 13.5)
ZE, ZM = 50.0, 40.5
line("eyes_shut", [bez((x - 4.4, ZE + 0.9), (x, ZE - 3.6), (x + 4.4, ZE + 0.9)) for x in EYES])
line("eyes_happy", [bez((x - 4.4, ZE - 1.8), (x, ZE + 5.8), (x + 4.4, ZE - 1.8)) for x in EYES], 1.05)


def mouth(name, edge, tongue=None):
    """A dark felt mouth with a stitched rim, over the smile, and a felt tongue (z, half width, half height)."""
    b = bmesh.new()
    cx, cz = (sum(p[i] for p in edge) / len(edge) for i in (0, 1))
    steps, rings = 5, []
    for s in range(1, steps + 1):
        rings.append([b.verts.new(on(cx + (x - cx) * s / steps, cz + (z - cz) * s / steps, 2.6 - 0.4 * (s == steps))) for x, z in edge])
    c = b.verts.new(on(cx, cz, 2.6))
    n = len(edge)
    for j in range(n):
        b.faces.new((c, rings[0][j], rings[0][(j + 1) % n]))
        for a, d in zip(rings, rings[1:]):
            b.faces.new((a[j], d[j], d[(j + 1) % n], a[(j + 1) % n]))
    tube(b, [on(x, z, 2.3) for x, z in edge], 0.85 * MM, closed=True, idx=1)
    if tongue:
        z0, a, h = tongue
        rows = []
        for i in range(5):
            q = i / 4
            rows.append([b.verts.new(on(a * q * math.cos(g), z0 + h * q * math.sin(g), 2.7 + 0.7 * (1 - q * q))) for g in (2 * math.pi * j / 18 for j in range(18))])
        for a_, d in zip(rows, rows[1:]):
            for j in range(18):
                vs = (a_[j], d[j], d[(j + 1) % 18], a_[(j + 1) % 18])
                b.faces.new(vs).material_index = 2
        bmesh.ops.remove_doubles(b, verts=rows[0], dist=1e-7)
    return part(name, b, [INSIDE, DARK, BLUSH])


ring = lambda a, h, z, n=30: [(a * math.cos(2 * math.pi * i / n), z + h * math.sin(2 * math.pi * i / n)) for i in range(n)]
mouth("mouth_small", ring(11.0, 3.4, ZM + 0.8))
mouth("mouth_open", ring(11.4, 5.6, ZM + 0.2), (ZM - 2.6, 5.4, 2.0))
grin = bez((-12.4, ZM + 4.6), (0, ZM + 2.0), (12.4, ZM + 4.6), 14) + bez((12.4, ZM + 4.6), (11.6, ZM - 8.0), (0, ZM - 8.0), 12)[1:] + bez((0, ZM - 8.0), (-11.6, ZM - 8.0), (-12.4, ZM + 4.6), 12)[1:-1]
mouth("mouth_grin", grin, (ZM - 4.6, 6.0, 2.2))
mouth("mouth_yawn", ring(10.8, 8.2, ZM - 0.6), (ZM - 5.2, 5.6, 2.4))

# a bubble: a ball of wound wool; and a knitted z. Each about its own middle, facing the front
b = bmesh.new()
R = 10 * MM
bmesh.ops.create_uvsphere(b, u_segments=32, v_segments=20, radius=R * 0.93)
for k in range(16):  # turns of wool, each its own great circle
    t1, t2 = k * 2.399, math.acos(1 - 2 * (k + 0.5) / 16)
    n = Vector((math.sin(t2) * math.cos(t1), math.sin(t2) * math.sin(t1), math.cos(t2)))
    s = n.orthogonal().normalized()
    u = n.cross(s)
    for off in (-0.16, 0.0, 0.16):
        q = math.sqrt(1 - off * off)
        tube(b, [(s * math.cos(g) * q + u * math.sin(g) * q + n * off) * R for g in (2 * math.pi * i / 48 for i in range(48))], 0.75 * MM, closed=True, n=6)
part("bubble", b, [WOOL])
b = bmesh.new()
corners = [(-7, 8), (7, 8), (-7, -8), (7, -8)]
path = [Vector(((a[0] + (c[0] - a[0]) * i / 14) * MM, 0, (a[1] + (c[1] - a[1]) * i / 14) * MM)) for a, c in zip(corners, corners[1:]) for i in range(14)] + [Vector((7 * MM, 0, -8 * MM))]
tube(b, path, 2.3 * MM, n=18, twist=0.13)
part("z", b, [SLEEP])

if __name__ == "__main__":
    bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
    print("flask faces built and saved:", [(o.name, len(o.data.polygons)) for o in COL.objects])
