"""The wall sign and the welcome note, as part of the room (owner, 2026-12-12, #46, #50).

Owner: "everything in this room IS IN THIS room, while the welcome note looks like it was
plastered on ... a transition of the welcome note coming in, and THEN blending into the scene is
better, and it gets popped OUT again when interacted or clicked on."

- The sign board above the bed is widened (0.78 m to 1.10 m, its hooks moved out with it) so the
  name, real text laid on it by the page, reads at 16 px or more on a phone. The board stays blank.
- The welcome note under it becomes the same paper the page pops out: linen, two strips of chambray
  washi tape over its top corners (the brass pin is hidden), and the note's first words written on
  it in Kalam, so on the wall it reads as a note. The page lays nothing on it; it is a button
  ("Welcome note") that pops the note out, with the whole text as real text.
- It renders as its own layer (render_2d.py, group "welcome_note"), so the page can lift it off
  the wall when it pops out.
- It hangs 4 cm lower than first built, so its tape clears the board (owner, 2026-12-13).

Run inside Blender:  exec(open(".../art/scripts/build_wall_note.py").read())   Idempotent.
"""
import bmesh
import bpy
from mathutils import Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
WIDEN = 0.16                     # metres added on each side of the board
SIGN = bpy.data.objects["wall_sign"]
BOARD = bpy.data.objects["wall_sign__board"]
NOTE = bpy.data.objects["wall_sign__welcome_note"]
PIN = bpy.data.objects["wall_sign__pin"]
COL = NOTE.users_collection[0]
CX = 1.35

# ---------------------------------------------------------------- the board, wider
if not BOARD.get("widened"):
    for v in BOARD.data.vertices:
        v.co.x += WIDEN if (BOARD.matrix_world @ v.co).x > CX else -WIDEN
    for o in SIGN.children:
        if o.name.startswith(("wall_sign__cup_hook", "wall_sign__screw_eye")):
            side = 1 if (o.matrix_world @ o.data.vertices[0].co).x > CX else -1
            o.location.x += side * WIDEN
    BOARD["widened"] = WIDEN

# ---------------------------------------------------------------- the note, a little lower
# owner, 2026-12-13: "some sort of tape on the left of the E": the note's tape reached 1.2 cm up
# behind the board, right under the name's "E". 4 cm lower, the tape clears the board by about 3 cm
DROP = 0.04
if not NOTE.get("lowered"):
    NOTE.location.z -= DROP          # its tape, title and line are its children: they come with it
    NOTE["lowered"] = DROP
    bpy.context.view_layer.update()

# ---------------------------------------------------------------- the note, as the popped-out paper
for o in [o for o in NOTE.children_recursive if o.name.startswith("wall_sign__welcome_note__")]:
    bpy.data.objects.remove(o, do_unlink=True)
for d in (bpy.data.meshes, bpy.data.curves):
    for x in [x for x in d if x.name.startswith("wall_sign__welcome_note__") and x.users == 0]:
        d.remove(x)
PIN.hide_render = PIN.hide_viewport = True
NOTE.data.materials[0] = bpy.data.materials["MAT_note_paper"]   # the linen the page's paper is rendered in

vs = [NOTE.matrix_world @ v.co for v in NOTE.data.vertices]
X0, X1 = min(v.x for v in vs), max(v.x for v in vs)
Z0, Z1 = min(v.z for v in vs), max(v.z for v in vs)
YF = min(v.y for v in vs)        # the note's front face (it faces -y, into the room)


def keep(o, rot=(1.5708, 0, 0)):
    COL.objects.link(o)
    o.rotation_euler = rot
    o.parent = NOTE
    o.matrix_parent_inverse = NOTE.matrix_world.inverted()
    return o


# washi tape over the top corners, angled across them (as on the popped-out paper)
for side in (-1, 1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= 0.115
        v.co.y *= 0.038
        v.co.z *= 0.0006
    me = bpy.data.meshes.new(f"wall_sign__welcome_note__tape_{'l' if side < 0 else 'r'}")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(bpy.data.materials["MAT_note_tape"])
    t = bpy.data.objects.new(me.name, me)
    keep(t, rot=(1.5708, 0, 0))
    t.location = ((X1 - 0.018) if side > 0 else (X0 + 0.018), YF - 0.0006, Z1 - 0.014)
    t.rotation_euler = (1.5708, side * 0.66, 0)   # stood up on the wall, then turned across the corner

KALAM = bpy.data.fonts.get("Kalam Regular") or bpy.data.fonts.load(f"{REPO}/art/fonts/Kalam-Regular.ttf", check_existing=True)


def write(name, body, x, z, size, width=None, align="CENTER"):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body, cu.font, cu.size = body, KALAM, size
    cu.align_x, cu.align_y = align, "TOP"
    cu.offset = 0.0004
    if width:
        cu.text_boxes[0].width = width
        cu.text_boxes[0].x = -width / 2 if align == "CENTER" else 0
    cu.materials.append(bpy.data.materials["MAT_ink"])
    o = bpy.data.objects.new(name, cu)
    keep(o)
    o.location = (x, YF - 0.0004, z)
    return o


W = X1 - X0
write("wall_sign__welcome_note__title", "Welcome!", (X0 + X1) / 2, Z1 - 0.040, 0.068)
# the About intro's first sentence, word for word (docs/content-notes.md)
write("wall_sign__welcome_note__line", "Hi, I'm Ellison, and welcome to my cozy little home.",
      (X0 + X1) / 2, Z1 - 0.130, 0.034, width=W - 0.07)

bpy.ops.wm.save_as_mainfile(filepath=f"{REPO}/scene.blend")
bvs = [BOARD.matrix_world @ v.co for v in BOARD.data.vertices]
print("board x", round(min(v.x for v in bvs), 3), round(max(v.x for v in bvs), 3), "; note", round(X0, 3), round(X1, 3), round(Z0, 3), round(Z1, 3))
