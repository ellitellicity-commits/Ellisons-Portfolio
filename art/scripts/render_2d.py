"""Renders the 2D house layers (ASSETS.md, "Render passes for the 2D art"). Step 3, #41.

Run headless, never in the live session (it changes visibility and poses while it works):

  /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D \
      --python art/scripts/render_2d.py -- --artboard phone --mood lamplit [--samples 256] \
      [--only toybox,mailbox] [--skip-plate] [--reference]

For one artboard (desktop | phone) and one mood (lamplit | daylight) it writes, into
art/exports/house2d/raw/<artboard>/<mood>/ (gitignored, 16-bit PNG, display-referred, AgX):

- plate.png      the room with every clickable object and toy removed (full frame)
- <layer>__W.png the plate's scene plus that layer's objects in that state, cropped to the
                 layer's region (object plus room for its shadow)
- <layer>__C.png the layer's own coverage in the same region: film transparent, every other
                 object a holdout, glass and the outside hidden (fixes the leak seen in #33)
- mask__<id>.png coverage only, for a smaller button inside a layer (nameplate, trophies,
                 folders, stickers): the CSS hover outline and the hit shape
- reference.png  (with --reference) the full default view in one render, to check that the
                 stacked layers rebuild it
- manifest.json  every layer and mask: pixel rect, camera depth (z-order), group, state

scripts/compose-house2d.ts then turns W, C and the plate into layers with alpha:
alpha = C + (1 - C) * shadow, shadow = 1 - W / plate (the with/without difference from the
phone test, #33), so a layer over the plate gives back W.
"""
import json
import math
import os
import sys
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Quaternion, Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
H2D = bpy.data.scenes["House2D"]
# Headless, only the active scene is evaluated, so open the file on this one: --scene House2D.
assert bpy.context.scene == H2D, "run with: blender -b scene.blend --scene House2D --python ..."

# ------------------------------------------------------------------ arguments
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    flag = f"--{name}"
    if flag in argv:
        i = argv.index(flag)
        if i + 1 < len(argv) and not argv[i + 1].startswith("--"):
            return argv[i + 1]
        return True
    return default


ARTBOARD = arg("artboard", "phone")
MOOD = arg("mood", "lamplit")
SAMPLES = int(arg("samples", 128))  # as the approved in-room previews (#41)
ONLY = set(arg("only", "").split(",")) - {""}
SKIP_PLATE = bool(arg("skip-plate", False))
REFERENCE = bool(arg("reference", False))
# --from <layer id>: resume a set that stopped part way, from that layer on (then every mask)
FROM = arg("from", None)
MIN_PX = 8  # a region narrower or shorter than this is out of frame (Cycles refuses it)
assert ARTBOARD in ("desktop", "phone") and MOOD in ("lamplit", "daylight")
OUT = f"{arg('out', f'{REPO}/art/exports/house2d/raw')}/{ARTBOARD}/{MOOD}"
os.makedirs(OUT, exist_ok=True)

# ------------------------------------------------------------------ mood (build_lighting.py's set_mood)
_src = open(f"{REPO}/art/scripts/build_lighting.py").read()
_src = _src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', "")
exec(_src)  # rebuilds the lighting (idempotent) and defines set_mood
set_mood(H2D, MOOD)  # noqa: F821

# ------------------------------------------------------------------ render settings
sc = H2D
cam = bpy.data.objects[f"CAM_house2d_{ARTBOARD}"]
sc.camera = cam
W_PX, H_PX = (int(v) for v in cam["render_size"])
sc.render.resolution_x, sc.render.resolution_y = W_PX, H_PX
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
sc.render.image_settings.color_depth = "16"
sc.cycles.seed = 7
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type != "CPU"  # the graphics card alone: the processor beside it made it no faster, and the Mac slow
    sc.cycles.device = "GPU"
    sc.render.use_persistent_data = True  # the room stays loaded from one picture to the next (2026-12-25)
except Exception as e:  # CPU is fine, only slower
    print("GPU not used:", e)

# ------------------------------------------------------------------ what is clickable
ALL = {o.name for o in sc.objects}


def subtree(name):
    o = bpy.data.objects[name]
    return [o, *o.children_recursive]


def members(roots, minus=()):
    out = set()
    for r in roots:
        out |= {o.name for o in subtree(r)}
    for m in minus:
        out -= {o.name for o in subtree(m)}
    return {n for n in out if n in ALL}


TOYS = ["block_golazo26", "block_vault", "block_floodnet-jamaica", "block_pomodorocritter",
        "flask_paper", "flask_ra", "controller", "photo_prints"]
GROUPS = {
    "toybox": members(["toybox"]),
    "mailbox": members(["mailbox"]),
    "folder_box": members(["folder_box"]),
    "trophy_shelf": members(["trophy_shelf"]),
    "papers_education": members(["papers_education"]),
    "papers_interests": members(["papers_interests"]),
    "desk_laptop": members(["desk_laptop"]),
    "bridge": members(["bridge"], minus=["bridge__engine"]),
    "engine": members(["bridge__engine"]),
    # the welcome note on the wall (#46; owner 2026-12-12): its own layer, so the page can lift it off
    # the wall when the note pops out (build_wall_note.py)
    "welcome_note": members(["wall_sign__welcome_note"]),
    # Step 6 (#125): the folder on the front door, the framed photo and the TV (build_keepsakes.py)
    **{k: members([k]) for k in ("door_folder", "photo_frame", "tv")},
    **{t: members([t]) for t in TOYS},
}
# the TV shows the island as it is outside: by night in the lamplit room, by day in daylight
bpy.data.objects["tv__screen"].data.materials[0] = bpy.data.materials["MAT_keep_screen_" + ("night" if MOOD == "lamplit" else "day")]
# The front door is shut and only a part of the room (owner, 2026-12-22, #101): it is in the plate, with no layer.
# #76: the engine runs on the track and through the tunnel hill, so its frames are rendered with the
# bridge in the scene (W) and the bridge held out of its coverage (C): the hill hides it in the tunnel
# and its shadow falls on the deck. Its with/without difference is then taken against plate__bridge.png
# (the plate plus the bridge at rest), not the bare plate (compose-house2d.ts: "base").
BASE = {"engine": "bridge"}
CLICKABLE = set().union(*GROUPS.values())
ORIG_HIDE = {n: bpy.data.objects[n].hide_render for n in ALL}
GLASS = {n for n in ALL if "glass" in n or "acrylic" in n}
OUTSIDE = {n for n in ALL if n.startswith("OUTSIDE_")}
# The view through the door and window is the loading island, linked in by build_outside_view.py.
# A loading-scene rebuild once dropped those links unnoticed (2026-12-13): never render without them.
_src = bpy.data.collections.get("OUTSIDE_view_src")
_missing = [n for n in ("LOADING_path", "LOADING_sea", "LOADING_trees_left", "LOADING_trees_right", "LOADING_foreground")
            if _src is None or n not in _src.children]
if _missing:
    raise SystemExit(f"the outside view is missing {_missing}: run art/scripts/build_outside_view.py first")

# ------------------------------------------------------------------ poses
def look_dir():
    return (cam.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()


def nla(track, frame):
    def apply():
        objs = [o for o in bpy.data.objects if o.animation_data and track in o.animation_data.nla_tracks]
        rest = {o.name: o.matrix_basis.copy() for o in objs}
        for o in objs:
            o.animation_data.nla_tracks[track].mute = False
        sc.frame_set(frame)

        def undo():
            # muting a track leaves its last pose in place, so put the rest pose back by hand
            for o in objs:
                o.animation_data.nla_tracks[track].mute = True
            sc.frame_set(1)
            for o in objs:
                o.matrix_basis = rest[o.name]
        return undo
    return apply


def rot(name, axis, deg, also=None):
    def apply():
        o = bpy.data.objects[name]
        old = o.rotation_euler.copy()
        o.rotation_euler["XYZ".index(axis)] += math.radians(deg)
        undo_also = also() if also else None

        def undo():
            o.rotation_euler = old
            if undo_also:
                undo_also()
        return undo
    return apply


def move_local(name, dz=0.0, also=None):
    def apply():
        o = bpy.data.objects[name]
        old = o.location.copy()
        o.location.z += dz
        undo_also = also() if also else None

        def undo():
            o.location = old
            if undo_also:
                undo_also()
        return undo
    return apply


def lift_turn(name, lift, deg):
    """Lift in world z and turn about world z, the way that faces the camera more."""
    def apply():
        o = bpy.data.objects[name]
        old = o.matrix_world.copy()
        piv = o.matrix_world.translation.copy()
        to_cam = (cam.matrix_world.translation - piv)
        to_cam.z = 0
        front = (o.matrix_world.to_3x3() @ Vector((0, -1, 0)))
        front.z = 0
        sign = 1 if front.cross(to_cam).z > 0 else -1
        r = Matrix.Translation(piv) @ Matrix.Rotation(math.radians(deg) * sign, 4, "Z") @ Matrix.Translation(-piv)
        o.matrix_world = Matrix.Translation((0, 0, lift)) @ r @ old

        def undo():
            o.matrix_world = old
        return undo
    return apply


def slide_toward_camera(name, dist):
    def apply():
        o = bpy.data.objects[name]
        old = o.matrix_world.copy()
        d = cam.matrix_world.translation - o.matrix_world.translation
        d.z = 0
        o.matrix_world = Matrix.Translation(d.normalized() * dist) @ old

        def undo():
            o.matrix_world = old
        return undo
    return apply


def lift_world(name, dz):
    def apply():
        o = bpy.data.objects[name]
        old = o.matrix_world.copy()
        o.matrix_world = Matrix.Translation((0, 0, dz)) @ old

        def undo():
            o.matrix_world = old
        return undo
    return apply


def all_of(*poses):
    """Several poses at once, undone in reverse."""
    def apply():
        undos = [p() for p in poses if p]

        def undo():
            for u in reversed(undos):
                u()
        return undo
    return apply


# Step 5, object 2 (#80): the building blocks' own motions as held frames, the house's choppy cartoon
# style (owner, 2026-12-12). src/room3d/blocks.ts does the same in the 3D room.
# The face each block shows when it is picked up (its own axes): the G, the vault door, the F, the P.
BLOCK_FACE = {"block_golazo26": (0, -1, 0), "block_vault": (0, -1, 0),
              "block_floodnet-jamaica": (1, 0, 0), "block_pomodorocritter": (-1, 0, 0)}
BLOCK_LIFT, BLOCK_TURN = 0.03, 15  # 3 cm up, at most 15 degrees toward the camera (DESIGN.md)


def present(name, k):
    """A clicked block, k of the way up: lifted, its face turned toward the camera."""
    def apply():
        o = bpy.data.objects[name]
        old = o.matrix_world.copy()
        piv = old.translation.copy()
        face = old.to_3x3() @ Vector(BLOCK_FACE[name])
        to_cam = cam.matrix_world.translation - piv
        a = math.atan2(to_cam.y, to_cam.x) - math.atan2(face.y, face.x)
        a = (a + math.pi) % (2 * math.pi) - math.pi
        a = max(-math.radians(BLOCK_TURN), min(math.radians(BLOCK_TURN), a)) * k
        r = Matrix.Translation(piv) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Translation(-piv)
        o.matrix_world = Matrix.Translation((0, 0, BLOCK_LIFT * k)) @ r @ old

        def undo():
            o.matrix_world = old
        return undo
    return apply


def turn_part(names, pivot, axis, deg):
    """Parts of a block turned about a line in the block's own space (pivot and axis)."""
    def apply():
        olds = [(bpy.data.objects[n], bpy.data.objects[n].matrix_basis.copy()) for n in names]
        r = Matrix.Translation(pivot) @ Matrix.Rotation(math.radians(deg), 4, Vector(axis)) @ Matrix.Translation(-Vector(pivot))
        for o, m in olds:
            inv = o.matrix_parent_inverse
            o.matrix_basis = inv.inverted() @ r @ inv @ m

        def undo():
            for o, m in olds:
                o.matrix_basis = m
        return undo
    return apply


def vault_door(deg):
    """The brass door, its dial and hinges, swung open on the hinge at its left edge."""
    return turn_part(["block_vault__inlay_door", "block_vault__inlay_dial", "block_vault__inlay_hinge_0", "block_vault__inlay_hinge_1"],
                     (-0.0615, -0.0436, 0), (0, 0, 1), -deg)


WAVES = ["front_low", "front", "end_a", "back", "end_b"]
TIDE_FRAMES, TIDE_MS = 6, 1100


def tide(i):
    """One swell passing through the five wave blocks, each a little behind the one before."""
    def apply():
        t = (i / (TIDE_FRAMES + 1)) * (TIDE_MS / 2 + 490) / TIDE_MS * 2 * math.pi
        olds = []
        for n, w in enumerate(WAVES):
            o = bpy.data.objects[f"block_floodnet-jamaica__wave_{w}"]
            olds.append((o, o.location.copy()))
            o.location.z += 0.013 * max(0.0, math.sin(min(math.pi, max(0.0, t - n * 0.7))))

        def undo():
            for o, loc in olds:
                o.location = loc
        return undo
    return apply


# Step 5, object 3 (#80): the crocheted flasks. src/room3d/flasks.ts does the same in the 3D room; the
# jiggle and the squash are the whole layer's, in the browser (src/house/flasks-motion.ts).
FLASK_LEAN, FLASK_FOOT = 9, 0.055  # degrees toward the camera; the base's radius, the edge it tips over


def eyes_shut(name):
    """The stitched eyes drawn down to two short stitches, about their own middle."""
    def apply():
        e = bpy.data.objects[f"{name}__eyes"]
        old = e.matrix_basis.copy()
        zs = [v.co.z for v in e.data.vertices]
        mid = Matrix.Translation((0, 0, (min(zs) + max(zs)) / 2))
        e.matrix_basis = old @ mid @ Matrix.Diagonal((1.12, 1, 0.2, 1)) @ mid.inverted()

        def undo():
            e.matrix_basis = old
        return undo
    return apply


def lean(name):
    """Tipped toward the camera over the near edge of its base."""
    def apply():
        o = bpy.data.objects[name]
        old = o.matrix_world.copy()
        d = cam.matrix_world.translation - old.translation
        d.z = 0
        d.normalize()
        piv = Matrix.Translation(old.translation + d * FLASK_FOOT)
        o.matrix_world = piv @ Matrix.Rotation(math.radians(FLASK_LEAN), 4, Vector((0, 0, 1)).cross(d)) @ piv.inverted() @ old

        def undo():
            o.matrix_world = old
        return undo
    return apply


# Step 5, object 4 (#80): the controller. src/room3d/controller.ts does the same in the 3D room; its
# shake is the whole layer's, in the browser (src/house/controller-motion.ts).
STICK_LEAN = 12  # degrees (DESIGN.md)


def light_on():
    """The status light lit."""
    em = next(n for n in bpy.data.materials["MAT_controller_light"].node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Emission Strength"]
    old = em.default_value
    em.default_value = 2.6

    def undo():
        em.default_value = old
    return undo


def sticks(k):
    """Both sticks leaning k eighths of a turn round from screen right: 2 is away from the camera, up."""
    def apply():
        right = cam.matrix_world.to_3x3() @ Vector((1, 0, 0))
        right = Vector((right.x, right.y, 0)).normalized()
        a = k * math.pi / 4
        d = right * math.cos(a) + Vector((-right.y, right.x, 0)) * math.sin(a)
        olds = []
        for side in "LR":
            o = bpy.data.objects[f"controller__stick_{side}"]
            old = o.matrix_world.copy()
            olds.append((o, old))
            piv = Matrix.Translation(old.translation)
            o.matrix_world = piv @ Matrix.Rotation(math.radians(STICK_LEAN), 4, Vector((0, 0, 1)).cross(d)) @ piv.inverted() @ old

        def undo():
            for o, old in olds:
                o.matrix_world = old
        return undo
    return apply


# Step 5, object 5 (#80): the photo prints. src/room3d/prints.ts does the same in the 3D room.
PRINT_TOP = ["photo_prints__print_thunderhacks-ii-1", "photo_prints__print_thunderhacks-ii-2"]  # the top two
FAN_MS, FAN_STAGGER, SHUFFLE = 420, 45, 0.008  # each of the top two slides 8 mm: a few pixels here


def prints_at(ms):
    """The prints fanning out of one squared-up stack into their places, this long after they began:
    the bottom one first. 0: the neat stack."""
    def apply():
        p = bpy.data.objects["photo_prints"]
        kids = sorted((k for k in p.children if "__print_" in k.name and k.name in ALL), key=lambda o: o.matrix_world.translation.z)
        assert len(kids) == 5, [k.name for k in kids]
        olds = [(k, k.matrix_world.copy()) for k in kids]
        for rank, (k, old) in enumerate(olds):
            t = max(0.0, min(1.0, (ms - rank * FAN_STAGGER) / (FAN_MS - (len(kids) - 1) * FAN_STAGGER)))
            e = t * t * (3 - 2 * t)
            loc, q, sc_ = (p.matrix_world.inverted() @ old).decompose()
            loc.x, loc.y = loc.x * (0.1 + 0.9 * e), loc.y * (0.1 + 0.9 * e)
            q = Quaternion().slerp(q, 0.2 + 0.8 * e)
            k.matrix_world = p.matrix_world @ Matrix.LocRotScale(loc, q, sc_)

        def undo():
            for k, m in olds:
                k.matrix_world = m
        return undo
    return apply


def shuffled(k):
    """The top two prints slid past each other across the picture, k of the way out."""
    def apply():
        right = cam.matrix_world.to_3x3() @ Vector((1, 0, 0))
        right = Vector((right.x, right.y, 0)).normalized()
        olds = []
        for name, way in zip(PRINT_TOP, (1, -1)):
            o = bpy.data.objects[name]
            old = o.matrix_world.copy()
            olds.append((o, old))
            o.matrix_world = Matrix.Translation(right * SHUFFLE * k * way) @ old

        def undo():
            for o, old in olds:
                o.matrix_world = old
        return undo
    return apply


# (folder_04, this site's own, hangs on the front door instead: owner, 2026-12-23, #125, retire_forge_folder.py)
FOLDERS = ["folder_00_runonrise", *[f"folder_{i:02d}" for i in range(1, 12) if i != 4]]

# #76: one lap of the oval in 24 even steps (k = 24 is the parked engine again), the house's choppy
# held-frame style. Inside the tunnel the hill hides it (the coverage pass holds out the hill).
ENGINE_STEPS = 24


def engine_at(k):
    """The engine k/ENGINE_STEPS of the way round bridge__engine_path (a closed loop that starts
    where it is parked), facing along the track and tilted on the ramps."""
    def apply():
        e = bpy.data.objects["bridge__engine"]
        old = e.matrix_world.copy()
        c = bpy.data.objects["bridge__engine_path"]
        pts = []
        for p in c.data.splines[0].points:   # skip repeated points (the curve ends on a duplicate)
            w = c.matrix_world @ Vector(p.co[:3])
            if not pts or (w - pts[-1]).length > 1e-6:
                pts.append(w)
        seg = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]
        total = sum(seg)
        # where the parked engine's origin sits along the path
        here = old.translation
        best = min(range(len(pts)), key=lambda i: (pts[i] - here).length)
        start = sum(seg[:best])
        s = start + (total - start) * k / ENGINE_STEPS
        i, acc = 0, 0.0
        while i < len(seg) - 1 and acc + seg[i] < s:
            acc += seg[i]
            i += 1
        f = 0.0 if seg[i] == 0 else (s - acc) / seg[i]
        pos = pts[i].lerp(pts[i + 1], f)
        tangent = (pts[i + 1] - pts[i]).normalized()
        rot = tangent.to_track_quat("Y", "Z").to_matrix().to_4x4()   # local +y runs along the track
        e.matrix_world = Matrix.Translation(pos + (here - pts[best])) @ rot

        def undo():
            e.matrix_world = old
        return undo
    return apply


def top_sheet(prefix):
    sheets = [bpy.data.objects[n] for n in ALL if n.startswith(prefix)]
    return max(sheets, key=lambda o: max((o.matrix_world @ Vector(c)).z for c in o.bound_box)).name


# (group, state, pose). Rest first; every state is a whole-group render, swapped in CSS.
LAYERS = [
    ("toybox", "closed", None),
    ("toybox", "hover", nla("toybox_hover", 11)),     # lid lifts 2 degrees
    ("toybox", "open", nla("toybox_open", 16)),       # lid at 105 degrees
    # in-between lid frames for the 600 ms swing (a flat render cannot turn in perspective)
    *[("toybox", f"open_f{f:02d}", nla("toybox_open", f)) for f in (4, 8, 12)],
    ("mailbox", "closed", None),
    ("mailbox", "flap_open", rot("mailbox__flap", "X", -110)),
    ("mailbox", "letter_out", rot("mailbox__flap", "X", -110, also=move_local("mailbox__letter", dz=0.06))),  # placeholder 6 cm (#42)
    ("mailbox", "flag_up", rot("mailbox__flag", "X", -90)),
    ("folder_box", "rest", None),
    # placeholder: a folder rises 6 cm when chosen (#42)
    *[("folder_box", f"{f}_lifted", lift_world(f, 0.06)) for f in FOLDERS],
    ("trophy_shelf", "rest", None),
    *[("trophy_shelf", f"{t}_lifted", lift_turn(t, 0.01, 15))
      for t in ("trophy_1_cup", "trophy_2_bolt", "trophy_3_plaque", "trophy_4_medal")],
    ("papers_education", "rest", None),
    ("papers_education", "slid", slide_toward_camera(top_sheet("papers_education__sheets"), 0.03)),
    ("papers_interests", "rest", None),
    ("papers_interests", "slid", slide_toward_camera(top_sheet("papers_interests__sheet_"), 0.03)),
    ("desk_laptop", "rest", None),
    ("desk_laptop", "turned", lift_turn("desk_laptop", 0.0, 10)),
    ("bridge", "rest", None),
    ("engine", "parked", None),
    # the lap (#76): the engine at 23 points round the loop, then parked again
    *[("engine", f"path_{k:02d}", engine_at(k)) for k in range(1, ENGINE_STEPS)],
    ("welcome_note", "rest", None),
    ("door_folder", "rest", None),
    ("photo_frame", "rest", None),
    ("tv", "rest", None),
    *[(t, "rest", None) for t in TOYS],
    # the building blocks (Step 5, object 2): half way up and up, on a click; on hover, the flood
    # blocks' tide. The two dials turn only in the 3D room: at this size a turned vault dial changes
    # no pixel anyone could see, and the tomato's a few dozen (measured 2026-12-18)
    # the crocheted flasks (Step 5, object 3): a blink, and the lean toward the camera on keyboard focus
    *[(f, s, p(f)) for f in ("flask_paper", "flask_ra") for s, p in (("blink", eyes_shut), ("lean", lean))],
    ("block_golazo26", "lift", present("block_golazo26", 0.5)),
    ("block_golazo26", "lifted", present("block_golazo26", 1)),
    ("block_vault", "lift", all_of(vault_door(12), present("block_vault", 0.5))),
    ("block_vault", "lifted", all_of(vault_door(28), present("block_vault", 1))),
    *[("block_floodnet-jamaica", f"tide_{i}", tide(i)) for i in range(1, TIDE_FRAMES + 1)],
    ("block_floodnet-jamaica", "lift", present("block_floodnet-jamaica", 0.5)),
    ("block_floodnet-jamaica", "lifted", present("block_floodnet-jamaica", 1)),
    ("block_pomodorocritter", "lift", present("block_pomodorocritter", 0.5)),
    ("block_pomodorocritter", "lifted", present("block_pomodorocritter", 1)),
    # the controller (Step 5, object 4): the nearest face button pressed in, the status light lit, and
    # the sticks leaning eight ways (the light stays lit while it is pointed at)
    ("controller", "pressed", all_of(light_on, move_local("controller__button_south", dz=-0.004))),
    ("controller", "lit", light_on),
    *[("controller", f"stick_{k}", all_of(light_on, sticks(k))) for k in range(8)],
    # the photo prints (Step 5, object 5): one neat stack (out of the box, and while their gallery is
    # open), fanning out of it, and on hover the top two sliding past each other
    ("photo_prints", "stack", prints_at(0)),
    ("photo_prints", "fan_1", prints_at(150)),
    ("photo_prints", "fan_2", prints_at(270)),
    ("photo_prints", "shuffle_1", shuffled(0.5)),
    ("photo_prints", "shuffle_2", shuffled(1)),
]

# Coverage-only masks for buttons inside a layer: (mask id, group, state, roots)
MASKS = [
    *[(f"nameplate__{s}", "toybox", s, ["nameplate"]) for s in ("closed", "hover", "open")],
    *[(t, "trophy_shelf", "rest", [t]) for t in ("trophy_1_cup", "trophy_2_bolt", "trophy_3_plaque", "trophy_4_medal")],
    *[(f, "folder_box", "rest", [f]) for f in FOLDERS],
    *[(o.name.replace("desk_laptop__", ""), "desk_laptop", "rest", [o.name])
      for o in bpy.data.objects["desk_laptop"].children_recursive
      if o.name.startswith("desk_laptop__sticker_") and o.parent and not o.parent.name.startswith("desk_laptop__sticker_")],
]
POSES = {(g, s): p for g, s, p in LAYERS}

# ------------------------------------------------------------------ helpers
def set_visible(names_on):
    for n in ALL:
        o = bpy.data.objects[n]
        if n in CLICKABLE:
            o.hide_render = ORIG_HIDE[n] or n not in names_on
        else:
            o.hide_render = ORIG_HIDE[n]


def project_rect(names, margin, min_margin=0.0):
    """Pixel rect (x0, y0, x1, y1), top-left origin, of the objects' bounds, plus margin."""
    dg = bpy.context.evaluated_depsgraph_get()
    xs, ys, depth = [], [], []
    for n in names:
        o = bpy.data.objects[n]
        if o.hide_render or o.type not in {"MESH", "CURVE", "FONT"}:
            continue
        oe = o.evaluated_get(dg)
        for c in oe.bound_box:
            w = oe.matrix_world @ Vector(c)
            p = world_to_camera_view(sc, cam.evaluated_get(dg), w)
            if p.z <= 0:
                continue
            xs.append(p.x)
            ys.append(1 - p.y)
            depth.append(p.z)
    if not xs:
        return None, None
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    m = max(margin * max(x1 - x0, (y1 - y0) * H_PX / W_PX), min_margin)
    x0, x1 = max(0.0, x0 - m), min(1.0, x1 + m)
    y0, y1 = max(0.0, y0 - m * W_PX / H_PX), min(1.0, y1 + m * W_PX / H_PX)
    rect = (int(math.floor(x0 * W_PX)), int(math.floor(y0 * H_PX)), int(math.ceil(x1 * W_PX)), int(math.ceil(y1 * H_PX)))
    if rect[2] - rect[0] < MIN_PX or rect[3] - rect[1] < MIN_PX:
        return None, None  # e.g. the engine once it is out through the door
    return rect, sum(depth) / len(depth)


def render_region(path, rect, coverage=False):
    r = sc.render
    if rect is None:
        r.use_border = False
    else:
        x0, y0, x1, y1 = rect
        r.use_border, r.use_crop_to_border = True, True
        r.border_min_x, r.border_max_x = x0 / W_PX, x1 / W_PX
        r.border_min_y, r.border_max_y = (H_PX - y1) / H_PX, (H_PX - y0) / H_PX
    saved = (r.film_transparent, sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces)
    if coverage:
        r.film_transparent = True
        sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 32, False, 0
    else:
        r.film_transparent = False
        sc.cycles.samples, sc.cycles.use_denoising = SAMPLES, True
    r.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True, scene=sc.name)
    r.film_transparent, sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = saved
    print(f"RENDERED {os.path.basename(path)} {rect} {time.time() - t:.0f}s", flush=True)


def coverage(path, rect, own):
    """Alpha of `own` only: everything else in the plate's scene is a holdout."""
    holds = []
    for n in ALL:
        o = bpy.data.objects[n]
        if o.hide_render:
            continue
        if n in GLASS or n in OUTSIDE:
            o.hide_render = True
            holds.append((o, "hide"))
        elif n not in own:
            o.is_holdout = True
            holds.append((o, "hold"))
    render_region(path, rect, coverage=True)
    for o, kind in holds:
        if kind == "hide":
            o.hide_render = False
        else:
            o.is_holdout = False


# ------------------------------------------------------------------ run
manifest_path = f"{OUT}/manifest.json"
manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
manifest.update({"artboard": ARTBOARD, "mood": MOOD, "size": [W_PX, H_PX], "samples": SAMPLES})
manifest.setdefault("layers", {})
manifest.setdefault("masks", {})

if not SKIP_PLATE:
    set_visible(set())
    render_region(f"{OUT}/plate.png", None)
    for base in sorted(set(BASE.values())):
        set_visible(GROUPS[base])
        render_region(f"{OUT}/plate__{base}.png", None)

if REFERENCE:
    default = set().union(*(GROUPS[g] for g in ("toybox", "mailbox", "folder_box", "trophy_shelf",
                                                 "papers_education", "papers_interests", "desk_laptop",
                                                 "bridge", "engine", "door_folder", "photo_frame", "tv")))
    set_visible(default)
    render_region(f"{OUT}/reference.png", None)

resuming = FROM is not None
for group, state, pose in LAYERS:
    lid = f"{group}__{state}"
    if resuming:
        if lid != FROM:
            continue
        resuming = False
    if ONLY and group not in ONLY and lid not in ONLY:
        continue
    undo = pose() if pose else None
    set_visible(GROUPS[group] | (GROUPS[BASE[group]] if group in BASE else set()))
    # shadows of small objects reach far (the mailbox's ran past a 0.3 margin in the pilot), so
    # the region is at least 6% of the frame width around the object
    rect, depth = project_rect(GROUPS[group], margin=0.5, min_margin=0.06)
    if rect is None:
        print("SKIP (not in frame)", lid)
    else:
        render_region(f"{OUT}/{lid}__W.png", rect)
        coverage(f"{OUT}/{lid}__C.png", rect, GROUPS[group])
        manifest["layers"][lid] = {"group": group, "state": state, "rect": rect, "depth": depth,
                                   "kind": "layer",
                                   **({"base": f"plate__{BASE[group]}"} if group in BASE else {})}
    if undo:
        undo()
    json.dump(manifest, open(manifest_path, "w"), indent=1)

for mid, group, state, roots in MASKS:
    if ONLY and group not in ONLY and mid not in ONLY:
        continue
    pose = POSES.get((group, state))
    undo = pose() if pose else None
    set_visible(GROUPS[group])
    own = members(roots)
    rect, depth = project_rect(own, margin=0.05)
    if rect is not None:
        coverage(f"{OUT}/mask__{mid}.png", rect, own)
        manifest["masks"][mid] = {"group": group, "state": state, "rect": rect, "depth": depth}
    if undo:
        undo()
    json.dump(manifest, open(manifest_path, "w"), indent=1)

set_visible(CLICKABLE)
print("DONE", ARTBOARD, MOOD, len(manifest["layers"]), "layers", len(manifest["masks"]), "masks", flush=True)

# --only desk: the outline of the desk as one object (owner, 2026-12-23), with its chair and all that lies on it. The
# desk itself is in the plate, so there is no layer to render: scripts/hit-shapes.ts --desk takes it from here.
if "desk" in ONLY:
    set_visible(GROUPS["papers_education"] | GROUPS["papers_interests"] | GROUPS["desk_laptop"] | GROUPS["folder_box"] | GROUPS["toybox"])  # (what stands in front of it cuts it)
    own = members(["desk", "desk_chair", "books", "pencil_cup", "papers_education", "papers_interests", "desk_laptop"])
    rect, depth = project_rect(own, margin=0.05)
    coverage(f"{OUT}/desk__C.png", rect, own)
    json.dump({"rect": rect, "size": [W_PX, H_PX]}, open(f"{OUT}/desk.json", "w"))
