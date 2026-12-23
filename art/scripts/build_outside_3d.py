"""The island outside the window, as real 3D for the 3D room (owner, 2026-12-22, #101: "still make the outside
of 3D, 3D!"). It takes the place of the painted cards of build_outside_backdrop.py.

What the window can show (from the room's own view and the close views near the floor) is cut out of the island
the 2D house sees (build_outside_view.py: the Loading scene's own lawn, grass, flowers, petals and sakura trees),
as one mesh. Behind it a far shell carries the sea and the sky. Its light is baked per mood into its corners
(Cycles, combined, build_lighting.py's own moods, the exposure baked in as in the lightmaps), so it has no texture
and no lamp to compute. The rest of each tree still casts its shadow while it is baked.

Per vertex:  _lamp, _day  the light it sends in each mood, (c / its PEAK) ** (1 / 2), rgb
             _sway        how far a breath of wind moves it, 0 .. 1 (src/room3d/window.ts)

Two runs. The first bakes, and writes art/textures/bake/outside_island.npz; the second (--export) makes the mesh from
it and writes art/exports/room3d/raw/outside.glb (then: optimize-glb.ts --only outside). With --save the mesh goes into
RT_outside, and the two painted cards move to ARCHIVE_outside_cards (hidden).

  Blender -b scene.blend --scene Room --python art/scripts/build_outside_3d.py -- [--samples 64]
  Blender -b scene.blend --scene Room --python art/scripts/build_outside_3d.py -- --export [--save]
"""
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 64
SAVE = "--save" in ARGS
REPO = os.path.dirname(bpy.data.filepath)
RAW = os.path.join(REPO, "art", "exports", "room3d", "raw")
PEAK = dict(_lamp=1.0, _day=8.0)  # the brightest each mood's numbers reach
NAME = "OUTSIDE_island"
# the window's opening (its left wall is x = 0) with room to spare, and where it is looked at from
# (its curtains, open, always hide a little of each side)
OPEN_Y, OPEN_Z = (2.36 - 0.06, 3.04 + 0.06), (0.95 - 0.1, 2.05 + 0.1)
HOME = Vector((1.78, -1.95, 1.6))  # look.ts, CAM_POS
EYES = [HOME + Vector((dx, 0, dz)) for dx in (-0.2, 0, 0.2) for dz in (-0.12, 0.12)] + [
    Vector(e) for e in ((1.05, -0.17, 0.21), (1.34, 0.02, 0.6), (1.5, -0.9, 1.0))]
FAR = 30.0  # m: beyond this only the far shell
SHELL_R = 46.0

src = open(os.path.join(REPO, "art", "scripts", "build_lighting.py")).read()
exec(src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', ""))  # noqa: S102


def blades(t, count):
    """Which blade each corner of a clump belongs to (its loose parts), 0 .. n."""
    label = np.arange(count)
    while True:
        low = label[t].min(1)
        new = label.copy()
        np.minimum.at(new, t.ravel(), np.repeat(low, 3))
        if (new == label).all():
            return np.unique(label, return_inverse=True)[1]
        label = new


def thin(w, t, at, far, key):
    """A clump as the window shows it: fewer blades the farther off it is, each a little broader for it."""
    if key not in _blades:
        _blades[key] = blades(t, len(w))
    b = _blades[key]
    n = b.max() + 1
    keep = min(n, 11 if far < 5 else 6 if far < 8 else 3 if far < 13 else 2)
    rng = np.random.default_rng(int(abs(at[0] * 971 + at[1] * 313) * 10))
    mine = rng.permutation(n)[:keep]
    w = w.copy()
    for i in mine:
        v = b == i
        mid = w[v].mean(0)
        w[v, :2] = mid[:2] + (w[v, :2] - mid[:2]) * min(2.2, (n / keep) ** 0.5)
    return w, np.isin(b[t[:, 0]], mine)


_blades = {}


def log(*a):
    print(*a, flush=True)


DATA = os.path.join(REPO, "art", "textures", "bake", "outside_island.npz")


def export():
    """--export: the mesh from what the bake wrote, into its file (and, with --save, into the scene). A run of its
    own, in a clean Blender."""
    d = np.load(DATA)
    me = bpy.data.meshes.new(NAME)
    me.from_pydata(d["co"].tolist(), [], d["tri"].tolist())
    for key, kind, field in (("_sway", "FLOAT", "value"), ("_lamp", "FLOAT_VECTOR", "vector"), ("_day", "FLOAT_VECTOR", "vector")):
        me.attributes.new(key, kind, "POINT").data.foreach_set(field, d[key].ravel())
    for old in [o for o in bpy.data.objects if o.name == NAME]:
        bpy.data.objects.remove(old)
    isle = bpy.data.objects.new(NAME, me)
    isle["pf_outside"], isle["pf_peak_lamp"], isle["pf_peak_day"] = True, PEAK["_lamp"], PEAK["_day"]
    room = bpy.data.scenes["Room"]
    win = bpy.context.window_manager.windows[0]
    sc = bpy.data.scenes.new("OUT3D_export")
    sc.collection.objects.link(isle)
    win.scene = sc
    vl = sc.view_layers[0]
    vl.update()
    isle.select_set(True, view_layer=vl)
    vl.objects.active = isle
    os.makedirs(RAW, exist_ok=True)
    path = os.path.join(RAW, "outside.glb")
    with bpy.context.temp_override(window=win, selected_objects=[isle], active_object=isle):  # (the scene in it too: a crash)
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_extras=True, export_cameras=False,
                                  export_lights=False, export_yup=True, export_apply=False, export_texcoords=False, export_normals=False,
                                  export_materials="NONE", export_attributes=True, export_animations=False)
    log("EXPORTED outside.glb", os.path.getsize(path) // 1024, "KB raw")
    if SAVE:
        col = bpy.data.collections["RT_outside"]
        arch = bpy.data.collections.get("ARCHIVE_outside_cards") or bpy.data.collections.new("ARCHIVE_outside_cards")
        if arch.name not in room.collection.children:
            room.collection.children.link(arch)
        arch.hide_render = arch.hide_viewport = True
        for o in list(col.objects):
            col.objects.unlink(o)
            if o.name not in arch.objects:
                arch.objects.link(o)
        col.objects.link(isle)
        isle.select_set(False, view_layer=vl)
    win.scene = room
    bpy.data.scenes.remove(sc)
    if SAVE:
        bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
        log("SAVED", bpy.data.filepath)


if "--export" in ARGS:
    export()
    sys.exit(0)


def seen(p):
    """Which of these points show through the window from any of the eyes."""
    ok = np.zeros(len(p), bool)
    for e in EYES:
        d = p - np.array(e)
        with np.errstate(divide="ignore", invalid="ignore"):
            t = -e.x / d[:, 0]
        y, z = e.y + d[:, 1] * t, e.z + d[:, 2] * t
        ok |= (p[:, 0] < -0.1) & (y > OPEN_Y[0]) & (y < OPEN_Y[1]) & (z > OPEN_Z[0]) & (z < OPEN_Z[1])
    return ok


# ---------------------------------------------------------------- the island's pieces, in the room's own space
view = bpy.data.objects["OUTSIDE_view"]
bpy.context.window_manager.windows[0].scene = bpy.data.scenes["Room"]
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
got = []  # (name, verts, tris, material index per tri, materials, sway per vert, seen)
cache = {}
for inst in dg.object_instances:
    if not inst.is_instance or inst.parent is None or inst.object.type != "MESH":
        continue
    if inst.parent.original != view and not inst.object.original.name.startswith("loading"):
        continue
    ob = inst.object
    n = ob.original.name
    if n.startswith(("loading__sea", "loading__far_island")):
        continue
    m = np.array(inst.matrix_world)
    at = m[:3, 3]
    small = n.startswith("loading_proto__") and "sakura" not in n
    if small and (np.hypot(at[0], at[1] - 2.7) > FAR or not seen(at[None] + np.array([[0, 0, 0.12]]))[0]):
        continue
    key = ob.data.as_pointer()
    if key not in cache:
        me = ob.data
        me.calc_loop_triangles()
        v = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", v)
        t = np.empty(len(me.loop_triangles) * 3, np.int32)
        me.loop_triangles.foreach_get("vertices", t)
        k = np.empty(len(me.loop_triangles), np.int32)
        me.loop_triangles.foreach_get("material_index", k)
        cache[key] = v.reshape(-1, 3), t.reshape(-1, 3), k, [s.original if s else None for s in me.materials]
    v, t, k, mats = cache[key]
    w = v @ m[:3, :3].T + at
    if small:
        sway = 0.5 * np.clip((w[:, 2] - at[2]) / 0.25, 0, 1) * (0.0 if "petal" in n else 1.0)
        vis = np.ones(len(t), bool)
        if "grass" in n:
            w, vis = thin(w, t, at, math.hypot(at[0], at[1] - 2.7), key)
    elif n == "loading__island":
        sway = np.zeros(len(w))
        near = np.hypot(w[:, 0], w[:, 1] - 2.7) < FAR + 4
        vis = (seen(w) | False)[t].any(1) & near[t].any(1)
    else:
        if np.hypot(at[0], at[1] - 2.7) > FAR + 6:
            continue
        out = np.hypot(w[:, 0] - at[0], w[:, 1] - at[1])
        sway = np.clip(out / 4.0, 0, 1) * np.clip((w[:, 2] - at[2]) / 3.0, 0, 1)
        vis = seen(w)[t].any(1)
    got.append((n, w, t, k, mats, sway, vis))
log("PIECES", len(got))
tally = {}
for n, w, t, *_, vis in got:
    kind = n.rsplit("_", 1)[0] if n[-1].isdigit() else n
    a = tally.setdefault(kind, [0, 0, 0])
    a[0] += 1
    a[1] += int(vis.sum())
    a[2] += len(t)
for kind, a in tally.items():
    log("  ", kind, a)


def build(name, pieces, pick):
    """One mesh of the picked triangles of every piece."""
    V, T, K, S, mats, base = [], [], [], [], [], 0
    for _, w, t, k, ms, sway, vis in pieces:
        f = t[pick(vis)]
        if not len(f):
            continue
        used, inv = np.unique(f, return_inverse=True)
        slot = []
        for mm in ms or [None]:
            if mm not in mats:
                mats.append(mm)
            slot.append(mats.index(mm))
        V.append(w[used])
        S.append(sway[used])
        T.append(inv.reshape(-1, 3) + base)
        K.append(np.array(slot)[np.clip(k[pick(vis)], 0, len(slot) - 1)])
        base += len(used)
    if not V:
        return None
    me = bpy.data.meshes.new(name)
    V, T, K, S = np.concatenate(V), np.concatenate(T), np.concatenate(K), np.concatenate(S)
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.astype(np.float32).ravel())
    me.loops.add(len(T) * 3)
    me.loops.foreach_set("vertex_index", T.astype(np.int32).ravel())
    me.polygons.add(len(T))
    me.polygons.foreach_set("loop_start", np.arange(0, len(T) * 3, 3, dtype=np.int32))
    for mm in mats:
        me.materials.append(mm)
    me.polygons.foreach_set("material_index", K.astype(np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(T), bool))
    me.update(calc_edges=True)
    a = me.attributes.new("_sway", "FLOAT", "POINT")
    a.data.foreach_set("value", S.astype(np.float32))
    return bpy.data.objects.new(name, me)


ground = [p for p in got if p[0] == "loading__island"]
rest = [p for p in got if p[0] != "loading__island"]
lawn = build("OUT_lawn", ground, lambda v: v)
# the lawn's corners are 0.6 m apart: finer near the window, where the trees' shadows are read
import bmesh  # noqa: E402

for _ in range(6):
    bm = bmesh.new()
    bm.from_mesh(lawn.data)
    near = [e for e in bm.edges if e.calc_length() > 0.12 + 0.035 * math.hypot((e.verts[0].co.x + e.verts[1].co.x) / 2, (e.verts[0].co.y + e.verts[1].co.y) / 2 - 2.7)]
    if not near:
        bm.free()
        break
    bmesh.ops.subdivide_edges(bm, edges=near, cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(lawn.data)
    bm.free()
green = build("OUT_green", [p for p in rest if "tree" not in p[0]], lambda v: v)
trees = build("OUT_trees", [p for p in rest if "tree" in p[0]], lambda v: v)
if trees:  # (their blossom is round: a quarter of its faces draws the same shape)
    room_col = bpy.data.scenes["Room"].collection
    room_col.objects.link(trees)
    d = trees.modifiers.new("thin", "DECIMATE")
    d.ratio = 0.28
    bpy.context.view_layer.update()
    small_me = bpy.data.meshes.new_from_object(trees.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    room_col.objects.unlink(trees)
    trees = bpy.data.objects.new("OUT_trees", small_me)
shade = build("OUT_shade", [p for p in rest if "tree" in p[0] or "step" in p[0]], lambda v: ~v)  # what no one sees, only its shadow
log("TRIS lawn", len(lawn.data.polygons), "green", len(green.data.polygons), "trees", len(trees.data.polygons) if trees else 0, "shade", len(shade.data.polygons) if shade else 0)
if "--count" in ARGS:
    sys.exit(0)

# ---------------------------------------------------------------- a scene to light them in
room = bpy.data.scenes["Room"]
sc = bpy.data.scenes.new("OUT3D")
for c in ("LIGHT_lamplit", "LIGHT_daylight", "LIGHT_blockers", "GLB_room-shell", "ROOM_enclosure"):
    sc.collection.children.link(bpy.data.collections[c])
sc.world = bpy.data.worlds["WORLD_house2d"]
sc.render.engine = "CYCLES"
br_src = bpy.context.preferences.addons["cycles"].preferences
br_src.compute_device_type = "METAL"
br_src.get_devices()
for d in br_src.devices:
    d.use = True
sc.cycles.device = "GPU"
sc.cycles.use_denoising = False
receivers = bpy.data.collections["LIGHT_receivers_outside"]
for o in (lawn, green, trees, shade):
    if o:
        sc.collection.objects.link(o)
        receivers.objects.link(o)
win = bpy.context.window_manager.windows[0]
win.scene = sc
vl = sc.view_layers[0]
vl.update()


def shell():
    """The sea and the sky, seen all round from the room's own view, on a far shell."""
    sea = bpy.data.collections["LOADING_sea"]
    e = bpy.data.objects.new("OUT_sea", None)
    e.instance_type, e.instance_collection = "COLLECTION", sea
    e.matrix_world = view.matrix_world
    sc.collection.objects.link(e)
    receivers.objects.link(e)
    cam = bpy.data.cameras.new("OUT_pano")
    cam.type, cam.panorama_type, cam.clip_end = "PANO", "EQUIRECTANGULAR", 1e5
    co = bpy.data.objects.new("OUT_pano", cam)
    co.matrix_world = __import__("mathutils").Matrix.Translation(Vector((-3, 2.7, 1.6))) @ __import__("mathutils").Euler((math.pi / 2, 0, 0)).to_matrix().to_4x4()
    sc.collection.objects.link(co)
    sc.camera = co
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = 1024, 512, 100
    r.image_settings.file_format, r.image_settings.color_depth = "OPEN_EXR", "32"
    hidden = [o for o in sc.objects if o not in (e, co) and o.type != "LIGHT" and not o.hide_render]
    for o in hidden:
        o.hide_render = True
    sc.cycles.samples, sc.cycles.use_denoising = 64, True
    pics = {}
    for mood in ("lamplit", "daylight"):
        set_mood(sc, mood)  # noqa: F821
        for o in hidden:
            o.hide_render = True
        r.filepath = os.path.join(bpy.app.tempdir, f"pano_{mood}.exr")
        bpy.ops.render.render(write_still=True, scene=sc.name)
        import OpenImageIO as oiio
        a = oiio.ImageBuf(r.filepath).get_pixels(oiio.FLOAT)[..., :3]
        pics[mood] = a * 2.0 ** EXPOSURE[mood]  # noqa: F821
        log("PANO", mood, a.shape, float(a.mean()))
    for o in hidden:
        o.hide_render = False
    # (facing +y: the middle of the picture; azimuth grows to the right, +x)
    az = np.radians(np.linspace(-178, 25, 60))
    el = np.radians(np.concatenate([np.linspace(-12, -1.5, 8), np.linspace(-1.0, 1.0, 17), np.linspace(1.5, 75, 22)]))
    A, B = np.meshgrid(az, el, indexing="ij")
    P = np.stack([np.sin(A) * np.cos(B), np.cos(A) * np.cos(B), np.sin(B)], -1).reshape(-1, 3)
    n = len(el)
    F = [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(len(az) - 1) for j in range(n - 1)]
    me = bpy.data.meshes.new("OUT_far")
    me.from_pydata((P * SHELL_R + np.array([-3, 2.7, 1.6])).tolist(), [], F)
    u, v = ((A / (2 * math.pi) + 0.5) % 1.0 * 1023).ravel(), ((0.5 - B / math.pi) * 511).ravel()
    for mood, key in (("lamplit", "_lamp"), ("daylight", "_day")):
        a = me.attributes.new(key, "FLOAT_VECTOR", "POINT")
        x0, y0 = np.floor(u).astype(int), np.floor(v).astype(int)
        fx, fy = (u - x0)[:, None], (v - y0)[:, None]
        p = pics[mood]
        x1, y1 = np.minimum(x0 + 1, 1023), np.minimum(y0 + 1, 511)
        c = (p[y0, x0] * (1 - fx) + p[y0, x1] * fx) * (1 - fy) + (p[y1, x0] * (1 - fx) + p[y1, x1] * fx) * fy
        a.data.foreach_set("vector", enc(c, key).ravel())
    me.attributes.new("_sway", "FLOAT", "POINT")
    for o in (e, co):
        bpy.data.objects.remove(o)
    return bpy.data.objects.new("OUT_far", me)


def enc(c, key):
    return np.sqrt(np.clip(c / PEAK[key], 0, 1)).astype(np.float32)


far = shell()
# ---------------------------------------------------------------- the light, into the corners
sc.cycles.samples = SAMPLES
sc.render.bake.target = "VERTEX_COLORS"
sc.cycles.use_denoising = False
for mood, key in (("lamplit", "_lamp"), ("daylight", "_day")):
    set_mood(sc, mood)  # noqa: F821
    for o in filter(None, (lawn, green, trees)):
        t0 = time.time()
        me = o.data
        at = me.color_attributes.get("BAKE") or me.color_attributes.new("BAKE", "FLOAT_COLOR", "POINT")
        me.color_attributes.active_color = at
        for x in vl.objects:
            x.select_set(x == o, view_layer=vl)
        vl.objects.active = o
        with bpy.context.temp_override(window=win, scene=sc, view_layer=vl, active_object=o, object=o, selected_objects=[o], selected_editable_objects=[o]):
            bpy.ops.object.bake(type="COMBINED", target="VERTEX_COLORS", use_clear=True)
        c = np.empty(len(me.vertices) * 4, np.float32)
        me.color_attributes["BAKE"].data.foreach_get("color", c)
        c = np.nan_to_num(c.reshape(-1, 4)[:, :3]) * 2.0 ** EXPOSURE[mood]  # noqa: F821
        a = me.attributes.get(key) or me.attributes.new(key, "FLOAT_VECTOR", "POINT")
        a.data.foreach_set("vector", enc(c, key).ravel())
        log(f"BAKED {o.name} {mood}: mean {c.mean(0).round(3)}, 99% {np.percentile(c, 99):.2f}, {time.time() - t0:.0f}s")
set_mood(sc, "lamplit")  # noqa: F821

# ---------------------------------------------------------------- one set of corners, for --export
got = dict(co=[], tri=[], _sway=[], _lamp=[], _day=[])
base = 0
for o in filter(None, (lawn, green, trees, far)):
    me = o.data
    me.calc_loop_triangles()
    n = len(me.vertices)
    for key, size in (("co", 3), ("_sway", 1), ("_lamp", 3), ("_day", 3)):
        a = np.empty(n * size, np.float32)
        if key == "co":
            me.vertices.foreach_get("co", a)
        else:
            me.attributes[key].data.foreach_get("value" if size == 1 else "vector", a)
        got[key].append(a.reshape(n, size) if size == 3 else a)
    t = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get("vertices", t)
    got["tri"].append(t.reshape(-1, 3) + base)
    base += n
np.savez(DATA, **{k: np.concatenate(v) for k, v in got.items()})
log("ISLAND", base, "corners", sum(len(t) for t in got["tri"]), "faces")
