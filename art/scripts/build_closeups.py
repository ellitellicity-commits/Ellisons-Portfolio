"""Close-up views for the 2D house's drill-in (#50; owner, 2026-12-11: "close-up renders").

Clicking an object with small parts cuts to a Blender close-up of it, with its parts posed so each
one is a big, separate target. One camera per artboard; the pose is applied only while rendering
(render_closeup.py), never left in the saved scene.

- folder_box: the twelve hanging folders rise out of the box in a staircase, each 6.5 cm above the
  one in front, so every folder shows its own coloured band (about 40 px or more on a phone).

Run inside Blender:  exec(open(".../art/scripts/build_closeups.py").read())
Rebuilds only the cameras it owns. render_closeup.py imports POSES from here.
"""
import bpy
from mathutils import Vector

H2D = bpy.data.scenes["House2D"]
cams = bpy.data.collections.get("CAMERAS_house2d") or bpy.data.collections.new("CAMERAS_house2d")
if cams.name not in H2D.collection.children:
    H2D.collection.children.link(cams)


def camera(name, lens, frm, target, size):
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
    o.rotation_euler = (Vector(target) - Vector(frm)).to_track_quat("-Z", "Y").to_euler()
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


# per close-up: the pose, and the parts that become buttons (object name -> its subtree)
POSES = {
    "folder_box": {"pose": pose_folder_box, "parts": lambda: [o.name for o in folders()]},
}
print("close-up cameras built:", ", ".join(o.name for o in cams.objects if o.name.startswith("CAM_closeup_")))
