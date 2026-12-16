"""
Step 4 (#44), checkpoint 1: the realtime (low-poly) versions of every GLB_* collection.

Builds a scene "Room3D" holding one collection RT_<name> per GLB_<name> collection, with a copy of
each object at realtime detail: subdivision capped, engraving booleans left off (engravings go to
the baked normal maps), then collapse-decimated to the collection's triangle budget (ASSETS.md,
Asset table, "Tris"). The originals are untouched, and Room3D is linked to no other scene, so the
2D renders never see these copies. Objects are named "<original>__rt"; the exporter strips the
suffix. Animation (the toy box lid's NLA clips) and custom properties are copied.

Run headless (the file is saved only when --save is given; the session rule saves after changes):
  Blender -b scene.blend --scene Room --python art/scripts/build_realtime.py -- [--only toybox,bridge] [--save]
  only the coincident-face step, on the copies already built:  ... build_realtime.py -- --coincident-only [--save]
(--scene Room: headless, only the active scene is evaluated, so the copies are built there and
moved to Room3D at the end.)
"""
import re
import sys
import time

import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


ONLY = set(filter(None, (arg("--only") or "").split(",")))
SAVE = "--save" in ARGS

# Triangle budgets per collection (ASSETS.md, Asset table; sums of each file's rows).
BUDGET = {
    "room-shell": 9550,   # shell 4,000 + window 2,500 + door 2,500 + hallway card 50 + rug 500
    "furniture": 31000,   # curtains 4,000 + bed 12,000 + sconces 2,400 + posters 600 + desk 3,000 + chair 3,000 + clutter 6,000
    "extras": 14200,      # sign + note 400, shelf 800, trophies 8,000, papers 3,000, laptop 1,200, stickers ~800
    "toybox": 6500,       # toy box 5,800 + nameplate 700
    "mailbox": 4000,
    "bridge": 8000,
    "folderbox": 9500,    # box 3,000 + folders 4,000 + hero folder 2,500
    "toy-blocks": 2400,   # 600 each
    "toy-flasks": 4000,   # 2,000 each
    "toy-controller": 5000,
    "toy-prints": 500,
    "pile": None,         # instanced in 3D: one low-poly mesh per piece type (pile_library), not per piece
}
SUBSURF_MAX = 1          # realtime subdivision cap (renders use more)
KEEP_SMALL = 150         # objects at or under this many triangles are never decimated
SKIP_WORDS = ("engraving_cutter", "__engraving__text", "CUT_")
# Flat printed or inlaid details lying on another part: not copied, but baked into the texture of
# the part under them (bake_realtime.py), which keeps them crisp and saves their triangles.
DECAL = re.compile(r"(__inlay_pitch_|^papers_\w+?__print_|__tab_text$|_heading$|__inlay_lines$)")


def tris(mesh):
    return sum(len(p.vertices) - 2 for p in mesh.polygons)


def evaluated_copy(o):
    """The object's mesh at realtime detail, as new mesh data."""
    saved = []
    for m in o.modifiers:
        if m.type == "SUBSURF":
            saved.append((m, "levels", m.levels))
            m.levels = min(m.levels, SUBSURF_MAX)
        elif m.type == "BOOLEAN" and m.object and any(w in m.object.name for w in ("engraving", "CUT_")):
            saved.append((m, "show_viewport", m.show_viewport))
            m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    for m, attr, v in saved:
        setattr(m, attr, v)
    return me


# Collections that belong to a GLB file without being named for it.
EXTRA_SOURCES = {"room-shell": ["ROOM_enclosure"]}  # the walls and ceiling added for the in-room camera (#41)
PLANAR_ANGLE = 0.0175    # 1 degree: flat faces merge, shapes stay exact
SHARP_ANGLE = 0.5236     # 30 degrees: edges bending more than this shade sharp after decimation


SLOW = 5.0  # seconds: any step slower than this is reported
# Soft furnishings shade smooth all over: the 30 degree rule creased the low-poly pillows into facets
# that looked "sliced through" (owner 2026-12-15; the 3D room only, the renders keep their pillows).
SOFT = re.compile(r"^bed__pillow_")


def soften(me):
    me.set_sharp_from_angle(angle=3.1416)  # no edge is sharp
    me.shade_smooth()


def decimate(obj, ratio=None, planar=False):
    """planar: merge coplanar faces (keeps UV islands and every edge that bends).
    ratio: then collapse to that fraction of the triangles."""
    if not planar and (ratio is None or ratio >= 0.999):
        return
    t0 = time.time()
    mod = obj.modifiers.new("RT_decimate", "DECIMATE")
    if planar:
        mod.decimate_type = "DISSOLVE"
        mod.angle_limit = PLANAR_ANGLE
        mod.delimit = {"UV", "MATERIAL", "SHARP"}
    else:
        mod.decimate_type = "COLLAPSE"
        mod.ratio = max(0.02, ratio)
        mod.use_collapse_triangulate = False
    # evaluated in a scene holding only this object: the Room's depsgraph took 5 to 8 s a call
    TMP.collection.objects.link(obj)
    with bpy.context.temp_override(scene=TMP, view_layer=TMP.view_layers[0]):
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    TMP.collection.objects.unlink(obj)
    obj.modifiers.remove(mod)
    old = obj.data
    obj.data = me
    me.name = old.name
    bpy.data.meshes.remove(old)
    # merged faces must not average their normals across a bend: flat stays flat, curves stay smooth
    t1 = time.time()
    me.set_sharp_from_angle(angle=SHARP_ANGLE)
    t2 = time.time()
    if t2 - t0 > SLOW:
        print(f"  slow {obj.name} ({'planar' if planar else 'collapse'}): decimate {t1 - t0:.0f}s, sharp {t2 - t1:.0f}s, {tris(me)} tris", flush=True)


def build(src_col, room3d):
    name = src_col.name[len("GLB_"):]
    rt_name = f"RT_{name}"
    old = bpy.data.collections.get(rt_name)
    if old:
        for o in list(old.all_objects):
            data = o.data
            bpy.data.objects.remove(o)
            if data is not None and getattr(data, "users", 1) == 0:
                getattr(bpy.data, "meshes" if isinstance(data, bpy.types.Mesh) else "curves").remove(data)
        bpy.data.collections.remove(old)
    col = bpy.data.collections.new(rt_name)
    room3d.collection.children.link(col)
    bpy.context.scene.collection.children.link(col)  # evaluated in Room while building

    sources = [src_col, *(bpy.data.collections[n] for n in EXTRA_SOURCES.get(name, []))]
    copies = {}
    for o in (o for c in sources for o in c.all_objects):
        if any(w in o.name for w in SKIP_WORDS) or o.hide_render or DECAL.search(o.name):
            continue
        if o.type == "MESH":
            t0 = time.time()
            data = evaluated_copy(o)
            if time.time() - t0 > SLOW:
                print(f"  slow {o.name}: evaluated copy {time.time() - t0:.0f}s, {tris(data)} tris", flush=True)
            data.name = f"{o.data.name}__rt"
        elif o.type in ("EMPTY",):
            data = None
        elif o.type == "CURVE":
            data = o.data.copy()  # the engine path: exported as points, not geometry
        else:
            continue
        c = bpy.data.objects.new(f"{o.name}__rt", data)
        if o.type == "EMPTY":
            c.empty_display_type, c.empty_display_size = o.empty_display_type, o.empty_display_size
        for k in o.keys():
            if not k.startswith("_"):
                c[k] = o[k]
        c["rt_source"] = o.name
        col.objects.link(c)
        copies[o.name] = (o, c)
    # parents and transforms (local, so pivots and animation stay right)
    for o, c in copies.values():
        if o.parent and o.parent.name in copies:
            c.parent = copies[o.parent.name][1]
            c.matrix_parent_inverse = o.matrix_parent_inverse.copy()
            c.matrix_basis = o.matrix_basis.copy()
        else:
            c.matrix_world = o.matrix_world.copy()
        if o.animation_data:
            ad = c.animation_data_create()
            ad.action = o.animation_data.action
            for t in o.animation_data.nla_tracks:
                nt = ad.nla_tracks.new()
                nt.name, nt.mute = t.name, t.mute
                for s in t.strips:
                    ns = nt.strips.new(s.name, int(s.frame_start), s.action)
                    ns.frame_end = s.frame_end

    meshes = [c for _, c in copies.values() if c.type == "MESH"]
    before = sum(tris(c.data) for c in meshes)
    budget = BUDGET.get(name)
    after = before
    if budget and before > budget:
        # 1. merge flat faces everywhere: free triangles, no change in shape
        for c in meshes:
            if tris(c.data) > KEEP_SMALL:
                decimate(c, planar=True)
        # 2. collapse what is still over, the heaviest meshes giving up the most: each big mesh
        #    gets a share of the budget by the square root of its triangles, never more than it has
        t = {c.name: tris(c.data) for c in meshes}
        small = sum(v for v in t.values() if v <= KEEP_SMALL)
        big = [c for c in meshes if t[c.name] > KEEP_SMALL]
        room = max(0, budget - small)
        if sum(t[c.name] for c in big) > room:
            target, free = {}, list(big)
            while free:
                w = sum(t[c.name] ** 0.5 for c in free)
                share = {c.name: room * t[c.name] ** 0.5 / w for c in free}
                capped = [c for c in free if share[c.name] >= t[c.name]]
                if not capped:
                    target.update(share)
                    break
                for c in capped:
                    target[c.name] = t[c.name]
                    room -= t[c.name]
                    free.remove(c)
            for c in big:
                decimate(c, target[c.name] / t[c.name])
        after = sum(tris(c.data) for c in meshes)
    for c in meshes:
        if SOFT.search(c.get("rt_source", c.name)):
            soften(c.data)
    print(f"RT {name}: {len(copies)} objects, {before} -> {after} triangles (budget {budget})", flush=True)
    return name, before, after, budget


# ------------------------------------------------------------------ hidden faces
# The 3D camera never roams: it starts at the 2D house's desktop camera, tilts +-2 degrees and glides
# to frame a clicked object. Faces no such viewpoint can see (wall slabs behind the wallpaper and
# beadboard, the outsides of the walls, backs against a wall, undersides) are removed from the fixed
# parts of the shell and the furniture, so the texture sheets and triangles go to what is seen.
CULL_GROUPS = ("room-shell", "furniture")
CULL_KEEP = re.compile(r"^(door|curtains__panel|desk_chair|plant)")  # these move: never culled


def world(o):
    """World matrix from the parent chain. Room3D is not the active scene in a headless run, so its
    objects' stored matrix_world is never updated (parented parts read as sitting at the origin)."""
    return world(o.parent) @ o.matrix_parent_inverse @ o.matrix_basis if o.parent else o.matrix_basis.copy()


def viewpoints(room3d):
    cam = bpy.data.objects["CAM_house2d_desktop"].matrix_world.translation.copy()
    pts = [cam + Vector((dx, 0, dz)) for dx in (-0.15, 0, 0.15) for dz in (-0.1, 0, 0.1)]
    for col in room3d.collection.children:
        if not col.name.startswith("RT_") or col.name[3:] in CULL_GROUPS:
            continue
        for o in col.objects:
            if o.parent is None:
                parts = [p for p in (o, *o.children_recursive) if p.type == "MESH"]
                if not parts:
                    continue
                c = sum((world(p) @ (sum((Vector(b) for b in p.bound_box), Vector()) / 8) for p in parts), Vector()) / len(parts)
                pts.append(c + (cam - c).normalized() * 0.8)  # where the camera glides to frame it
    return pts


def cull_hidden(room3d):
    from mathutils.bvhtree import BVHTree
    # occluders: everything that stays put (the spilled toys move, so they hide nothing)
    meshes = [o for c in room3d.collection.children if c.name.startswith("RT_") and not c.name.startswith("RT_toy-")
              for o in c.all_objects if o.type == "MESH"]
    verts, polys = [], []
    for o in meshes:
        base = len(verts)
        m = world(o)
        verts += [m @ v.co for v in o.data.vertices]
        polys += [[base + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(verts, polys, epsilon=0.0)
    eyes = viewpoints(room3d)
    removed = 0
    for o in meshes:
        group = o.users_collection[0].name[3:]
        if group not in CULL_GROUPS or CULL_KEEP.search(o.get("rt_source", "")):
            continue
        m = world(o)
        nm = m.to_3x3().inverted().transposed()
        hidden = []
        for p in o.data.polygons:
            c = m @ p.center
            n = (nm @ p.normal).normalized()
            # the centre, near each corner, and along each edge: with only the corners pulled 10% in,
            # a 1 m floor board under the bookcase was removed although its first 5 cm show under
            # the toe-kick (2026-12-16; a black hole in the floor, patched by hand in scene.blend)
            corners = [m @ o.data.vertices[i].co for i in p.vertices]
            samples = [c] + [c + (v - c) * 0.98 for v in corners]
            for a, b in zip(corners, corners[1:] + corners[:1]):
                samples += [c + (a.lerp(b, t / 10) - c) * 0.98 for t in range(1, 10)]
            seen = False
            for s in samples:
                for side in (n, -n):
                    q = s + side * 0.002
                    for e in eyes:
                        d = e - q
                        dist = d.length
                        hit = tree.ray_cast(q, d / dist, dist - 0.01)
                        if hit[0] is None:
                            seen = True
                            break
                    if seen:
                        break
                if seen:
                    break
            if not seen:
                hidden.append(p.index)
        if hidden:
            import bmesh
            bm = bmesh.new()
            bm.from_mesh(o.data)
            bm.faces.ensure_lookup_table()
            bmesh.ops.delete(bm, geom=[bm.faces[i] for i in hidden], context="FACES")
            bm.to_mesh(o.data)
            bm.free()
            removed += len(hidden)
    print(f"RT cull: {removed} faces no viewpoint sees removed ({len(eyes)} viewpoints)", flush=True)


# ------------------------------------------------------------------ coincident faces
# The beadboard, skirting and wallpaper stand proud of the wall, and the door and window openings
# cut them along the same planes as the casing's and jambs' inner faces. Two faces in one plane: in
# the 2D renders Cycles hides it, but the 3D room's depth test flips between them pixel by pixel, and
# the casing's inner edge showed a dashed line of the dark beadboard paint (2026-12-16). The trim is
# what is seen there, so the covered face of the wall layer is removed. Removing faces leaves the
# other faces' UVs as they are: the sheets and lightmaps stay valid without baking again.
COVERED = re.compile(r"^room_(shell|enclosure)__(beadboard|skirting|wallpaper|wall|rail)_")
TRIM = re.compile(r"^(door__(casing|jambs)|window__(casing|jambs|sill|apron))$")


def remove_coincident(room3d):
    from mathutils.bvhtree import BVHTree
    import bmesh
    trims = [o for c in room3d.collection.children if c.name.startswith("RT_") for o in c.all_objects
             if o.type == "MESH" and TRIM.search(o.get("rt_source", ""))]
    verts, polys, normals = [], [], []
    for o in trims:
        base = len(verts)
        m = world(o)
        nm = m.to_3x3().inverted().transposed()
        verts += [m @ v.co for v in o.data.vertices]
        for p in o.data.polygons:
            polys.append([base + i for i in p.vertices])
            normals.append((nm @ p.normal).normalized())
    tree = BVHTree.FromPolygons(verts, polys, epsilon=0.0)
    removed = 0
    for c in room3d.collection.children:
        if not c.name.startswith("RT_"):
            continue
        for o in c.all_objects:
            if o.type != "MESH" or not COVERED.search(o.get("rt_source", "")):
                continue
            m = world(o)
            nm = m.to_3x3().inverted().transposed()
            gone = []
            for p in o.data.polygons:
                n = (nm @ p.normal).normalized()
                pts = [m @ p.center] + [(m @ p.center).lerp(m @ o.data.vertices[i].co, 0.8) for i in p.vertices]
                covered = True
                for q in pts:  # every sample lies on a trim face of the same facing, within 1 mm
                    hit = tree.ray_cast(q + n * 0.001, -n, 0.002)
                    if hit[0] is None or normals[hit[2]].dot(n) < 0.99:
                        covered = False
                        break
                if covered:
                    gone.append(p.index)
            if gone:
                bm = bmesh.new()
                bm.from_mesh(o.data)
                bm.faces.ensure_lookup_table()
                bmesh.ops.delete(bm, geom=[bm.faces[i] for i in gone], context="FACES_ONLY")
                bm.to_mesh(o.data)
                bm.free()
                removed += len(gone)
                print(f"  {o.name}: {len(gone)} faces under the trim removed", flush=True)
    print(f"RT coincident: {removed} faces removed", flush=True)


assert bpy.context.scene.name == "Room", "open the file with --scene Room"
room3d = bpy.data.scenes.get("Room3D") or bpy.data.scenes.new("Room3D")
if "--coincident-only" in ARGS:  # only this step, on the copies already built (and baked)
    remove_coincident(room3d)
    if SAVE:
        bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
        print("SAVED", bpy.data.filepath, flush=True)
    raise SystemExit(0)
TMP = bpy.data.scenes.new("RT_tmp")  # decimation only; removed before saving
rows = []
for col_name in sorted(c.name for c in bpy.data.collections if c.name.startswith("GLB_")):  # names first: the build removes old RT_ collections
    col = bpy.data.collections[col_name]
    if ONLY and col.name[4:] not in ONLY:
        continue
    if BUDGET.get(col.name[4:], 0) is None:
        print(f"RT {col.name[4:]}: instanced, built by the pile export instead", flush=True)
        continue
    rows.append(build(col, room3d))

bpy.data.scenes.remove(TMP)
if not ONLY or ONLY & set(CULL_GROUPS):
    cull_hidden(room3d)
    remove_coincident(room3d)
for col in [c for c in bpy.context.scene.collection.children if c.name.startswith("RT_")]:
    bpy.context.scene.collection.children.unlink(col)  # Room3D only: never in the renders
over = [r for r in rows if r[3] and r[2] > r[3] * 1.05]
print("RT TOTAL", sum(r[2] for r in rows), "triangles;", "over budget: " + ", ".join(r[0] for r in over) if over else "all within budget", flush=True)
if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SAVED", bpy.data.filepath, flush=True)
