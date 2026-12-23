"""The props of the building blocks' intros (#100; owner, 2026-12-22: "a cool and fun intro depending on each of the
objects (projects) themes").

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/build_block_intros.py

Toys like the blocks themselves, in their materials: a football for Golazo26, brass coins and what is behind the little
door for V.A.U.L.T., a satellite, rain and the sea for FloodNet Jamaica, and a small ninja critter (our own, after the
project's words: sleepy, brightening, glowing) with stars for PomodoroCritter. All in the collection BLOCK_intro, which
is in no scene: render_block_intros.py and export_blocks.py take them from there. Saves scene.blend. Safe to run again:
it rebuilds only its own objects.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

D, M = bpy.data.objects, bpy.data.materials
COL = bpy.data.collections.get("BLOCK_intro") or bpy.data.collections.new("BLOCK_intro")
COL.use_fake_user = True
for o in list(COL.objects):
    bpy.data.meshes.remove(o.data, do_unlink=True)
MM = 0.001


def mat(name, colour, rough=0.6, metal=0.0, glow=0.0):
    m = M.get(name) or M.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rough, metal
    b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = (*colour, 1), glow
    return m


LINEN, WALNUT, SEAM, BRASS = M["MAT_inlay_linen"], M["MAT_inlay_walnut"], M["MAT_inlay_seam"], M["MAT_brass"]
DEEP, MID, LIGHT = M["MAT_lacquer_flood_deep"], M["MAT_lacquer_flood_mid"], M["MAT_lacquer_flood_light"]
TOMATO, LEAF, DARK = M["MAT_lacquer_tomato"], M["MAT_lacquer_leaf"], M["MAT_thread_dark"]
GOLD = mat("MAT_intro_gold", (0.86, 0.52, 0.10), 0.32, 1.0)
GLOW = mat("MAT_intro_vault_glow", (1.0, 0.62, 0.16), 0.6, 0.0, 1.6)
HOLE = mat("MAT_intro_vault_dark", (0.02, 0.012, 0.006), 0.9)
HOOD = mat("MAT_critter_hood", (0.42, 0.36, 0.66), 0.9)
BAND = mat("MAT_critter_band", (0.80, 0.24, 0.28), 0.85)
SKIN = mat("MAT_critter_face", (0.93, 0.80, 0.66), 0.85)
BLUSH = M["MAT_thread_blush"]
STAR = mat("MAT_intro_star", (0.95, 0.66, 0.13), 0.7)


def part(name, bm, mats, smooth=40):
    me = bpy.data.meshes.new(f"blockintro__{name}")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set("use_smooth", [bool(smooth)] * len(me.polygons))
    if smooth and smooth < 180:
        me.set_sharp_from_angle(angle=math.radians(smooth))
    o = D.new(f"blockintro__{name}", me)
    COL.objects.link(o)
    return o


def add(bm, make, at=(0, 0, 0), scale=(1, 1, 1), rot=None, idx=0):
    t = bmesh.new()
    make(t)
    m = Matrix.Translation(at) @ (rot or Matrix()) @ Matrix.Diagonal((*scale, 1))
    bmesh.ops.transform(t, matrix=m, verts=t.verts)
    for f in t.faces:
        f.material_index = idx
    me = bpy.data.meshes.new("tmp")
    t.to_mesh(me)
    n = len(bm.faces)
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    for f in bm.faces[n:]:
        f.material_index = idx
    bpy.data.meshes.remove(me)
    t.free()


ball = lambda t: bmesh.ops.create_uvsphere(t, u_segments=40, v_segments=24, radius=1)
cube = lambda t: bmesh.ops.create_cube(t, size=1)


def box(bevel):
    def make(t):
        bmesh.ops.create_cube(t, size=1)
    return make


def rounded(bm, size, at, r, idx=0, rot=None):
    def make(t):
        bmesh.ops.create_cube(t, size=1)
        bmesh.ops.scale(t, vec=size, verts=t.verts)
        bmesh.ops.bevel(t, geom=t.edges[:], offset=r, segments=4, affect="EDGES", profile=0.5)
    add(bm, make, at, (1, 1, 1), rot, idx)


def rod(bm, a, b, r, idx=0):
    a, b = Vector(a), Vector(b)
    q = (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
    add(bm, lambda t: bmesh.ops.create_cone(t, cap_ends=True, segments=20, radius1=1, radius2=1, depth=1), (a + b) / 2, (r, r, (b - a).length), q, idx)


def plate(bm, outline, depth, idx=0, bevel=0.0, y=0.0):
    """A flat piece facing -Y, `depth` thick, its outline in x and z."""
    def make(t):
        f = t.faces.new([t.verts.new((x, 0, z)) for x, z in outline])
        e = bmesh.ops.extrude_face_region(t, geom=[f])
        bmesh.ops.translate(t, vec=(0, -depth, 0), verts=[v for v in e["geom"] if isinstance(v, bmesh.types.BMVert)])
        if bevel:
            front = [g for g in t.edges if all(abs(v.co.y + depth) < 1e-7 for v in g.verts)]
            bmesh.ops.bevel(t, geom=front, offset=bevel, segments=3, affect="EDGES", profile=0.5)
    add(bm, make, (0, y, 0), idx=idx)


star = lambda r, k=0.52, n=5: [((r if i % 2 == 0 else r * k) * math.sin(math.pi * i / n), (r if i % 2 == 0 else r * k) * math.cos(math.pi * i / n)) for i in range(2 * n)]
disc = lambda r, n=48, cx=0.0, cz=0.0: [(cx + r * math.cos(2 * math.pi * i / n), cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]

# ---------- Golazo26: a football, sewn from linen and walnut felt
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
L = (bm.edges[:][0].calc_length())
bmesh.ops.bevel(bm, geom=bm.verts[:], offset=L / 3, segments=1, affect="VERTICES", offset_type="OFFSET")
for f in bm.faces:
    f.material_index = 1 if len(f.verts) == 5 else 0
panels = bm.faces[:]
bmesh.ops.inset_individual(bm, faces=panels, thickness=0.022, depth=0)
seams = [f for f in bm.faces if f not in set(panels)]
for f in seams:
    f.material_index = 2
bmesh.ops.triangulate(bm, faces=bm.faces)
bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=5, use_grid_fill=True)
R = 55 * MM
low = {v for v in bm.verts if all(f.material_index == 2 for f in v.link_faces)}
for v in bm.verts:
    edge = any(f.material_index == 2 for f in v.link_faces)
    v.co = v.co.normalized() * R * (0.972 if v in low else 0.984 if edge else 1.0)
part("ball", bm, [LINEN, WALNUT, SEAM], 180)
for i, c in enumerate(((0.12, 0.42, 0.20), (0.90, 0.62, 0.12), (0.72, 0.10, 0.10))):
    bm = bmesh.new()
    rounded(bm, (15 * MM, 2 * MM, 11 * MM), (0, 0, 0), 0.9 * MM)
    part(f"confetti_{i + 1}", bm, [mat(f"MAT_intro_felt_{i + 1}", c, 0.95)])

# ---------- V.A.U.L.T.: a brass coin with a star, and what is behind the door
bm = bmesh.new()
plate(bm, disc(12 * MM, 64), 2.4 * MM, 0, 0.5 * MM, 1.2 * MM)
plate(bm, [(x, z) for x, z in disc(10.2 * MM, 64)], 0.5 * MM, 1, 0.0, -1.0 * MM)
plate(bm, star(6.8 * MM), 1.0 * MM, 0, 0.3 * MM, -1.2 * MM)
part("coin", bm, [GOLD, BRASS])
vault, door = D["block_vault"], D["block_vault__inlay_door"]
inv = vault.matrix_world.inverted()
pts = [inv @ door.matrix_world @ Vector(c) for c in door.bound_box]
cx, cz = ((min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in (0, 2))
front = min(p.y for p in pts)
rad = (max(p.x for p in pts) - min(p.x for p in pts)) / 2
bm = bmesh.new()
at_door = lambda outline: [(x + cx, z + cz) for x, z in outline]
plate(bm, at_door(disc(rad * 0.93, 64)), 0.4 * MM, 0, 0, front + 3.4 * MM)
plate(bm, at_door(disc(rad * 0.80, 64)), 0.3 * MM, 1, 0, front + 3.0 * MM)
for x, z, t in ((-0.34, -0.36, 0.2), (0.1, -0.48, -0.25), (0.42, -0.26, 0.5), (-0.1, -0.12, 0.9)):
    add(bm, lambda t_: bmesh.ops.create_cone(t_, cap_ends=True, segments=36, radius1=1, radius2=1, depth=1), (cx + x * rad, front + 2.2 * MM, cz + z * rad),
        (rad * 0.27, rad * 0.27, 1.3 * MM), Matrix.Rotation(math.pi / 2 + 0.12 * t, 4, "X"), 2)
part("vault_inside", bm, [HOLE, GLOW, GOLD])
print("DOOR", [round(v, 4) for v in (cx, cz, front, rad)])

# ---------- FloodNet Jamaica: a satellite, a raindrop, and three rows of sea with the block's own foam
bm = bmesh.new()
rounded(bm, (34 * MM, 30 * MM, 40 * MM), (0, 0, 0), 5 * MM, 0)
for s in (-1, 1):
    rod(bm, (s * 15 * MM, 0, 0), (s * 27 * MM, 0, 0), 2.2 * MM, 2)
    rounded(bm, (52 * MM, 4 * MM, 30 * MM), (s * 53 * MM, 0, 0), 1.6 * MM, 1)
    for k in (-1, 0, 1):
        rounded(bm, (1.2 * MM, 5 * MM, 27 * MM), (s * 53 * MM + k * 13 * MM, 0, 0), 0.4 * MM, 0)
    rounded(bm, (49 * MM, 5 * MM, 1.2 * MM), (s * 53 * MM, 0, 0), 0.4 * MM, 0)
add(bm, lambda t: bmesh.ops.create_cone(t, cap_ends=True, segments=40, radius1=1, radius2=0.25, depth=1), (0, -2 * MM, -29 * MM), (17 * MM, 17 * MM, 14 * MM), None, 2)
rod(bm, (0, 0, 18 * MM), (0, 0, 34 * MM), 1.3 * MM, 2)
add(bm, ball, (0, 0, 36 * MM), (4 * MM,) * 3, None, 3)
part("satellite", bm, [LINEN, DEEP, M["MAT_brass_satin"], TOMATO], 50)
bm = bmesh.new()
ring_n, rows = 28, []
for i in range(17):
    a = math.pi * i / 16
    r = 6 * MM * math.sin(a) * (1 - 0.42 * math.cos(a) * (math.cos(a) > 0) - 0.3 * max(0, math.cos(a)) ** 3)
    rows.append([bm.verts.new((r * math.cos(2 * math.pi * j / ring_n), r * math.sin(2 * math.pi * j / ring_n), 9 * MM * math.cos(a) + (4 * MM * max(0, math.cos(a)) ** 2))) for j in range(ring_n)])
for a_, b_ in zip(rows, rows[1:]):
    for j in range(ring_n):
        bm.faces.new((a_[j], a_[(j + 1) % ring_n], b_[(j + 1) % ring_n], b_[j]))
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
part("drop", bm, [MID], 180)
WAVE_W, CRESTS = 0.6, 3  # one picture of it repeats across the screen
for i, (m, h) in enumerate(((LIGHT, 0.052), (MID, 0.046), (DEEP, 0.040))):
    # the block's own wave: a slow climb and a quick fall, with a lip
    def crest(u):
        u %= 1
        return (0.5 - 0.5 * math.cos(math.pi * u / 0.66)) if u < 0.66 else (0.5 + 0.5 * math.cos(math.pi * (u - 0.66) / 0.34))
    n = 60 * CRESTS
    x0 = -WAVE_W / 2 - WAVE_W / CRESTS
    top = [(x0 + (WAVE_W * (1 + 2 / CRESTS)) * j / (n * 5 // 3), 0.075 + h * crest(j / 60 + 0.3 * i)) for j in range(n * 5 // 3 + 1)]
    bm = bmesh.new()
    plate(bm, [(top[-1][0], -0.02), *reversed(top), (top[0][0], -0.02)], 20 * MM, 0, 1.6 * MM)
    # foam: a cap on every crest
    for c in range(-1, CRESTS + 2):
        lo, hi = (c + 0.66 - 0.3 * i - 0.22) * 60, (c + 0.66 - 0.3 * i + 0.13) * 60
        cap = [p for j, p in enumerate(top) if lo <= j <= hi]
        if len(cap) > 20:
            under = [(x, z - 0.011 * math.sin(math.pi * k / (len(cap) - 1)) ** 0.7 - 0.0006) for k, (x, z) in enumerate(cap)]
            plate(bm, [(x, z + 0.0012) for x, z in reversed(cap)] + under[1:-1], 22 * MM, 1, 0.0)
    part(f"sea_{i + 1}", bm, [m, LINEN], 35)

# ---------- PomodoroCritter: the critter three ways, and a star
def critter(name, mood):
    bm = bmesh.new()
    S = 40 * MM
    lift = {"sleepy": -0.05, "awake": 0.0, "glowing": 0.06}[mood]
    add(bm, ball, (0, 0, 0), (S, S * 0.9, S * (0.92 + lift)), None, 0)  # the hood, all round
    for s in (-1, 1):  # ears, folded down when it is sleepy
        tilt = {"sleepy": 62, "awake": 22, "glowing": 12}[mood]
        add(bm, ball, (s * S * (0.70 if mood == "sleepy" else 0.56), 0, S * (0.62 if mood == "sleepy" else 0.84)), (S * 0.24, S * 0.14, S * 0.34), Matrix.Rotation(math.radians(s * tilt), 4, "Y"), 0)
        add(bm, ball, (s * S * 0.36, -S * 0.42, -S * 0.80), (S * 0.26, S * 0.30, S * 0.17), None, 0)  # feet
    # the face shows in the hood's opening
    fy = -S * 0.36
    add(bm, ball, (0, fy, -S * 0.02), (S * 0.74, S * 0.60, S * 0.40), None, 2)
    # the ninja's band, over the brow, its knot and tails at the side
    ring = lambda t: bmesh.ops.create_cone(t, cap_ends=False, segments=64, radius1=1, radius2=0.96, depth=1)
    add(bm, ring, (0, 0, S * 0.44), (S * 0.93, S * 0.85, S * 0.22), None, 1)
    add(bm, ball, (S * 0.86, -S * 0.18, S * 0.42), (S * 0.13,) * 3, None, 1)
    for a, l in ((24, 0.62), (-16, 0.52)) if mood != "sleepy" else ((-58, 0.55), (-76, 0.5)):
        d = Vector((math.cos(math.radians(a)), 0, math.sin(math.radians(a))))
        rounded(bm, (S * l, S * 0.05, S * 0.17), (S * 0.9 + d.x * S * l / 2, -S * 0.16, S * 0.42 + d.z * S * l / 2), S * 0.022, 1, Matrix.Rotation(-math.radians(a), 4, "Y"))
    y = lambda x, z: fy - S * 0.60 * math.sqrt(max(0.0, 1 - (x / 0.74) ** 2 - ((z + 0.02) / 0.40) ** 2)) - 0.6 * MM

    def line(pts, r=0.028, idx=3):
        p = [Vector((x * S, y(x, z), z * S)) for x, z in pts]
        for a, b in zip(p, p[1:]):
            rod(bm, a, b, r * S, idx)
        for q in p:
            add(bm, lambda t: bmesh.ops.create_uvsphere(t, u_segments=10, v_segments=6, radius=1), q, (r * S,) * 3, None, idx)

    arc = lambda cx, cz, w, h, n=10: [(cx + w * (2 * i / n - 1), cz + h * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)]
    for s in (-1, 1):
        ex = s * 0.32
        if mood == "sleepy":
            line(arc(ex, 0.03, 0.12, -0.07))
        elif mood == "glowing":
            line(arc(ex, -0.02, 0.12, 0.11), 0.034)
        else:
            add(bm, ball, (ex * S, y(ex, 0.02), 0.02 * S), (S * 0.085, S * 0.045, S * 0.115), None, 3)
            add(bm, ball, ((ex - 0.025) * S, y(ex, 0.02) - S * 0.04, 0.065 * S), (S * 0.028, S * 0.015, S * 0.034), None, 5)
        add(bm, ball, (s * 0.50 * S, y(s * 0.50, -0.12) + 0.6 * MM, -0.12 * S), (S * 0.09, S * 0.03, S * 0.055), None, 4)
    if mood == "sleepy":
        line([(-0.04, -0.15), (0.04, -0.15)], 0.024)
    elif mood == "awake":
        line(arc(0, -0.13, 0.09, -0.06), 0.026)
    else:
        add(bm, ball, (0, y(0, -0.15), -0.15 * S), (S * 0.10, S * 0.03, S * 0.085), None, 3)
        add(bm, ball, (0, y(0, -0.19) - S * 0.022, -0.19 * S), (S * 0.055, S * 0.014, S * 0.03), None, 4)
    part(name, bm, [HOOD, BAND, SKIN, DARK, BLUSH, LINEN], 60)


for mood in ("sleepy", "awake", "glowing"):
    critter(f"critter_{mood}", mood)
bm = bmesh.new()
plate(bm, star(13 * MM, 0.56), 5 * MM, 0, 1.6 * MM, 2.5 * MM)
part("star", bm, [STAR], 70)

if __name__ == "__main__":
    bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
    print("block intro props built and saved:", [(o.name.split("__")[1], len(o.data.polygons)) for o in COL.objects])
