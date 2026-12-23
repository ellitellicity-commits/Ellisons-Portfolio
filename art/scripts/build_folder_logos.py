"""A logo of its own for every project folder (#122; owner, 2026-12-23: "PomodoroCritter, V.A.U.L.T, Golazo26, and all the
other folders should each have their own appropriate logo").

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/build_folder_logos.py

One family: a round patch of linen with a stitched rim in the project's colour, its picture sewn on in felt, glued to the
folder's front. All our own drawings, after each project's own words on GitHub; nobody else's mark. The Runonrise folder has
none: it has its foil mark, and a shine that no other has. Each is one mesh, logo_<repo>, a child of its folder, so the
cards (render_folder_cards.py) and the 3D room's folders (export_folders.py) take it along. Saves scene.blend. Safe to run
again: it rebuilds only its own. When the repos or their order change: change ORDER, and run those two again.
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, "/Users/eldigardonaz/Portfolio-Forge/art/scripts")
from toy_parts import add, ball, disc, plate, star  # noqa: E402

D, M = bpy.data.objects, bpy.data.materials
ORDER = ["vault", "golazo", "graph", "forge", "eecs", "quilt", "critter", "bugs", "ironhold", "old", "cloud"]  # folder_01 .. 11
R = 1.0  # a patch is made this big, and brought to the folder's size at the end


def lin(h):
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (*(f(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)), 1)


COLOURS = {
    "linen": "#F4EADA", "ink": "#27303F", "steel": "#8C98A8", "slate": "#4B5A6E", "brass": "#D9A441", "red": "#C8432F", "green": "#4E7A3A",
    "leaf": "#7FA650", "plum": "#6E4A8E", "lilac": "#A99AD0", "skin": "#F1DCC0", "blush": "#E9908C", "navy": "#2B4390", "sky": "#7FB0D6",
    "white": "#FFFFFF", "orange": "#DD7A35", "leather": "#8A5430", "tan": "#BC8350", "stone": "#A9A29A", "teal": "#2F7F7C", "gold": "#F2BE3E",
}


def mat(name):
    m = M.get(f"MAT_logo_{name}") or M.new(f"MAT_logo_{name}")
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = lin(COLOURS[name]), 0.9, 0
    return m


class Patch:
    """Pieces are put on in x and z, -1 .. 1, each a little further out than the one under it."""

    def __init__(self, rim):
        self.bm, self.used, self.top, self.n = bmesh.new(), [], 0.0, 0
        self.on(disc(1.0, 72), rim, 0.05, None, 0.02)
        self.on(disc(0.90, 72), "linen", 0.02)
        for i in range(40):  # the stitches round it
            a = 2 * math.pi * i / 40
            self.bar((0.95 * math.cos(a), 0.95 * math.sin(a)), (0.95 * math.cos(a + 0.085), 0.95 * math.sin(a + 0.085)), 0.018, "linen", 0.055)

    def put(self, pts, up, c, base, bevel=0.0):
        self.n += 1  # (a hair further out than the last, so no two faces ever lie in one plane)
        plate(self.bm, pts, up + 0.0006 * self.n, self.idx(c), bevel, -base)

    def idx(self, c):
        if c not in self.used:
            self.used.append(c)
        return self.used.index(c)

    def on(self, pts, c, up=0.03, at=None, bevel=0.0):
        """A flat piece `up` thick on top of what is there, or on `at`."""
        base = self.top if at is None else at
        self.put(pts, up, c, base, bevel)
        if at is None:
            self.top = base + up
        return self

    def lay(self, pts, c, over=0.03):
        """A piece on the topmost level, which stays where it is (for the pieces that lie side by side)."""
        self.put(pts, over, c, self.top)

    def bar(self, a, b, w, c, at=None, up=0.03):
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        n = Vector((-d.y, d.x)) * w
        cap = [math.pi * i / 6 for i in range(7)]
        ends = [b + n * math.cos(t) + d * w * math.sin(t) for t in cap] + [a - n * math.cos(t) - d * w * math.sin(t) for t in cap]
        self.put([tuple(p) for p in reversed(ends)], up, c, self.top if at is None else at)

    def line(self, pts, w, c, up=0.03):
        for a, b in zip(pts, pts[1:]):
            self.bar(a, b, w, c, None, up)

    def level(self, up=0.03):
        self.top += up


oval = lambda x, z, a, b, n=40, t=0.0: [(x + a * math.cos(2 * math.pi * i / n) * math.cos(t) - b * math.sin(2 * math.pi * i / n) * math.sin(t), z + a * math.cos(2 * math.pi * i / n) * math.sin(t) + b * math.sin(2 * math.pi * i / n) * math.cos(t)) for i in range(n)]
box = lambda x0, z0, x1, z1: [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
move = lambda pts, x, z, s=1, t=0.0: [(x + s * (a * math.cos(t) - b * math.sin(t)), z + s * (a * math.sin(t) + b * math.cos(t))) for a, b in pts]
gon = lambda n, r, x=0, z=0, t=math.pi / 2: [(x + r * math.cos(t + 2 * math.pi * i / n), z + r * math.sin(t + 2 * math.pi * i / n)) for i in range(n)]


def rbox(x0, z0, x1, z1, r):
    return [(cx + r * math.cos(math.radians(a + 15 * i)), cz + r * math.sin(math.radians(a + 15 * i))) for cx, cz, a in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)) for i in range(7)]


def vault():  # a round safe door, its wheel and its bolts
    p = Patch("slate")
    p.on(disc(0.70, 64), "slate").on(disc(0.60, 64), "steel")
    for i in range(8):
        a = math.pi * (i + 0.5) / 4
        p.lay(disc(0.045, 16, 0.52 * math.cos(a), 0.52 * math.sin(a)), "ink")
    for i in range(3):
        a = math.pi * i / 3 + 0.26
        p.bar((-0.40 * math.cos(a), -0.40 * math.sin(a)), (0.40 * math.cos(a), 0.40 * math.sin(a)), 0.042, "brass")
        for s in (-1, 1):
            p.lay(disc(0.075, 20, s * 0.40 * math.cos(a), s * 0.40 * math.sin(a)), "brass", 0.05)
    p.level()
    p.on(disc(0.17, 40), "brass").on(disc(0.07, 24), "ink")
    return p


def golazo():  # the football
    p = Patch("green")
    p.on(disc(0.68, 64), "ink").on(disc(0.64, 64), "white")
    p.lay(gon(5, 0.23), "ink")
    for i in range(5):
        a = math.pi / 2 + 2 * math.pi * i / 5
        d = Vector((math.cos(a), math.sin(a)))
        p.bar(d * 0.22, d * 0.42, 0.016, "ink")
        n = Vector((-d.y, d.x))
        p.lay([tuple(d * r + n * w) for r, w in ((0.42, 0), (0.50, 0.15), (0.622, 0.13), (0.638, 0), (0.622, -0.13), (0.50, -0.15))][::-1], "ink")
        k = Vector((math.cos(a + 2 * math.pi / 5), math.sin(a + 2 * math.pi / 5)))  # its neighbour, a seam between them
        p.bar(d * 0.50 + n * 0.15, k * 0.50 - Vector((-k.y, k.x)) * 0.15, 0.016, "ink")
    return p


def graph():  # a graph whose path is a mamba
    p = Patch("plum")
    way = [(-0.50, -0.42), (-0.10, -0.55), (0.36, -0.36), (0.22, -0.02), (-0.24, 0.06), (-0.36, 0.40), (0.06, 0.52)]
    for a, b in ((0, 4), (2, 4), (3, 6), (1, 3)):
        p.bar(way[a], way[b], 0.014, "steel")
    p.level(0.01)
    p.line(way, 0.062, "leaf")
    p.level()
    for i, (x, z) in enumerate(way[:-1]):
        p.lay(disc(0.105, 28, x, z), "plum" if i % 2 else "teal", 0.04)
    p.lay(oval(0.17, 0.52, 0.22, 0.155), "leaf", 0.045)
    p.level(0.045)
    for z in (0.585, 0.465):
        p.lay(disc(0.045, 18, 0.21, z), "white", 0.015)
        p.lay(disc(0.022, 12, 0.225, z), "ink", 0.026)
    p.bar((0.38, 0.52), (0.50, 0.52), 0.013, "red", p.top - 0.045)
    for s in (-1, 1):
        p.bar((0.50, 0.52), (0.565, 0.52 + s * 0.05), 0.013, "red", p.top - 0.045)
    return p


def forge():  # a house with its light on, and a hammer
    p = Patch("navy")
    p.on(box(-0.42, -0.50, 0.42, 0.10), "skin")
    p.lay([(-0.56, 0.06), (0.56, 0.06), (0, 0.60)], "red", 0.05)
    p.lay(box(0.24, 0.30, 0.36, 0.58), "leather", 0.03)
    p.lay(rbox(-0.31, -0.30, -0.05, -0.04, 0.02), "gold")
    p.lay([(0.08, -0.50), (0.32, -0.50), (0.32, -0.14), (0.20, -0.06), (0.08, -0.14)], "leather")
    p.level(0.05)
    p.bar((-0.18, -0.30), (-0.18, -0.04), 0.011, "ink", p.top - 0.02)
    p.bar((-0.31, -0.17), (-0.05, -0.17), 0.011, "ink", p.top - 0.02)
    p.bar((0.16, -0.62), (0.52, -0.12), 0.045, "tan")
    p.level()
    p.lay(move(rbox(-0.21, -0.095, 0.21, 0.095, 0.03), 0.54, -0.09, 1, math.atan2(0.5, 0.36) - math.pi / 2), "slate", 0.05)
    return p


def eecs():  # a chip with a spark in it
    p = Patch("teal")
    for i in range(4):
        o = -0.30 + 0.20 * i
        for a, b in (((o, -0.62), (o, 0.62)), ((-0.62, o), (0.62, o))):
            p.bar(a, b, 0.036, "brass")
    p.level()
    p.on(rbox(-0.46, -0.46, 0.46, 0.46, 0.07), "ink", 0.05).on(rbox(-0.36, -0.36, 0.36, 0.36, 0.04), "slate", 0.02)
    p.lay([(0.10, 0.32), (-0.20, -0.05), (-0.02, -0.05), (-0.10, -0.32), (0.20, 0.07), (0.02, 0.07)], "gold", 0.04)
    return p


def quilt():  # a quilt of nine, a coin sewn in the middle
    p = Patch("brass")
    s = 0.36
    for i in range(3):
        for j in range(3):
            x, z = (i - 1) * s, (j - 1) * s
            q = [(x - s / 2 + 0.008, z - s / 2 + 0.008), (x + s / 2 - 0.008, z - s / 2 + 0.008), (x + s / 2 - 0.008, z + s / 2 - 0.008), (x - s / 2 + 0.008, z + s / 2 - 0.008)]
            if (i + j) % 2:
                p.lay(q, "sky")
            else:
                a, b = ("navy", "blush") if i == j else ("teal", "orange")
                k = (i + (0 if i == j else 1)) % 2
                p.lay([q[k], q[k + 1], q[(k + 2) % 4]], a)
                p.lay([q[k], q[(k + 2) % 4], q[(k + 3) % 4]], b)
    p.level()
    p.on(disc(0.25, 48), "brass", 0.05).on(disc(0.20, 48), "gold", 0.015)
    for i, h in enumerate((0.09, 0.15, 0.22)):
        p.lay(box(-0.115 + i * 0.085, -0.10, -0.055 + i * 0.085, -0.10 + h), "leather", 0.02)
    return p


def critter():  # the critter itself, asleep (build_block_intros.py)
    p = Patch("red")
    for s in (-1, 1):
        p.lay(oval(s * 0.36, 0.47, 0.14, 0.21, 32, -s * 0.35), "lilac")
    p.level(0.02)
    p.on(oval(0, -0.02, 0.62, 0.56, 64), "lilac", 0.05)
    p.lay(oval(0, -0.12, 0.44, 0.22, 48), "skin")
    p.lay([(-0.565, 0.17), (0.565, 0.17), (0.505, 0.32), (-0.505, 0.32)], "red", 0.035)
    for a, b in (((0.54, 0.25), (0.74, 0.36)), ((0.54, 0.25), (0.75, 0.18))):
        p.bar(a, b, 0.05, "red")
    p.level()
    for s in (-1, 1):
        p.line([(s * 0.20 + 0.085 * math.cos(math.pi + math.pi * i / 6), -0.08 + 0.06 * math.sin(math.pi + math.pi * i / 6)) for i in range(7)], 0.017, "ink", 0.015)
        p.lay(oval(s * 0.33, -0.17, 0.06, 0.035, 20), "blush", 0.012)
    p.lay(oval(0, -0.19, 0.035, 0.03, 16), "ink", 0.015)
    return p


def bugs():  # a ladybird under the glass
    p = Patch("green")
    p.bar((0.26, -0.26), (0.56, -0.56), 0.085, "leather")
    p.level(0.02)
    p.on(disc(0.50, 64, -0.10, 0.10), "slate", 0.04).on(disc(0.41, 64, -0.10, 0.10), "white", 0.012)
    c = (-0.10, 0.08)
    for s in (-1, 1):
        for z in (0.12, -0.01, -0.14):
            p.bar((c[0], c[1] + z), (c[0] + s * 0.30, c[1] + z * 1.5), 0.014, "ink")
        p.line([(c[0] + s * 0.04, c[1] + 0.24), (c[0] + s * 0.09, c[1] + 0.31)], 0.012, "ink")
    p.lay(disc(0.115, 28, c[0], c[1] + 0.17), "ink", 0.035)
    p.lay(oval(*c, 0.215, 0.215, 40), "red", 0.05)
    p.level(0.05)
    p.bar((c[0], c[1] + 0.20), (c[0], c[1] - 0.205), 0.012, "ink", None, 0.012)
    for x, z in ((0.10, 0.08), (0.11, -0.07), (0.05, -0.15)):
        for s in (-1, 1):
            p.lay(disc(0.036, 16, c[0] + s * x, c[1] + z), "ink", 0.012)
    return p


def ironhold():  # the keep, its gate shut and its flag up
    p = Patch("slate")
    p.bar((0, 0.36), (0, 0.72), 0.018, "leather")
    p.lay([(0.02, 0.72), (0.30, 0.63), (0.02, 0.54)], "red")
    p.level(0.01)

    def wall(x0, x1, z0, z1, n, c, up):
        w = (x1 - x0) / (2 * n - 1)
        top = [(x1, z0), (x1, z1)]
        for i in range(n):
            r = x1 - 2 * i * w
            top += [(r, z1 + 0.09), (r - w, z1 + 0.09)] + ([(r - w, z1), (r - 2 * w, z1)] if i < n - 1 else [])
        p.lay([(x0, z0), *top], c, up)
    wall(-0.24, 0.24, -0.50, 0.30, 3, "stone", 0.03)
    for s in (-1, 1):
        wall(*sorted((s * 0.60, s * 0.28)), -0.50, 0.08, 2, "steel", 0.05)
    p.lay(box(-0.29, -0.50, 0.29, -0.06), "steel", 0.04)
    p.level(0.05)
    gate = [(0.17, -0.50), *[(0.17 * math.cos(math.pi * i / 12), -0.26 + 0.17 * math.sin(math.pi * i / 12)) for i in range(13)], (-0.17, -0.50)]
    p.lay(gate, "ink", 0.01)
    for x in (-0.085, 0, 0.085):
        p.bar((x, -0.48), (x, -0.13 if x else -0.10), 0.012, "brass", None, 0.02)
    p.bar((-0.15, -0.32), (0.15, -0.32), 0.012, "brass", None, 0.02)
    for s in (-1, 1):
        p.lay(box(s * 0.44 - 0.03, -0.20, s * 0.44 + 0.03, -0.02), "ink", 0.01)
    p.bar((0, 0.06), (0, 0.18), 0.028, "ink", None, 0.01)
    return p


def old():  # a well-worn portfolio case
    p = Patch("leather")
    p.lay([(x, z) for x, z in [(0.22 * math.cos(math.pi * i / 16), 0.28 + 0.24 * math.sin(math.pi * i / 16)) for i in range(17)] + [(0.14 * math.cos(math.pi * i / 16), 0.28 + 0.16 * math.sin(math.pi * i / 16)) for i in range(16, -1, -1)]], "ink")
    p.level(0.01)
    p.on(rbox(-0.60, -0.46, 0.60, 0.30, 0.08), "leather", 0.05)
    p.lay([(-0.60, 0.24), (-0.54, 0.30), (0.54, 0.30), (0.60, 0.24), (0.60, 0.02), (0.10, -0.12), (-0.10, -0.12), (-0.60, 0.02)][::-1], "tan", 0.03)
    for s in (-1, 1):
        p.bar((s * 0.36, -0.46 + 0.05), (s * 0.36, 0.26), 0.045, "ink", None, 0.045)
        p.lay(rbox(s * 0.36 - 0.075, -0.16, s * 0.36 + 0.075, -0.02, 0.02), "brass", 0.065)
    p.level()
    p.lay(rbox(-0.09, -0.19, 0.09, -0.03, 0.03), "brass", 0.03)
    return p


def cloud():  # a cloud with the summer sun behind it, over an open book
    p = Patch("sky")
    for i in range(12):
        a = 2 * math.pi * i / 12
        p.bar((0.26 + 0.27 * math.cos(a), 0.34 + 0.27 * math.sin(a)), (0.26 + 0.35 * math.cos(a), 0.34 + 0.35 * math.sin(a)), 0.022, "orange")
    p.lay(disc(0.23, 40, 0.26, 0.34), "gold")
    p.level(0.02)
    for x, z, r in ((-0.30, 0.02, 0.20), (-0.05, 0.16, 0.27), (0.24, 0.04, 0.22)):
        p.lay(disc(r + 0.022, 40, x, z), "navy", 0.02)
        p.lay(disc(r, 40, x, z), "white", 0.045)
    p.lay(rbox(-0.522, -0.202, 0.482, 0.03, 0.115), "navy", 0.02)
    p.lay(rbox(-0.50, -0.18, 0.46, 0.05, 0.11), "white", 0.045)
    p.level(0.0)
    for s in (-1, 1):
        p.lay([(0, -0.62), (s * 0.44, -0.54), (s * 0.44, -0.28), (0, -0.36)][:: s], "navy", 0.025)
        p.lay([(0, -0.58), (s * 0.40, -0.50), (s * 0.40, -0.27), (0, -0.34)][:: s], "white", 0.04)
        for k in range(2):
            p.bar((s * 0.07, -0.41 - 0.075 * k), (s * 0.33, -0.36 - 0.075 * k), 0.010, "steel", p.top + 0.04, 0.008)
    return p


MAKE = {"vault": vault, "golazo": golazo, "graph": graph, "forge": forge, "eecs": eecs, "quilt": quilt, "critter": critter, "bugs": bugs, "ironhold": ironhold, "old": old, "cloud": cloud}
for o in [o for o in D if o.name.startswith("logo_")]:
    bpy.data.meshes.remove(o.data, do_unlink=True)
for i, name in enumerate(ORDER):
    f = next(o for o in D["folder_box"].children if o.name.startswith(f"folder_{i + 1:02d}"))
    inv = f.matrix_world.inverted()
    card = max((o for o in [f, *f.children_recursive] if o.type == "MESH" and not o.name.endswith("__rt") and not o.hide_render), key=lambda o: max(o.dimensions) * sorted(o.dimensions)[1])
    pts = [inv @ card.matrix_world @ v.co for v in card.data.vertices]
    lo, hi = Vector([min(p[k] for p in pts) for k in range(3)]), Vector([max(p[k] for p in pts) for k in range(3)])
    r = 0.36 * min(hi.x - lo.x, hi.z - lo.z)
    p = MAKE[name]()
    bmesh.ops.recalc_face_normals(p.bm, faces=p.bm.faces)
    me = bpy.data.meshes.new(f"logo_{name}")
    p.bm.to_mesh(me)
    p.bm.free()
    for c in p.used:
        me.materials.append(mat(c))
    me.transform(Matrix.Translation(((lo.x + hi.x) / 2, lo.y - 0.0002, (lo.z + hi.z) / 2)) @ Matrix.Diagonal((r, r * 0.16, r, 1)))
    o = D.new(f"logo_{name}", me)
    for c in f.users_collection:
        c.objects.link(o)
    o.parent, o.matrix_parent_inverse = f, Matrix()
    print("LOGO", f.name, card.name, name, [round(v, 4) for v in (*lo, *hi)], len(me.polygons), sum(len(q.vertices) - 2 for q in me.polygons), "tris", flush=True)
if "--dry" not in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
    print("folder logos built and saved")
