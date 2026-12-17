"""
Step 4 (#44), checkpoint 4: collision shapes for the 3D room's physics (ASSETS.md, Collision column;
ARCHITECTURE.md, Physics).

Every collider is its own hidden object COL_<asset>_<n> in a collection COL_<group> (scene Room3D
only, never rendered), parented to the realtime part it belongs to, with custom properties the
3D room reads from the glTF extras:
  collider = cuboid | ball | capsule | cylinder | hull   (hulls at most 32 points)
  material = wood | yarn | hardPlastic | paper | brick | rug | boxInterior   (the collision sound)
  body     = dynamic | static | kinematic                (on the collider; the body is its parent)
  friction, restitution; mass_g on the body's first collider
  soft     = true on the rug's edge walls (they keep toys in frame and are never seen)
Shapes are fitted to the realtime meshes (axis-aligned in each part's own space).

Physics numbers are ASSETS.md's drafts. Issue #36: the owner's December 10 sheet describes how each
toy acts; Step 5 tunes the numbers to it by feel, so these are starting values only.

Run headless after build_realtime.py:
  Blender -b scene.blend --scene Room --python art/scripts/build_colliders.py -- [--save]
"""
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

SAVE = "--save" in sys.argv
R3 = bpy.data.scenes["Room3D"]
MAX_HULL = 32


def rt(name):
    return bpy.data.objects[f"{name}__rt"]


def collection(group):
    name = f"COL_{group}"
    col = bpy.data.collections.get(name)
    if col:
        for o in list(col.objects):
            me = o.data
            bpy.data.objects.remove(o)
            if me and me.users == 0:
                bpy.data.meshes.remove(me)
    else:
        col = bpy.data.collections.new(name)
        R3.collection.children.link(col)
    col.hide_render = True
    return col


def world(o):
    """World matrix from the parent chain. Room3D is not the active scene in a headless run, so its
    objects' stored matrix_world is never updated (parented parts read as sitting at the origin)."""
    return world(o.parent) @ o.matrix_parent_inverse @ o.matrix_basis if o.parent else o.matrix_basis.copy()


def local_bounds(obj, parts=None):
    """Bounds of `parts` (default: obj and its mesh descendants) in obj's own space."""
    parts = parts or [obj, *obj.children_recursive]
    inv = world(obj).inverted()
    pts = []
    for p in parts:
        if p.type != "MESH":
            continue
        m = inv @ world(p)
        pts += [m @ v.co for v in p.data.vertices]
    lo = Vector([min(v[i] for v in pts) for i in range(3)])
    hi = Vector([max(v[i] for v in pts) for i in range(3)])
    return lo, hi


def new_collider(col, name, parent, kind, material, body, local_matrix, mesh, **props):
    o = bpy.data.objects.new(name, mesh)
    col.objects.link(o)
    o.parent = parent
    o.matrix_parent_inverse = Matrix.Identity(4)
    o.matrix_basis = local_matrix
    o.hide_render = True
    o.display_type = "WIRE"
    o["collider"], o["material"], o["body"] = kind, material, body
    for k, v in props.items():
        o[k] = v
    return o


def box_mesh(name, size):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size.x, v.co.y * size.y, v.co.z * size.z))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return me


def cuboid(col, name, parent, lo, hi, material, body, **props):
    size = hi - lo
    c = (lo + hi) / 2
    return new_collider(col, name, parent, "cuboid", material, body, Matrix.Translation(c),
                        box_mesh(name, size), half_extents=list(size / 2), **props)


def ball(col, name, parent, centre, radius, material, body, **props):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=radius)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return new_collider(col, name, parent, "ball", material, body, Matrix.Translation(centre), me,
                        radius=radius, **props)


def capsule(col, name, parent, a, b, radius, material, body, **props):
    """Capsule along local Z between points a and b (centres of its end spheres)."""
    axis = b - a
    half = axis.length / 2
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=radius, radius2=radius, depth=2 * half)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    rot = axis.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    return new_collider(col, name, parent, "capsule", material, body,
                        Matrix.Translation((a + b) / 2) @ rot, me, radius=radius, half_height=half, **props)


def hull(col, name, parent, parts, material, body, keep=None, **props):
    """Convex hull of the parts' vertices (in parent space), reduced to at most 32 points."""
    inv = world(parent).inverted()
    bm = bmesh.new()
    for p in parts:
        if p.type != "MESH":
            continue
        m = inv @ world(p)
        for v in p.data.vertices:
            co = m @ v.co
            if keep is None or keep(co):
                bm.verts.new(co)
    res = bmesh.ops.convex_hull(bm, input=bm.verts)
    for v in [v for v in res["geom_interior"] + res["geom_unused"] if isinstance(v, bmesh.types.BMVert)]:
        if v.is_valid:
            bm.verts.remove(v)
    # thin the hull: merge nearby points until at most MAX_HULL remain
    dist = 0.002
    while len(bm.verts) > MAX_HULL:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
        dist *= 1.4
    bm2 = bmesh.new()
    for v in bm.verts:
        bm2.verts.new(v.co)
    bmesh.ops.convex_hull(bm2, input=bm2.verts)
    me = bpy.data.meshes.new(name)
    bm2.to_mesh(me)
    n = len(bm2.verts)
    bm.free()
    bm2.free()
    return new_collider(col, name, parent, "hull", material, body, Matrix.Identity(4), me,
                        points=n, **props)


def split_x(obj):
    """Two bounds for a mesh made of two separate pieces side by side (left, right)."""
    lo, hi = local_bounds(obj, [obj])
    mid = (lo.x + hi.x) / 2
    inv = world(obj).inverted()
    pts = [inv @ world(obj) @ v.co for v in obj.data.vertices]
    left = [p for p in pts if p.x < mid]
    right = [p for p in pts if p.x >= mid]
    out = []
    for side in (left, right):
        out.append((Vector([min(v[i] for v in side) for i in range(3)]),
                    Vector([max(v[i] for v in side) for i in range(3)])))
    return out


made = {}


def done(group, objs):
    made[group] = made.get(group, 0) + len([o for o in objs if o])


# ------------------------------------------------------------------ the room: floor, rug, soft walls
col = collection("room-shell")
floor = rt("room_shell__floor")
lo, hi = local_bounds(floor, [floor])
cuboid(col, "COL_floor_1", floor, Vector((lo.x, lo.y, hi.z - 0.10)), hi, "wood", "static", friction=0.5, restitution=0.1)
rug = rt("rug")
lo, hi = local_bounds(rug, [rug])
cuboid(col, "COL_rug_1", rug, lo, hi, "rug", "static", friction=0.85, restitution=0.05)
WALL_H, WALL_T = 0.25, 0.05
for i, (a, b) in enumerate((
        (Vector((lo.x - WALL_T, lo.y - WALL_T, hi.z)), Vector((lo.x, hi.y + WALL_T, hi.z + WALL_H))),
        (Vector((hi.x, lo.y - WALL_T, hi.z)), Vector((hi.x + WALL_T, hi.y + WALL_T, hi.z + WALL_H))),
        (Vector((lo.x, lo.y - WALL_T, hi.z)), Vector((hi.x, lo.y, hi.z + WALL_H))),
        (Vector((lo.x, hi.y, hi.z)), Vector((hi.x, hi.y + WALL_T, hi.z + WALL_H))))):
    cuboid(col, f"COL_rug_wall_{i + 1}", rug, a, b, "rug", "static", soft=True, friction=0.5, restitution=0.0)
done("room-shell", range(6))

# ------------------------------------------------------------------ toy box: compound, lid kinematic
col = collection("toybox")
root = rt("toybox")
n = 0
for part, material in (("toybox__floor", "boxInterior"), ("toybox__back", "boxInterior"),
                       ("toybox__front", "boxInterior"), ("toybox__plinth", "wood")):
    o = rt(part)
    lo, hi = local_bounds(root, [o])
    n += 1
    cuboid(col, f"COL_toybox_{n}", root, lo, hi, material, "static", friction=0.6, restitution=0.15)
for lo, hi in split_x(rt("toybox__sides")):
    m = world(root).inverted() @ world(rt("toybox__sides"))
    lo, hi = m @ lo, m @ hi
    n += 1
    cuboid(col, f"COL_toybox_{n}", root, Vector(map(min, lo, hi)), Vector(map(max, lo, hi)),
           "boxInterior", "static", friction=0.6, restitution=0.15)
lid = rt("toybox__lid")
lo, hi = local_bounds(lid, [lid])
cuboid(col, "COL_toybox_lid_1", lid, lo, hi, "wood", "kinematic", friction=0.6, restitution=0.15)
done("toybox", range(n + 1))

# ------------------------------------------------------------------ fixed set pieces: static cuboids
for group, name, material in (("mailbox", "mailbox", "wood"), ("folderbox", "folder_box", "wood")):
    col = collection(group)
    o = rt(name)
    parts = [o, *[c for c in o.children_recursive
                  if not any(w in c.name for w in ("__engine", "__flag", "folder_0", "folder_1"))]]
    lo, hi = local_bounds(o, parts)
    cuboid(col, f"COL_{name}_1", o, lo, hi, material, "static", friction=0.6, restitution=0.15)
    done(group, [1])

# ------------------------------------------------------------------ the train track (#76): a compound
# One box round the oval would fill the loop's middle 23 cm high, so toys landing inside it would rest
# on air. Instead: the track in up to 24 hulls along its length (about 10 cm each, each face going to
# the nearest point of the engine's path from its centre), the raised span's girders and trestles, and the tunnel hill
# with its tree. The engine and the flag have none (they move; the engine is driven, not simulated).
col = collection("bridge")
track = rt("bridge")
curve = bpy.data.objects["bridge__engine_path"]
to_track = world(track).inverted() @ world(curve)
centre = [to_track @ pt.co.to_3d() for pt in curve.data.splines[0].points][:-1]  # the last repeats the first
BINS = 24
tm = world(track).inverted() @ world(track)
# whole faces go to the bin of their centre: on the decimated straights one face spans several bins,
# and binning vertices left those bins empty (gaps in the track's collision)
groups = [[] for _ in range(BINS)]
for poly in track.data.polygons:
    c = tm @ poly.center
    k = min(range(len(centre)), key=lambda i: ((centre[i] - c).to_2d()).length_squared)
    groups[k * BINS // len(centre)] += [tm @ track.data.vertices[i].co for i in poly.vertices]
n = 0
for pts in groups:
    if len(pts) < 4:
        continue
    n += 1
    bm_keep = set(map(tuple, pts))
    hull(col, f"COL_bridge_{n}", track, [track], "wood", "static", keep=lambda co, s=bm_keep: tuple(co) in s,
         friction=0.6, restitution=0.15)
n += 1
hull(col, f"COL_bridge_{n}", track, [rt("bridge__girders"), rt("bridge__trestles")], "wood", "static",
     friction=0.6, restitution=0.15)
n += 1
hull(col, f"COL_bridge_{n}", track, [rt("bridge__tunnel"), rt("bridge__tunnel_portals"), rt("bridge__tunnel_tree")],
     "wood", "static", friction=0.6, restitution=0.15)
done("bridge", range(n))

# ------------------------------------------------------------------ building blocks (dynamic, wood)
col = collection("toy-blocks")
DENSITY_WOOD = 0.65  # g/cm3
for name, kind in (("block_golazo26", "cuboid"), ("block_vault", "cuboid"),
                   ("block_floodnet-jamaica", "hull"), ("block_pomodorocritter", "hull")):
    o = rt(name)
    lo, hi = local_bounds(o, [o])
    vol_cm3 = (hi - lo).x * (hi - lo).y * (hi - lo).z * 1e6
    props = dict(friction=0.6, friction_rug=0.85, restitution=0.15, mass_g=round(vol_cm3 * DENSITY_WOOD * (0.6 if kind == "hull" else 1.0)))
    if kind == "cuboid":
        cuboid(col, f"COL_{name}_1", o, lo, hi, "wood", "dynamic", **props)
    else:
        hull(col, f"COL_{name}_1", o, [o], "wood", "dynamic", **props)
    done("toy-blocks", [1])

# ------------------------------------------------------------------ flasks: ball (bulb) + capsule (neck)
col = collection("toy-flasks")
for name in ("flask_paper", "flask_ra"):
    o = rt(name)
    lo, hi = local_bounds(o, [o])
    r = min((hi - lo).x, (hi - lo).y) / 2
    centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z + r))
    ball(col, f"COL_{name}_1", o, centre, r, "yarn", "dynamic", mass_g=30, friction=0.8,
         restitution=0.05, linear_damping=0.6, angular_damping=0.8)
    neck_r = r * 0.38
    a = Vector((centre.x, centre.y, lo.z + 2 * r - neck_r * 0.5))
    b = Vector((centre.x, centre.y, hi.z - neck_r))
    if (b - a).length > 0.002:
        capsule(col, f"COL_{name}_2", o, a, b, neck_r, "yarn", "dynamic", friction=0.8, restitution=0.05)
    done("toy-flasks", [1, 1])

# ------------------------------------------------------------------ controller: two convex hulls
col = collection("toy-controller")
o = rt("controller")
lo, hi = local_bounds(o, [o])
mid = (lo.x + hi.x) / 2
parts = [o, rt("controller__inner")]
hull(col, "COL_controller_1", o, parts, "hardPlastic", "dynamic", keep=lambda co: co.x <= mid + 0.002,
     mass_g=200, friction=0.5, restitution=0.2)
hull(col, "COL_controller_2", o, parts, "hardPlastic", "dynamic", keep=lambda co: co.x >= mid - 0.002,
     friction=0.5, restitution=0.2)
done("toy-controller", [1, 1])

# ------------------------------------------------------------------ photo prints: one thin cuboid each
col = collection("toy-prints")
stack = rt("photo_prints")
for i, p in enumerate(sorted((c for c in stack.children if c.type == "MESH"), key=lambda c: c.name)):
    lo, hi = local_bounds(p, [p])
    if (hi - lo).z < 0.002:
        hi.z = lo.z + 0.002
    cuboid(col, f"COL_photo_prints_{i + 1}", p, lo, hi, "paper", "dynamic",
           mass_g=10, friction=0.9, restitution=0.0)
    done("toy-prints", [1])

for group, n in made.items():
    print(f"COLLIDERS {group}: {n}", flush=True)
if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SAVED", bpy.data.filepath, flush=True)
