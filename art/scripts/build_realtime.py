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
(--scene Room: headless, only the active scene is evaluated, so the copies are built there and
moved to Room3D at the end.)
"""
import sys
import time

import bpy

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
        if any(w in o.name for w in SKIP_WORDS) or o.hide_render:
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
    print(f"RT {name}: {len(copies)} objects, {before} -> {after} triangles (budget {budget})", flush=True)
    return name, before, after, budget


assert bpy.context.scene.name == "Room", "open the file with --scene Room"
room3d = bpy.data.scenes.get("Room3D") or bpy.data.scenes.new("Room3D")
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
for col in [c for c in bpy.context.scene.collection.children if c.name.startswith("RT_")]:
    bpy.context.scene.collection.children.unlink(col)  # Room3D only: never in the renders
over = [r for r in rows if r[3] and r[2] > r[3] * 1.05]
print("RT TOTAL", sum(r[2] for r in rows), "triangles;", "over budget: " + ", ".join(r[0] for r in over) if over else "all within budget", flush=True)
if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SAVED", bpy.data.filepath, flush=True)
