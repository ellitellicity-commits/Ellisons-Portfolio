"""Close-up views for the 2D house's drill-in (#50; owner, 2026-12-11: "close-up renders").

Clicking an object with small parts cuts to a Blender close-up of it, with its parts posed so each
one is a big, separate target. One camera per artboard; the pose is applied only while rendering
(render_closeup.py), never left in the saved scene.

- folder_box: the twelve hanging folders rise out of the box in a staircase, each 6.5 cm above the
  one in front, so every folder shows its own coloured band (about 40 px or more on a phone).
- desk: a flat lay of the desk from above: the Education and Interests papers, the laptop and each
  of its eight stickers (no pose: they all show as they lie).
- mailbox (#100): face to face with it; its faces and moves are render_mailbox_frames.py's.
- trophy_shelf (owner, 2026-12-12: "a zoom in feature for the trophies"): the shelf face on, close
  enough to read the engraved plates on a desktop; each trophy a button.

Run inside Blender:  exec(open(".../art/scripts/build_closeups.py").read())
Rebuilds only the cameras it owns. render_closeup.py imports POSES from here.
"""
import math

import bpy
from mathutils import Quaternion, Vector

H2D = bpy.data.scenes["House2D"]
cams = bpy.data.collections.get("CAMERAS_house2d") or bpy.data.collections.new("CAMERAS_house2d")
if cams.name not in H2D.collection.children:
    H2D.collection.children.link(cams)


def camera(name, lens, frm, target, size, roll=0.0):
    """roll (degrees) turns the picture about the view axis: 90 puts a long object upright on a phone."""
    cd = bpy.data.cameras.get(name) or bpy.data.cameras.new(name)
    o = bpy.data.objects.get(name) or bpy.data.objects.new(name, cd)
    for c in list(o.users_collection):
        c.objects.unlink(o)
    cams.objects.link(o)
    cd.type = "PERSP"
    cd.lens = lens
    cd.sensor_fit = "AUTO"
    cd.sensor_width = 36.0
    cd.clip_start = 0.02
    cd.clip_end = 1000.0
    cd.shift_x = cd.shift_y = 0.0
    o.location = frm
    q = (Vector(target) - Vector(frm)).to_track_quat("-Z", "Y") @ Quaternion((0, 0, 1), math.radians(roll))
    o.rotation_euler = q.to_euler()
    o["render_size"] = size
    return o


# ------------------------------------------------------------------ folder box
FOLDER_DZ, FOLDER_BASE = 0.065, 0.03
_fb = Vector((2.86, 2.06, 0.55))
# desktop: framed from inside the box (the Runonrise folder's face shows) to the top folder, so each
# band is about 46 px tall on a 1280 x 800 screen (whole stack: 36 px, under the 44 px minimum)
# the top folder clears the 68 px top bar
camera("CAM_closeup_folder_box_desktop", 35, _fb + Vector((-0.268, -1.607, 0.40)), _fb + Vector((0, 0, 0.11)), (2560, 1600))
# phone: 11% closer than the first framing, so each band is at least 44 px tall on a 390 x 844 screen
camera("CAM_closeup_folder_box_phone", 30, _fb + Vector((-0.107, -1.024, 0.285)), _fb + Vector((0, 0, 0.03)), (1080, 1920))


# ------------------------------------------------------------------ desk
# a flat lay from above the chair: both paper clipboards and the laptop with its stickers, each a big
# button. Desktop: the desk as it stands. Phone: turned a quarter (roll 90) so the desk runs up the
# screen and each sticker is about 44 px or more on a 390 x 844 screen.
_dk = Vector((2.73, 3.2, 0.76))
camera("CAM_closeup_desk_desktop", 38, _dk + Vector((0, -0.60, 0.80)), _dk + Vector((0, 0.03, 0)), (2560, 1600))
camera("CAM_closeup_desk_phone", 36, _dk + Vector((-0.045, -0.30, 1.05)), _dk + Vector((-0.045, 0.01, 0)), (1080, 1920), roll=90)

# ------------------------------------------------------------------ trophy shelf
# face on, a little above the trophies' middle; desktop: the 0.9 m shelf fills about 80% of the width
_ts = Vector((2.73, 3.40, 1.42))
camera("CAM_closeup_trophy_shelf_desktop", 40, _ts + Vector((0, -1.12, 0.10)), _ts + Vector((0, 0, 0.02)), (2560, 1600))
# phone: back far enough that all four fit inside a narrow phone's crop of the 9:16 frame
camera("CAM_closeup_trophy_shelf_phone", 26, _ts + Vector((0, -1.90, 0.04)), _ts + Vector((0, 0, -0.04)), (1080, 1920))

# ------------------------------------------------------------------ mailbox (#100, owner 2026-12-22)
# face to face with it, square to its front (it stands turned 20 degrees), its words and the letter beside it.
# Desktop: it takes the left third. Phone: the top half, the letter comes up under it.
_mb = Vector((0.76, 0.30, 0.0))
_mn = Vector((math.sin(math.radians(20)), -math.cos(math.radians(20)), 0))  # out of its front
_mr = Vector((-_mn.y, _mn.x, 0))  # to the right, seen from there


def _mail(name, lens, away, right, up, size):
    aim = _mb + _mr * right + Vector((0, 0, up))
    camera(name, lens, aim + _mn * away + Vector((0, 0, away * 0.12)), aim, size)


_mail("CAM_closeup_mailbox_desktop", 35, 0.54, 0.115, 0.145, (2560, 1600))
_mail("CAM_closeup_mailbox_phone", 35, 0.56, 0.008, 0.055, (1080, 1920))


def folders():
    """The hanging folders, front (Runonrise) to back."""
    fb = bpy.data.objects["folder_box"]
    return sorted(
        (o for o in fb.children if o.name.startswith("folder_") and not o.name.startswith("folder_box")),
        key=lambda o: o.matrix_world.translation.y,
    )


def pose_folder_box():
    """Staircase pose. Returns an undo function."""
    fs = folders()
    old = {o.name: o.location.z for o in fs}
    for k, o in enumerate(fs):
        o.location.z = old[o.name] + FOLDER_BASE + FOLDER_DZ * k
    bpy.context.view_layer.update()

    def undo():
        for o in fs:
            o.location.z = old[o.name]
        bpy.context.view_layer.update()
    return undo


def no_pose():
    return lambda: None


# the desk's buttons: (the house's object id, the Blender object whose subtree it is). Stickers are
# named desk_laptop__sticker_<skill id> in Blender and sticker_<skill id> in the house.
def desk_parts():
    lid = bpy.data.objects["desk_laptop__lid"]
    stickers = sorted(o.name for o in lid.children if o.name.startswith("desk_laptop__sticker_"))
    return [("papers_education", "papers_education"), ("papers_interests", "papers_interests"),
            ("desk_laptop", "desk_laptop"), *((n.split("__", 1)[1], n) for n in stickers)]


# per close-up: the pose, the parts that become buttons ((id, object) pairs; each part is the object
# and everything under it), and stack: parts that overlap front to back, each showing only down to
# the top of the one in front (the folders), rather than its whole box (the desk)
POSES = {
    "folder_box": {"pose": pose_folder_box, "parts": lambda: [(o.name, o.name) for o in folders()], "stack": True},
    "desk": {"pose": no_pose, "parts": desk_parts, "stack": False},
    "mailbox": {"pose": no_pose, "parts": lambda: [("mailbox", "mailbox")], "stack": False},
    "trophy_shelf": {"pose": no_pose, "parts": lambda: [(t, t) for t in ("trophy_1_cup", "trophy_2_bolt", "trophy_3_plaque", "trophy_4_medal")], "stack": False},
}
print("close-up cameras built:", ", ".join(o.name for o in cams.objects if o.name.startswith("CAM_closeup_")))
