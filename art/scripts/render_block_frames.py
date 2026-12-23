"""The building blocks up close for the flat house, with their moving parts (Step 5, #80, #100).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
        --python art/scripts/render_block_frames.py -- --mood lamplit [--samples 64] [--sheet DIR]

A block held up in front of the visitor in the room's own light, alone on a clear ground: what the 3D room does with the
real one (src/room3d/block-show.ts, with the same middles and turns). Every picture is a square VIEW metres wide
(src/house/block-intro.ts has the same numbers). Writes art/exports/house2d/raw/blocks/<mood>/<block>_<frame>.png.
--sheet: small and quick, for a look. --critter: PomodoroCritter's critter on its block instead, each pose where it belongs:
the block alone, both, and the critter alone cut by the block (scripts/compose-blocks.ts takes its shadow from the first two);
prints what src/house/critter.ts needs to put them back. Reads scene.blend and never saves it.
"""
import math
import os
import sys
import time

import bpy
from mathutils import Euler, Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1:]
arg = lambda n, d=None: argv[argv.index(n) + 1] if n in argv else d
MOOD, SAMPLES, SHEET = arg("--mood", "lamplit"), int(arg("--samples", "64")), arg("--sheet")
OUT = SHEET or f"/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/blocks/{MOOD}"
os.makedirs(OUT, exist_ok=True)
D, C = bpy.data.objects, bpy.data.collections
sc = bpy.data.scenes["House2D"]
bpy.context.window.scene = sc
# the mood, as render_2d.py does it (build_lighting.py's set_mood: the lights, the world, the exposure)
_src = open("/Users/eldigardonaz/Portfolio-Forge/art/scripts/build_lighting.py").read()
exec(_src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', ""))
set_mood(sc, MOOD)  # noqa: F821
SPOT = Vector((1.5, -0.1, 0.95))
SLOPE = Vector((0, 1, 1)).normalized()
# view (m), middle's height, down, right, which way its front is; its frames
BLOCKS = {
    "block_golazo26": (0.16, 0.0435, 24, 14, 0, {"rest": {}}),
    "block_vault": (0.215, 0.022, 20, 12, 0, {"rest": {}, "dial_1": {"dial": 30}, "dial_2": {"dial": 60}, "door_1": {"door": 28}, "door_2": {"door": 72}, "door_3": {"door": 112}}),
    "block_floodnet-jamaica": (0.26, 0.043, 14, 14, -90, {"rest": {}, **{f"tide_{i + 1}": {"tide": (i + 0.5) / 5 * 2 * math.pi} for i in range(5)}}),
    "block_pomodorocritter": (0.165, 0.0435, 14, 14, 90, {"rest": {}, "wound_1": {"wound": 20}, "wound_2": {"wound": 40}, "wound_3": {"wound": 60}}),
}
# what moves in all of its frames but the first (left, top, right, bottom of the picture): those are only that part
# (src/house/block-intro.ts, PART, has the same). The waves move all along it, so theirs are whole
PART = {"block_vault": (0.15, 0.44, 0.46, 0.74), "block_pomodorocritter": (0.35, 0.36, 0.63, 0.66)}
WAVES = ("wave_back", "wave_end_a", "wave_end_b", "wave_front", "wave_front_low")
SWELL = 0.55  # the pictures' tide, between the intro's and the quiet one after it
bpy.context.view_layer.update()
for o in sc.objects:  # the room still lights it, unseen
    o.visible_camera = False
inside = D["blockintro__vault_inside"]
sc.collection.objects.link(inside)
kids, local = {}, {}
for b in BLOCKS:
    inv = D[b].matrix_world.inverted()
    kids[b] = [o for o in D[b].children_recursive if o.name in sc.objects and not o.name.endswith(("__cutter", "__rt"))]
    if b == "block_vault":
        kids[b].append(inside)
    for o in kids[b]:
        local[o.name] = Matrix() if o is inside else inv @ o.matrix_world
cam = D.new("block_cam", bpy.data.cameras.new("block_cam"))
sc.collection.objects.link(cam)
cam.data.sensor_fit, cam.data.angle, cam.data.clip_start = "VERTICAL", math.radians(22), 0.02
cam.rotation_euler = (math.pi / 2, 0, 0)
sc.camera = cam
r = sc.render
r.engine = "CYCLES"
sc.cycles.samples, sc.cycles.use_denoising = SAMPLES, True
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "METAL"
sc.cycles.device = "GPU"
r.resolution_x = r.resolution_y = 900
r.resolution_percentage = 40 if SHEET else 100
r.use_border = r.use_crop_to_border = False
r.film_transparent, r.use_persistent_data = True, True
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "8"
about = lambda p, axis, deg: Matrix.Translation(p) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-Vector(p))
t0 = time.time()
if "--critter" in argv:
    import json

    from bpy_extras.object_utils import world_to_camera_view

    b, K, BOX = "block_pomodorocritter", 1.6, 368  # a wider picture of the same place, 800 px to VIEW; a pose is BOX px of it
    view, mid, down, right, front, _ = BLOCKS[b]
    cam.location = SPOT - Vector((0, view / 2 / math.tan(math.radians(11)), 0))
    cam.data.angle = 2 * math.atan(K * math.tan(math.radians(11)))
    r.resolution_x = r.resolution_y = N = 1280
    r.resolution_percentage = 100
    at = Matrix.Translation(SPOT) @ Euler((math.radians(down), 0, math.radians(right))).to_matrix().to_4x4() @ Matrix.Rotation(math.radians(front), 4, "Z") @ Matrix.Translation((0, 0, -mid))
    group = [D[b], *kids[b]]
    for o in group:
        o.visible_camera, o.parent = True, None
        o.matrix_world = at @ (local[o.name] if o.name in local else Matrix())
    H = math.sqrt(0.5)
    on = lambda d, n=0.0: Vector((0, -0.0437 + (d + n) * H, 0.0875 - (d - n) * H))  # d down its slope from the peak, n off it (m)
    BIG = 0.0175 / 0.040
    # pose: (down the slope, off it), leaning (clockwise), turned to its right
    WHERE = {
        "sleep": ((0.029, 0.0150), 40, 0), "yawn": ((0.028, 0.0160), 24, 0), "jolt": ((0.027, 0.026), -6, 0), "glow": ((0.027, 0.0165), 0, 0),
        "slide_0": ((0.100, 0.0160), -30, 0), "slide_1": ((0.100, 0.0160), -40, 0),
        "hang_0": (None, 0, 0), "hang_1": (None, 6, 0), "climb_0": ((0.100, 0.0165), 4, 54), "climb_1": ((0.100, 0.0165), 12, 54),
    }
    px = lambda p: (lambda c: (c.x * N, (1 - c.y) * N))(world_to_camera_view(sc, cam, at @ p))
    said, pick = {}, arg("--only")
    bpy.context.view_layer.update()
    r.use_border = r.use_crop_to_border = True
    for name, (spot, lean, turn) in WHERE.items():
        if pick and name not in pick.split(","):
            continue
        c = on(*spot) if spot else Vector((0, 0.0437 + 0.0150, -0.0205))
        o = D[f"blockintro__on_{name}"]
        sc.collection.objects.link(o)
        o.matrix_world = at @ Matrix.Translation(c) @ Matrix.Rotation(math.radians(-90), 4, "Z") @ Matrix.Rotation(math.radians(lean), 4, "Y") @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Scale(BIG, 4)
        x, y = (round(v) - BOX // 2 for v in px(c))
        said[name] = [x, y]
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x + 0.02) / N, (x + BOX + 0.02) / N, (N - y - BOX + 0.02) / N, (N - y + 0.02) / N
        for what in ("both",) if SHEET else ("both", "alone", "block"):
            o.hide_render = what == "block"
            for q in group:
                q.is_holdout = what == "alone"
            r.filepath = f"{OUT}/critter/{name}_{what}.png"
            bpy.ops.render.render(write_still=True, scene=sc.name)
        sc.collection.objects.unlink(o)
        print("DONE", MOOD, name, f"{time.time() - t0:.0f}s", flush=True)
    a, z = px(on(0)), px(on(0.1))
    print("CRITTER", json.dumps({"box": said, "slope100mm": [round(z[0] - a[0], 1), round(z[1] - a[1], 1)], "n": N, "view": N / K}), flush=True)
    sys.exit(0)
for b, (view, mid, down, right, front, frames) in BLOCKS.items():
    cam.location = SPOT - Vector((0, view / 2 / math.tan(math.radians(11)), 0))
    at = Matrix.Translation(SPOT) @ Euler((math.radians(down), 0, math.radians(right))).to_matrix().to_4x4() @ Matrix.Rotation(math.radians(front), 4, "Z") @ Matrix.Translation((0, 0, -mid))
    group = [D[b], *kids[b]]
    for o in group:
        o.visible_camera = True
    for name, how in frames.items():
        if SHEET and name not in ("rest", "door_3", "door_1", "tide_2", "wound_3"):
            continue
        D[b].matrix_world = at
        for o in kids[b]:
            part, move = o.name.split("__")[-1], Matrix()
            if "dial" in how and part == "inlay_dial":
                move = about(local[o.name].translation, Vector((0, 1, 0)), how["dial"])
            if "door" in how and part in ("inlay_dial", "inlay_door"):
                move = about((-0.0615, -0.0436, 0.022), "Z", -how["door"])
            if "wound" in how and part in ("inlay_dial", "inlay_leaf"):
                move = about(local[f"{b}__inlay_dial"].translation, SLOPE, how["wound"])
            if "tide" in how:
                i = next(i for i, w in enumerate(WAVES) if part in (w, f"{w}_foam"))
                move = Matrix.Translation((0, 0, 0.011 * SWELL * math.sin(how["tide"] + i * 1.25)))
            o.parent = None
            o.matrix_world = at @ move @ local[o.name]
            if o is inside:
                o.hide_render = "door" not in how
        rect = None if SHEET or name == "rest" else PART.get(b)
        r.use_border = r.use_crop_to_border = rect is not None
        if rect:
            r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = rect[0], rect[2], 1 - rect[3], 1 - rect[1]
        r.filepath = f"{OUT}/{b}_{name}.png"
        bpy.ops.render.render(write_still=True, scene=sc.name)
        print("DONE", MOOD, b, name, f"{time.time() - t0:.0f}s", flush=True)
    for o in group:
        o.hide_render = True
print("BLOCKS DONE", MOOD, flush=True)
