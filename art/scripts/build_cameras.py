"""Render cameras for the 2D art (ASSETS.md, "Render passes for the 2D art" and "Other renders").

House2D scene (links the Room collections, so the objects are the same ones):
- CAM_house2d_desktop: 16:10, rendered 2560 x 1600. Stands inside the room (owner, Step 3, #41):
  the visitor feels in the room, not looking at a cutaway. Needs build_room_enclosure.py,
  build_bookcase.py and build_outside_view.py (the island seen through the window and door).
- CAM_house2d_phone: 9:16 portrait, rendered 1080 x 1920. Also inside the room, keeping framing
  "option 2" (owner, #41): centred on the toy box, everything in frame.
- CAM_glyph_<section>: one orthographic camera per section toy, for the 96/192 px glyphs.

Resolution is a scene setting, so each camera carries its intended size in a "render_size"
custom property for the render script.

Run inside Blender:  exec(open(".../art/scripts/build_cameras.py").read())
Rebuilds only the cameras it owns.
"""
import math

import bpy
from mathutils import Vector

ROOM = bpy.data.scenes["Room"]
H2D = bpy.data.scenes["House2D"]
for ch in ROOM.collection.children:
    if not ch.name.startswith("ARCHIVE_") and ch.name not in H2D.collection.children:
        H2D.collection.children.link(ch)
# build_outside_view.py gives House2D its own world (a sky seen through the window and door).
H2D.world = bpy.data.worlds.get("WORLD_house2d") or ROOM.world
try:
    H2D.render.engine = "CYCLES"
except TypeError as e:
    print("engine:", e)
H2D.cycles.samples = 256
H2D.cycles.use_denoising = True
H2D.view_settings.view_transform = "AgX"
H2D.unit_settings.system = "METRIC"

cams = bpy.data.collections.get("CAMERAS_house2d") or bpy.data.collections.new("CAMERAS_house2d")
if cams.name not in H2D.collection.children:
    H2D.collection.children.link(cams)


def camera(name, lens=50.0, ortho=None):
    cd = bpy.data.cameras.get(name) or bpy.data.cameras.new(name)
    o = bpy.data.objects.get(name) or bpy.data.objects.new(name, cd)
    for c in list(o.users_collection):
        c.objects.unlink(o)
    cams.objects.link(o)
    cd.sensor_fit = "AUTO"
    cd.sensor_width = 36.0
    cd.clip_start = 0.02
    cd.clip_end = 50.0
    cd.shift_x = cd.shift_y = 0.0
    if ortho:
        cd.type = "ORTHO"
        cd.ortho_scale = ortho
    else:
        cd.type = "PERSP"
        cd.lens = lens
    return o


# In-room cameras (owner approved 2026-12-05, #41). Wide lenses from just inside the front of the
# room; clip_end reaches the island outside the window and the open door.
d = camera("CAM_house2d_desktop", lens=22.0)
d.location = (1.78, -1.95, 1.60)
d.rotation_euler = (math.radians(75.1254), 0, math.radians(2.3196))
d.data.clip_end = 1000.0
d["render_size"] = (2560, 1600)

# Phone: from the front corner, high up, looking across the room (owner, 2026-12-25: "instead of moving objects, we change the
# camera angle"): the TV and the framed photo on the right wall are in view, and the open toy box hides neither flask.
# Before, it was centred on the toy box (option 2, #41), and showed neither the TV nor the paper flask.
p = camera("CAM_house2d_phone", lens=17.58)
p.location = (2.3, -1.7, 2.2)
p.rotation_euler = (math.radians(46), 0, math.radians(-24))
p.data.shift_x, p.data.shift_y = -0.252, 0.12
p.data.clip_end = 1000.0
p["render_size"] = (1080, 1920)

H2D.camera = d
H2D.render.resolution_x, H2D.render.resolution_y = 2560, 1600


# ---------------------------------------------------------------- toy glyphs
GLYPHS = {
    "index": "toybox",
    "projects": "block_golazo26",
    "skills": "desk_laptop__sticker_pytorch",
    "coursework": "desk_laptop",
    "research": "flask_paper",
    "experience": "folder_00_runonrise",
    "hackathons": "controller",
    "photos": "photo_prints",
    "achievements": "trophy_shelf",
    "education": "papers_education",
    "interests": "papers_interests",
    "github": "folder_box",
    "linkedin": "bridge",
    "contact": "mailbox",
}
VIEW = Vector((0.45, -1.0, 0.75)).normalized()     # three-quarter front, from above


def world_bounds(root):
    pts = []
    for o in [root, *root.children_recursive]:
        if o.type in {"MESH", "CURVE", "FONT"} and not o.hide_render:
            pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    lo = Vector((min(v.x for v in pts), min(v.y for v in pts), min(v.z for v in pts)))
    hi = Vector((max(v.x for v in pts), max(v.y for v in pts), max(v.z for v in pts)))
    return lo, hi


for section, target in GLYPHS.items():
    obj = bpy.data.objects.get(target)
    if obj is None:
        print("glyph target missing:", section, target)
        continue
    lo, hi = world_bounds(obj)
    center = (lo + hi) / 2
    size = (hi - lo).length
    c = camera(f"CAM_glyph_{section}", ortho=size * 1.15)
    c.location = center + VIEW * (size * 2.5 + 0.3)
    c.rotation_euler = (-VIEW).to_track_quat("-Z", "Y").to_euler()
    c["render_size"] = (192, 192)
    c["glyph_target"] = target

print("cameras:", sorted(o.name for o in cams.objects))
