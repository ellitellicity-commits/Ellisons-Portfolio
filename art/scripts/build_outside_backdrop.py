"""
Step 4 (#44): what the 3D room shows through its door and window (owner 2026-12-15: option A,
"a painted backdrop").

The 2D house sees the real island outside (build_outside_view.py: the Loading scene's island, path,
grass, trees and sea, instanced in ROOM_outside). That is far too heavy for the browser, so the 3D
room gets the same view painted onto two backdrops, one behind the door and one behind the window:

- Each backdrop is a flat grid 0.6 m outside the left wall (beyond the open door leaf), sized to
  cover every ray from the 3D camera's viewpoints through its opening.
- The island is rendered once per mood from the 3D camera (Cycles, the 2D renders' settings; the
  walls still block the lamps but the camera sees through them), cropped to each backdrop.
- Each grid vertex's UV is its position in that render (a camera projection), so from the camera
  the backdrop shows exactly the rendered view. The camera only turns (+-2 degrees) about its own
  position, which keeps the projection exact; the small glide toward a clicked object shifts it a
  little, and the door and window sit at the edge of the view.
- The backdrops are unlit (pf_unlit): the room's lights never touch them; the mood swaps the image.

Output:
  Room3D / RT_outside: OUTSIDE_door, OUTSIDE_window (grids, UV = render position)
  art/exports/room3d/raw/outside.glb (the grids, no textures)
  art/textures/bake/outside_<door|window>_<mood>.png (the renders; optimize-glb.ts makes the KTX2)

Run headless:  Blender -b scene.blend --scene Room --python art/scripts/build_outside_backdrop.py -- [--samples 128] [--save]
"""
import json
import os
import sys

import bpy
import bmesh
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


SAMPLES = int(arg("--samples", "128"))
SAVE = "--save" in ARGS
REPO = os.path.dirname(bpy.data.filepath)
BAKE_DIR = os.path.join(REPO, "art", "textures", "bake")
RAW = os.path.join(REPO, "art", "exports", "room3d", "raw")
FULL = (3200, 2000)          # the camera's whole frame at 2x the 1600 x 1000 preview
WALL_X = -0.1                # outer face of the left wall
BACK_X = -0.6                # the backdrops: beyond the open door leaf (x >= -0.38)
GRID = 16
MARGIN = 0.15                # m added around what the viewpoints can see
# the openings (inner face of the wall, x = 0): y and z ranges (build_room_enclosure / door / window)
OPENINGS = {
    "door": ((0.35, 1.20), (0.00, 2.05)),
    "window": ((2.25, 3.15), (0.95, 2.05)),
}
MOODS = ("lamplit", "daylight")

# set_mood from build_lighting.py, as the 2D renders and the lightmaps use it
_src = open(os.path.join(REPO, "art", "scripts", "build_lighting.py")).read()
_src = _src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', "")
exec(_src)  # noqa: S102  defines set_mood, EXPOSURE


def log(*a):
    print(*a, flush=True)


def world(o):
    return world(o.parent) @ o.matrix_parent_inverse @ o.matrix_basis if o.parent else o.matrix_basis.copy()


cam = bpy.data.objects["CAM_house2d_desktop"]
cam_m = world(cam)
cam_pos = cam_m.translation.copy()
eyes = [cam_pos + Vector((dx, 0.0, dz)) for dx in (-0.15, 0.0, 0.15) for dz in (-0.1, 0.0, 0.1)]

# ---- a scene with only the outside, lit as in the 2D renders
room = bpy.data.scenes["Room"]
sc = bpy.data.scenes.get("OUTSIDE_render") or bpy.data.scenes.new("OUTSIDE_render")
for c in list(sc.collection.children):
    sc.collection.children.unlink(c)
for o in list(sc.collection.objects):
    sc.collection.objects.unlink(o)
for c in ("ROOM_outside", "LIGHT_lamplit", "LIGHT_daylight", "LIGHT_blockers", "GLB_room-shell", "ROOM_enclosure"):
    sc.collection.children.link(bpy.data.collections[c])
# the walls and the door still block the lamps and cast their shadows outside, as in the 2D renders,
# but the camera looks straight through them (restored before any save)
HIDDEN = [o for c in ("GLB_room-shell", "ROOM_enclosure") for o in bpy.data.collections[c].all_objects
          if o.visible_camera]
for o in HIDDEN:
    o.visible_camera = False
probe = bpy.data.objects.new("OUTSIDE_cam", cam.data)  # the camera, unparented, at its real place
probe.matrix_world = cam_m
sc.collection.objects.link(probe)
sc.camera = probe
sc.world = room.world
sc.render.engine = "CYCLES"
sc.cycles.device = "GPU"
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = FULL
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGB"
win = bpy.context.window_manager.windows[0]
win.scene = sc
bpy.context.view_layer.update()

# ---- the backdrops: cover every ray from the viewpoints through each opening
col = bpy.data.collections.get("RT_outside")
if col:
    for o in list(col.objects):
        me = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
else:
    col = bpy.data.collections.new("RT_outside")
    bpy.data.scenes["Room3D"].collection.children.link(col)

backdrops = {}
for name, ((y0, y1), (z0, z1)) in OPENINGS.items():
    ys, zs = [], []
    for e in eyes:
        for y in (y0, y1):
            for z in (z0, z1):
                d = Vector((0.0, y, z)) - e
                t = (BACK_X - e.x) / d.x
                p = e + d * t
                ys.append(p.y)
                zs.append(p.z)
    # no floor on zlo: the camera looks down through the door, so the rays past its sill reach the
    # backdrop well below the ground (the doorstep they cross is in the render). Clamped at -0.05 m
    # (until 2026-12-16), the bottom of the doorway showed the void, where the 2D renders show the step.
    ylo, yhi, zlo, zhi = min(ys) - MARGIN, max(ys) + MARGIN, min(zs) - MARGIN, max(zs) + MARGIN
    # the grid, and where each vertex lands in the camera's frame
    me = bpy.data.meshes.new(f"OUTSIDE_{name}")
    bm = bmesh.new()
    vs = [[bm.verts.new((BACK_X, ylo + (yhi - ylo) * i / GRID, zlo + (zhi - zlo) * j / GRID))
           for j in range(GRID + 1)] for i in range(GRID + 1)]
    for i in range(GRID):
        for j in range(GRID):
            # faces look into the room (+x)
            bm.faces.new((vs[i][j], vs[i][j + 1], vs[i + 1][j + 1], vs[i + 1][j]))
    bm.normal_update()
    for f in bm.faces:
        if f.normal.x < 0:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    ndc = [world_to_camera_view(sc, probe, v.co) for v in me.vertices]
    fx0, fx1 = max(0.0, min(c.x for c in ndc)), min(1.0, max(c.x for c in ndc))
    fy0, fy1 = max(0.0, min(c.y for c in ndc)), min(1.0, max(c.y for c in ndc))
    uv = me.uv_layers.new(name="UV_atlas")
    for loop in me.loops:
        c = ndc[loop.vertex_index]
        uv.data[loop.index].uv = ((c.x - fx0) / (fx1 - fx0), (c.y - fy0) / (fy1 - fy0))
    o = bpy.data.objects.new(f"OUTSIDE_{name}", me)
    o["pf_unlit"] = True
    o["pf_backdrop"] = name
    col.objects.link(o)
    backdrops[name] = dict(obj=o, frame=(fx0, fx1, fy0, fy1),
                           size=(round(FULL[0] * (fx1 - fx0)), round(FULL[1] * (fy1 - fy0))))
    log(f"BACKDROP {name}: y {ylo:.2f}..{yhi:.2f}, z {zlo:.2f}..{zhi:.2f}, "
        f"frame x {fx0:.3f}..{fx1:.3f} y {fy0:.3f}..{fy1:.3f}, {backdrops[name]['size']} px")

# ---- render each backdrop's part of the frame, per mood
r = sc.render
r.use_border, r.use_crop_to_border = True, True
os.makedirs(BAKE_DIR, exist_ok=True)
for mood in MOODS:
    set_mood(sc, mood)  # noqa: F821
    for name, b in backdrops.items():
        fx0, fx1, fy0, fy1 = b["frame"]
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = fx0, fx1, fy0, fy1
        r.filepath = os.path.join(BAKE_DIR, f"outside_{name}_{mood}.png")
        with bpy.context.temp_override(window=win, scene=sc):
            bpy.ops.render.render(write_still=True)
        log(f"RENDERED {r.filepath}")
set_mood(sc, "lamplit")  # noqa: F821

# ---- outside.glb: the two grids (the images go beside it, per mood)
os.makedirs(RAW, exist_ok=True)
vl = sc.view_layers[0]
exp = []
for b in backdrops.values():
    c = b["obj"].copy()
    c.data = b["obj"].data.copy()
    c.name = b["obj"].name
    sc.collection.objects.link(c)
    exp.append(c)
vl.update()
for o in vl.objects:
    o.select_set(o in exp, view_layer=vl)
vl.objects.active = exp[0]
path = os.path.join(RAW, "outside.glb")
with bpy.context.temp_override(window=win, selected_objects=exp, active_object=exp[0]):
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_extras=True,
                              export_cameras=False, export_lights=False, export_yup=True, export_apply=True,
                              export_texcoords=True, export_normals=True, export_materials="NONE",
                              export_animations=False)
for c in exp:
    me = c.data
    bpy.data.objects.remove(c)
    bpy.data.meshes.remove(me)
json.dump({n: dict(images={m: f"outside_{n}_{m}" for m in MOODS}, size_px=b["size"]) for n, b in backdrops.items()},
          open(os.path.join(BAKE_DIR, "outside.json"), "w"), indent=1)
log(f"EXPORTED outside: {len(backdrops)} backdrops -> {path}")

for o in HIDDEN:
    o.visible_camera = True
win.scene = room
bpy.data.objects.remove(probe)
bpy.data.scenes.remove(sc)
if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    log("SAVED", bpy.data.filepath)
