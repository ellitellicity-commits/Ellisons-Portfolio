"""Step 5, object 4 (#80): the controller's two shoulder buttons (owner, 2026-12-18: they "should be lying
downwards, instead of as two rectangles just sitting on top of the controller").

Each is a smooth cap that follows the shell: from a slim lip on the top edge, over it, and down the back
face. Every point is the shell's own surface moved out along its normal, rounded off to just under the
surface at the rim. Our own generic shape, no letters and no marks (DESIGN.md). Replaces the meshes of
controller__shoulder_L / _R and of their 3D copies (fewer faces), in place. Then bake the 3D copy again:

  Blender -b scene.blend --scene House2D --python art/scripts/build_controller_shoulders.py -- --save
  Blender -b scene.blend --scene Room --python art/scripts/bake_realtime.py -- --only toy-controller --save
  Blender -b scene.blend --scene Room --python art/scripts/bake_realtime.py -- --diffuse-colour --toys --only toy-controller
  Blender -b scene.blend --scene Room --python art/scripts/export_glb.py -- --only toy-controller
"""
import math
import sys

import bpy
from mathutils import Vector

INNER, OUTER = 0.031, 0.066     # m from the middle
MID_Y, MID_Z = 0.015, 0.030     # the shell is followed round this line
TOP, LOW = 50, -24              # degrees round it: the lip on the top edge, the end on the back
THICK, SINK = 0.0030, 0.0008    # how far it stands out, and how deep its rim goes under the surface
ROUND, CORNER = 0.0032, 0.0075  # the rim's rounding, the corners' radius

body = bpy.data.objects["controller"]
shell = body.evaluated_get(bpy.context.evaluated_depsgraph_get())


def surface(x, deg):
    d = Vector((0, math.cos(math.radians(deg)), math.sin(math.radians(deg))))
    ok, at, n, _ = shell.ray_cast(Vector((x, MID_Y, MID_Z)) + d * 0.1, -d)
    assert ok, (x, deg)
    return at, n


def cap(side, nx, ny):
    """Vertices (the controller's frame) and quads, nx by ny."""
    at, normal = {}, {}
    for i in range(nx + 1):
        for j in range(ny + 1):
            at[i, j], normal[i, j] = surface(side * (INNER + (OUTER - INNER) * i / nx), TOP + (LOW - TOP) * j / ny)
    # how far each point is from the middle of the cap along the surface, across and down
    ci, cj = nx // 2, ny // 2
    down = [0.0]
    for j in range(ny):
        down.append(down[-1] + (at[ci, j + 1] - at[ci, j]).length)
    across = [0.0]
    for i in range(nx):
        across.append(across[-1] + (at[i + 1, cj] - at[i, cj]).length)
    hw, hh = across[-1] / 2, down[-1] / 2
    verts = []
    for i in range(nx + 1):
        for j in range(ny + 1):
            around = [normal[a, b] for a in range(i - 2, i + 3) for b in range(j - 2, j + 3) if (a, b) in normal]
            n = sum(around, Vector()).normalized()
            qx, qy = abs(across[i] - hw) - hw + CORNER, abs(down[j] - hh) - hh + CORNER
            inside = CORNER - (math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0))  # m in from the rim
            t = max(-0.3, min(1, inside / ROUND))
            out = -SINK + ((THICK + SINK) * math.sqrt(1 - (1 - t) ** 2) if t > 0 else 0.0015 * t)
            verts.append(at[i, j] + n * out)
    quad = lambda i, j: (i * (ny + 1) + j, (i + 1) * (ny + 1) + j, (i + 1) * (ny + 1) + j + 1, i * (ny + 1) + j + 1)
    faces = [quad(i, j) for i in range(nx) for j in range(ny)]
    return verts, [f if side > 0 else f[::-1] for f in faces]


def local(o):
    return o.matrix_parent_inverse @ o.matrix_basis


for side, letter in ((-1, "L"), (1, "R")):
    for name, (nx, ny) in ((f"controller__shoulder_{letter}", (56, 56)), (f"controller__shoulder_{letter}__rt", (18, 18))):
        o = bpy.data.objects[name]
        verts, faces = cap(side, nx, ny)
        back = local(o).inverted()
        me = bpy.data.meshes.new(name)
        me.from_pydata([back @ v for v in verts], [], faces)
        me.materials.append(bpy.data.materials["MAT_smoke_button"])
        for p in me.polygons:
            p.use_smooth = True
        me.update()
        mid = len(faces) // 2 + ny // 2
        p = me.polygons[mid]
        facing = (local(o).to_3x3() @ p.normal).dot((verts[faces[mid][0]] - Vector((verts[faces[mid][0]].x, MID_Y, MID_Z))).normalized())
        assert facing > 0.5, f"{name} is inside out"
        old, o.data = o.data, me
        if not old.users:
            bpy.data.meshes.remove(old)
        me.name = name
        size = [[round(f(v[i] for v in verts) * 1000, 1) for f in (min, max)] for i in range(3)]
        print(f"SHOULDER {name}: {len(faces)} quads, mm {size}", flush=True)
if "--save" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SHOULDER saved", bpy.data.filepath, flush=True)
