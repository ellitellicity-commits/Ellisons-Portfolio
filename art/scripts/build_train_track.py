"""
#76 (owner 2026-12-16): the LinkedIn train runs on an oval loop through a tunnel, like a classic
motorized track set, instead of leaving through the door. Generic shapes only (DESIGN.md, Toy bridge).

- The track: an oval of the same wooden track (5 cm, oat deck, two grooves painted LinkedIn blue, the
  old track's exact cross-section), swept as 12 pieces with a hairline seam between them, on the rug's
  left third: straights along the room's depth at x 0.66 and 0.96, curves of 15 cm radius, clear of the
  mailbox (front), the controller (right) and the bed's foot (back).
- The far side (by the wall) is the approved raised span, unchanged: its girders, trestles and [in] flag
  (facing the camera) move 21 cm toward the front, and the track keeps the old ramps' exact heights.
- The near side runs through a tunnel hill (sage paint) with oat portal arches and one small toy tree.
- bridge__engine_path becomes the closed loop, starting where the engine is parked (just out of the
  tunnel's front mouth, facing the camera) and running clockwise seen from above: front curve, up over the
  bridge, back curve, through the tunnel, back to the start.
- The toy pile is cleared from inside the oval and 3.5 cm around the track and the hill (moved to the
  unlinked collection ARCHIVE_pile_cleared, never deleted).
- The old track mesh and path stay in the file as bridge_track_v1 / bridge__engine_path_v1 (fake user).

Idempotent: run it again and it rebuilds from the same numbers. Run in the live session or headless
(then add --save):
  Blender -b scene.blend --python art/scripts/build_train_track.py -- --save
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAVE = "--save" in ARGS

RUG_TOP = 0.01
DECK_TOP = 0.027             # the deck's top on the rug (the old track's)
XL, R = 0.66, 0.15           # left straight's centreline, curve radius (centreline)
XR = XL + 2 * R              # right straight: 0.96
DY = -0.21                   # the raised span moves this far toward the front
YF, YB = 0.79 + DY, 1.48 + DY    # the straights run between the curves' centres: 0.58 .. 1.27
XC = (XL + XR) / 2
PIECES = 12
SEAM = 0.0006                # gap between pieces
STEP = 0.005                 # sweep spacing along the track
PARK_Y = 0.74                # the parked engine's origin on the right straight
# the old span's deck-top heights (measured 2026-12-16 at x 0.66, every cm from y 0.79), shifted by DY
OLD_DECK = [0.027, 0.028, 0.0306, 0.0346, 0.0396, 0.0455, 0.0519, 0.0588, 0.0658, 0.0729, 0.0798, 0.0864,
            0.0925, 0.098, 0.1028, 0.1067, 0.1095, 0.1113] + [0.112] * 33 + [
            0.1114, 0.1096, 0.1067, 0.1028, 0.098, 0.0925, 0.0864, 0.0798, 0.0729, 0.0658, 0.0588, 0.0519,
            0.0457, 0.0396, 0.0346, 0.0306, 0.028, 0.027]
# the tunnel hill: half an ellipsoid on the right straight, flat portal faces, an arched bore
HILL_C = Vector((XR, 1.03, RUG_TOP))
HILL_A, HILL_B, HILL_H = 0.11, 0.18, 0.16
PORTAL_DY = 0.115            # portal faces at y = 1.03 +- 0.115
BORE_W, BORE_WALL = 0.034, 0.075   # half width; the walls' top (z) before the arch
# the track's cross-section (side, up) from the deck top's centre: the old track's 16 points
PROFILE = [(-0.025, -0.015), (0.025, -0.015), (0.025, -0.002), (0.0244, -0.0006), (0.023, 0.0),
           (0.0158, 0.0), (0.0158, -0.0035), (0.0093, -0.0035), (0.0093, 0.0), (-0.0092, 0.0),
           (-0.0092, -0.0035), (-0.0157, -0.0035), (-0.0157, 0.0), (-0.023, 0.0), (-0.0244, -0.0006),
           (-0.025, -0.002)]
GROOVE_EDGES = {5, 6, 7, 9, 10, 11}


def log(*a):
    print(*a, flush=True)


def deck_height(x, y):
    """The deck top: the old span's heights on the left straight, the rug elsewhere."""
    if abs(x - XL) > 0.01 or not (0.79 + DY <= y <= 1.47 + DY):
        return DECK_TOP
    t = (y - (0.79 + DY)) / 0.01
    i = min(int(t), len(OLD_DECK) - 2)
    return OLD_DECK[i] + (OLD_DECK[i + 1] - OLD_DECK[i]) * (t - i)


# ------------------------------------------------------------------ the loop's centreline
STRAIGHT = YB - YF
CURVE = math.pi * R
LENGTH = 2 * STRAIGHT + 2 * CURVE


def loop_xy(s):
    """Clockwise seen from above, from the right straight's back end: right straight toward the front
    (-y), front curve, left straight toward the back (+y), back curve. Returns (point, tangent)."""
    s %= LENGTH
    if s < STRAIGHT:
        return Vector((XR, YB - s)), Vector((0, -1))
    s -= STRAIGHT
    if s < CURVE:          # front curve, centre (XC, YF), from angle 0 down to -pi
        a = -s / R
        return Vector((XC + R * math.cos(a), YF + R * math.sin(a))), Vector((math.sin(a), -math.cos(a)))
    s -= CURVE
    if s < STRAIGHT:
        return Vector((XL, YF + s)), Vector((0, 1))
    s -= STRAIGHT          # back curve, centre (XC, YB), from angle pi down to 0
    a = math.pi - s / R
    return Vector((XC + R * math.cos(a), YB + R * math.sin(a))), Vector((math.sin(a), -math.cos(a)))


def loop_point(s):
    p, _ = loop_xy(s)
    return Vector((p.x, p.y, deck_height(p.x, p.y)))


def loop_frame(s):
    """Point on the deck top's centre, tangent (with the ramps' slope), side (right) and up."""
    e = 0.002
    p = loop_point(s)
    t = (loop_point(s + e) - loop_point(s - e)).normalized()
    side = t.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(t)
    return p, t, side, up


S_PARK = YB - PARK_Y         # the parked engine's place along the loop (on the right straight)


# ------------------------------------------------------------------ materials
def paint(name, rgb, rough=0.4):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*rgb, 1.0)
    b.inputs["Roughness"].default_value = rough
    return m


OAT = bpy.data.materials["MAT_toy_paint_oat"]
BLUE = bpy.data.materials["MAT_toy_paint_linkedin_blue"]
SAGE = paint("MAT_toy_paint_sage", (0.175, 0.235, 0.115), 0.45)         # #75855E-ish, soft sage
SAGE_DARK = paint("MAT_toy_paint_sage_dark", (0.07, 0.11, 0.055), 0.45)  # the little tree
BEECH = bpy.data.materials["MAT_beech"]


# ------------------------------------------------------------------ helpers
ROOT = bpy.data.objects["bridge"]
COLL = ROOT.users_collection[0]


def child_mesh(name, me, mats):
    o = bpy.data.objects.get(name)
    if o:
        old = o.data
        o.data = me
        if old.users == 0:
            bpy.data.meshes.remove(old)
    else:
        o = bpy.data.objects.new(name, me)
        COLL.objects.link(o)
    o.parent = ROOT
    o.matrix_parent_inverse.identity()
    o.matrix_basis = Matrix.Identity(4)
    # clearing the slots sets every face back to slot 0: keep the indices the builder gave
    idx = [0] * len(me.polygons)
    me.polygons.foreach_get("material_index", idx)
    me.materials.clear()
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set("material_index", idx)
    return o


def edge_split(o, angle=30):
    md = o.modifiers.get("Smooth by angle") or o.modifiers.new("Smooth by angle", "EDGE_SPLIT")
    md.split_angle = math.radians(angle)
    for p in o.data.polygons:
        p.use_smooth = True


# ------------------------------------------------------------------ 1. the track
def build_track():
    bm = bmesh.new()
    piece = LENGTH / PIECES
    for k in range(PIECES):
        s0, s1 = k * piece + SEAM / 2, (k + 1) * piece - SEAM / 2
        n = max(2, math.ceil((s1 - s0) / STEP))
        rings = []
        for j in range(n + 1):
            p, t, side, up = loop_frame(s0 + (s1 - s0) * j / n)
            rings.append([bm.verts.new(p + side * dx + up * dz) for dx, dz in PROFILE])
        np_ = len(PROFILE)
        for a, b in zip(rings, rings[1:]):
            for i in range(np_):
                f = bm.faces.new((a[i], a[(i + 1) % np_], b[(i + 1) % np_], b[i]))
                f.material_index = 1 if i in GROOVE_EDGES else 0
        for ring in (rings[0], rings[-1]):
            bm.faces.new(ring)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("bridge")
    bm.to_mesh(me)
    bm.free()
    # the old track stays in the file
    old = ROOT.data
    if old.name != "bridge_track_v1" and not bpy.data.meshes.get("bridge_track_v1"):
        old.name = "bridge_track_v1"
        old.use_fake_user = True
    ROOT.data = me
    for m in (OAT, BLUE):
        me.materials.append(m)
    if old.users == 0 and not old.use_fake_user:
        bpy.data.meshes.remove(old)
    edge_split(ROOT)
    me.name = "bridge"
    log(f"TRACK: {PIECES} pieces, loop {LENGTH:.3f} m, {len(me.polygons)} faces")


# ------------------------------------------------------------------ 2. the raised span, moved
def move_span():
    for n in ("bridge__girders", "bridge__trestles", "bridge__flag", "bridge__flag_pole", "bridge__flag_cap"):
        o = bpy.data.objects[n]
        o.location = (0.0, DY, 0.0)  # their meshes are in room space under the identity root
    log(f"SPAN: girders, trestles and flag moved {DY:+.2f} m along y")


# ------------------------------------------------------------------ 3. the tunnel hill
def bore_outline(n):
    """The bore's outline in (x, z) from the right foot up, over the arch, down to the left foot."""
    zb = RUG_TOP
    wall = BORE_WALL - zb
    arc = math.pi * BORE_W
    total = 2 * wall + arc
    pts = []
    for i in range(n + 1):
        d = total * i / n
        if d <= wall:
            pts.append((BORE_W, zb + d))
        elif d <= wall + arc:
            a = (d - wall) / BORE_W
            pts.append((BORE_W * math.cos(a), BORE_WALL + BORE_W * math.sin(a)))
        else:
            pts.append((-BORE_W, BORE_WALL - (d - wall - arc)))
    return pts


def build_hill():
    # half an ellipsoid, cut flat at the rug and at the two portal faces
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1.0)
    bmesh.ops.scale(bm, vec=(HILL_A, HILL_B, HILL_H), verts=bm.verts)
    bmesh.ops.translate(bm, vec=HILL_C, verts=bm.verts)
    for co, no in (((0, 0, RUG_TOP), (0, 0, -1)),
                   ((0, HILL_C.y + PORTAL_DY, 0), (0, 1, 0)),
                   ((0, HILL_C.y - PORTAL_DY, 0), (0, -1, 0))):
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, clear_outer=True)
        cut = [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        bmesh.ops.edgeloop_fill(bm, edges=cut)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("bridge__tunnel")
    bm.to_mesh(me)
    bm.free()
    hill = child_mesh("bridge__tunnel", me, [SAGE])
    for p in me.polygons:
        p.use_smooth = abs(p.normal.y) < 0.99 and p.normal.z > -0.99  # flat portal faces and base
    # the bore: an arched prism along y, cut out with a boolean (applied, so the mesh is plain)
    cutter_me = bpy.data.meshes.new("TMP_bore")
    bm = bmesh.new()
    outline = bore_outline(24)
    y0, y1 = HILL_C.y - 0.3, HILL_C.y + 0.3
    front = [bm.verts.new((XR + x, y0, z - (0.01 if i in (0, len(outline) - 1) else 0))) for i, (x, z) in enumerate(outline)]
    back = [bm.verts.new((XR + x, y1, z - (0.01 if i in (0, len(outline) - 1) else 0))) for i, (x, z) in enumerate(outline)]
    for i in range(len(outline) - 1):
        bm.faces.new((front[i], front[i + 1], back[i + 1], back[i]))
    bm.faces.new((front[-1], front[0], back[0], back[-1]))
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(cutter_me)
    bm.free()
    cutter = bpy.data.objects.new("TMP_bore", cutter_me)
    COLL.objects.link(cutter)
    md = hill.modifiers.new("Bore", "BOOLEAN")
    md.operation, md.object, md.solver = "DIFFERENCE", cutter, "EXACT"
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    new = bpy.data.meshes.new_from_object(hill.evaluated_get(dg))
    hill.modifiers.remove(md)
    bpy.data.objects.remove(cutter)
    bpy.data.meshes.remove(cutter_me)
    old = hill.data
    hill.data = new
    bpy.data.meshes.remove(old)
    new.name = "bridge__tunnel"
    edge_split(hill, 40)
    log(f"TUNNEL: hill {2 * HILL_A:.2f} x {2 * PORTAL_DY:.2f} m, {HILL_H + RUG_TOP:.2f} m high, bore "
        f"{2 * BORE_W:.3f} m wide, {BORE_WALL + BORE_W:.3f} m high; {len(new.polygons)} faces")

    # the portal arches: an oat band round each mouth, 12 mm wide, 5 mm proud of the face
    bm = bmesh.new()
    inner = bore_outline(24)
    band, proud = 0.012, 0.005
    for face_y, out in ((HILL_C.y - PORTAL_DY, -1), (HILL_C.y + PORTAL_DY, 1)):
        rings = {}
        for key, off in (("in", 0.0), ("out", band)):
            pts = []
            for i, (x, z) in enumerate(inner):
                # offset outward from the bore: sideways on the walls, radially on the arch
                if z <= BORE_WALL:
                    d = Vector((1 if x > 0 else -1, 0))
                else:
                    d = Vector((x, z - BORE_WALL)).normalized()
                pts.append((x + d.x * off, max(RUG_TOP, z + d.y * off)))
            rings[key] = pts
        layers = {}
        for key in ("in", "out"):
            for depth, dy in (("front", out * proud), ("back", -out * 0.003)):
                layers[key, depth] = [bm.verts.new((XR + x, face_y + dy, z)) for x, z in rings[key]]
        n = len(inner)
        for i in range(n - 1):
            for a, b in ((("in", "front"), ("out", "front")), (("out", "back"), ("in", "back")),
                         (("out", "front"), ("out", "back")), (("in", "back"), ("in", "front"))):
                bm.faces.new((layers[a][i], layers[a][i + 1], layers[b][i + 1], layers[b][i]))
        for i in (0, n - 1):  # the feet
            bm.faces.new((layers["in", "front"][i], layers["out", "front"][i], layers["out", "back"][i], layers["in", "back"][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("bridge__tunnel_portals")
    bm.to_mesh(me)
    bm.free()
    edge_split(child_mesh("bridge__tunnel_portals", me, [OAT]), 35)

    # one small toy tree on the hill: a beech trunk and a cone of dark sage, set off the bore's line
    bm = bmesh.new()
    top = Vector((XR - 0.045, HILL_C.y + 0.03, 0.0))
    u = (top.x - HILL_C.x) / HILL_A
    v = (top.y - HILL_C.y) / HILL_B
    top.z = HILL_C.z + HILL_H * math.sqrt(max(0.0, 1 - u * u - v * v)) - 0.004
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.006, radius2=0.006, depth=0.03,
                          matrix=Matrix.Translation(top + Vector((0, 0, 0.015))))
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.028, radius2=0.0, depth=0.07,
                          matrix=Matrix.Translation(top + Vector((0, 0, 0.055))))
    for f in bm.faces:  # the trunk is the thin part below 2 cm, the cone above it
        c = f.calc_center_median()
        f.material_index = 0 if (c.to_2d() - top.to_2d()).length < 0.0065 and c.z < top.z + 0.021 else 1
    me = bpy.data.meshes.new("bridge__tunnel_tree")
    bm.to_mesh(me)
    bm.free()
    edge_split(child_mesh("bridge__tunnel_tree", me, [BEECH, SAGE_DARK]), 40)


# ------------------------------------------------------------------ 4. the engine's path and parking
def build_path():
    c = bpy.data.objects["bridge__engine_path"]
    old = c.data
    if not bpy.data.curves.get("bridge__engine_path_v1"):
        old.name = "bridge__engine_path_v1"
        old.use_fake_user = True
    cu = bpy.data.curves.new("bridge__engine_path", "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("POLY")
    n = 240
    sp.points.add(n)  # n + 1 points: the last repeats the first, so the loop closes where it starts
    for i in range(n + 1):
        p = loop_point(S_PARK + LENGTH * i / n)
        sp.points[i].co = (p.x, p.y, p.z, 1.0)
    c.data = cu
    if old.users == 0 and not old.use_fake_user:
        bpy.data.curves.remove(old)
    c.matrix_parent_inverse.identity()
    c.matrix_basis = Matrix.Identity(4)
    # the engine, parked just out of the tunnel's front mouth, facing the camera (local +y forward)
    e = bpy.data.objects["bridge__engine"]
    p, t, side, up = loop_frame(S_PARK)
    rot = t.to_track_quat("Y", "Z").to_matrix().to_4x4()
    # set through the basis: the root is the identity (matrix_world is stale outside the active scene)
    e.matrix_basis = e.matrix_parent_inverse.inverted() @ Matrix.Translation(p) @ rot
    log(f"PATH: closed loop {LENGTH:.3f} m, {n} segments, from the parked engine at {tuple(round(v, 3) for v in p)}")


# ------------------------------------------------------------------ 5. the toy pile, cleared
def clear_pile():
    pile = bpy.data.collections["GLB_pile"]
    arch = bpy.data.collections.get("ARCHIVE_pile_cleared") or bpy.data.collections.new("ARCHIVE_pile_cleared")

    def near_track(q):
        # distance to the oval's spine (x = XC, y from YF to YB): inside the oval or within reach of it
        y = min(max(q.y, YF), YB)
        return (Vector((XC, y)) - q).length < R + 0.025 + 0.035

    def near_hill(q):
        u = (q.x - HILL_C.x) / (HILL_A + 0.035)
        v = (q.y - HILL_C.y) / (HILL_B + 0.035)
        return u * u + v * v < 1

    def world(o):
        return world(o.parent) @ o.matrix_parent_inverse @ o.matrix_basis if o.parent else o.matrix_basis

    moved = 0
    for o in list(pile.objects):
        q = world(o).translation.to_2d()
        if near_track(q) or near_hill(q):
            pile.objects.unlink(o)
            if o.name not in arch.objects:
                arch.objects.link(o)
            moved += 1
    log(f"PILE: {moved} pieces cleared from the track and the hill ({len(pile.objects)} left)")


# ------------------------------------------------------------------ 6. the LinkedIn glyph's camera
def reframe_glyph():
    """CAM_glyph_linkedin framed on the new bridge, as build_cameras.py frames every glyph."""
    c = bpy.data.objects.get("CAM_glyph_linkedin")
    if not c:
        return

    def world(o):
        return world(o.parent) @ o.matrix_parent_inverse @ o.matrix_basis if o.parent else o.matrix_basis

    pts = [world(o) @ Vector(v) for o in (ROOT, *ROOT.children_recursive)
           if o.type in {"MESH", "CURVE", "FONT"} and not o.hide_render for v in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    view = Vector((0.45, -1.0, 0.75)).normalized()  # build_cameras.VIEW
    size = (hi - lo).length
    c.data.ortho_scale = size * 1.15
    c.location = (lo + hi) / 2 + view * (size * 2.5 + 0.3)
    c.rotation_euler = (-view).to_track_quat("-Z", "Y").to_euler()
    log(f"GLYPH: CAM_glyph_linkedin framed on the loop ({size:.2f} m across)")


build_track()
move_span()
build_hill()
build_path()
clear_pile()
reframe_glyph()
if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    log("SAVED", bpy.data.filepath)
