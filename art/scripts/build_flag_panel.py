"""
#76 (owner, 2026-12-10, built 2026-12-16): the bridge's flag is the LinkedIn [in] mark itself, not a picture
on a white cloth (DESIGN.md, Toy bridge, "The flag is the logo itself").

A stiff panel cut to the mark's own outline, measured from the alpha of the official file
(public/brand/linkedin-in.png, 635 x 540): the rounded square (536 px, corners 40 px round) and, at its
exact place in the file, the (R) ring as a small disc of the same panel (73 px across, held to the
square by a clear pin that does not show). The official file is on the front, unmodified and uniformly
scaled; the back and the edges are the mark's own blue (#2867B2, MAT_toy_paint_linkedin_blue).

The panel flies from the pole the usual way, hinged on its left edge (as the camera sees it), so the
(R) is at the free corner: hinged on the right, as the cloth was, the (R) would sit inside the pole.
The object's origin is on the pole's axis, so it swings as one rigid piece about the pole (Step 5).
The cloth flag's mesh stays in the file as bridge__flag_cloth_v1.

Run in the open Blender (or headless with --save):
  Blender -b scene.blend --scene Room --python art/scripts/build_flag_panel.py -- --save
"""
import math
import sys

import bmesh
import bpy
from mathutils import Vector

SAVE = "--save" in sys.argv

IMG_W, IMG_H = 635, 540                     # the official file, px
SQ = (0.5, 0.0, 535.5, 536.0)               # the rounded square's outline in the file (x0, y0, x1, y1), px
SQ_R = 40.0                                 # its corner radius, px
RING_C, RING_R = (597.5, 502.5), 36.6       # the (R) ring's outer circle, px
HEIGHT = 0.054                              # the square's height in the room, m (the cloth flag's height)
S = HEIGHT / (SQ[3] - SQ[1])                # m per px: uniform scale only
THICK = 0.0025                              # a stiff toy panel
PIVOT = Vector((0.69295, 1.1600, 0.137))    # on the pole's axis, in the flag's own space (the cloth flag's)
HINGE_Y = 1.1625                            # the panel's left edge, 2.5 mm inside the pole
TOP_Z = 0.191                               # the panel's top (the cloth flag's top)


def px_to_local(x, y):
    """A point of the file (px, y down) to the flag's own space: the panel faces +x (the camera)."""
    return Vector((PIVOT.x, HINGE_Y + (x - SQ[0]) * S, TOP_Z - (y - SQ[1]) * S))


def rounded_square(n=10):
    x0, y0, x1, y1 = SQ
    pts = []
    for cx, cy, a0 in ((x1 - SQ_R, y0 + SQ_R, -90), (x1 - SQ_R, y1 - SQ_R, 0),
                       (x0 + SQ_R, y1 - SQ_R, 90), (x0 + SQ_R, y0 + SQ_R, 180)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + SQ_R * math.cos(a), cy + SQ_R * math.sin(a)))
    return pts


def circle(c, r, n=40):
    return [(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def slab(bm, uv, outline):
    """One flat piece: the front (printed, slot 0), the back and the edges (blue, slot 1)."""
    half = Vector((THICK / 2, 0, 0))
    front = [bm.verts.new(px_to_local(*p) + half) for p in outline]
    back = [bm.verts.new(px_to_local(*p) - half) for p in outline]
    f = bm.faces.new(front)
    f.normal_update()
    if f.normal.x < 0:
        f.normal_flip()
    f.material_index = 0
    for loop in f.loops:
        y = (loop.vert.co.y - HINGE_Y) / S + SQ[0]
        z = (TOP_Z - loop.vert.co.z) / S + SQ[1]
        loop[uv].uv = (y / IMG_W, 1 - z / IMG_H)
    b = bm.faces.new(list(reversed(back)))
    b.normal_update()
    if b.normal.x > 0:
        b.normal_flip()
    b.material_index = 1
    n = len(outline)
    for i in range(n):
        side = bm.faces.new((front[i], back[i], back[(i + 1) % n], front[(i + 1) % n]))
        side.material_index = 1
    return front + back


def main():
    o = bpy.data.objects["bridge__flag"]
    old = o.data
    if not bpy.data.meshes.get("bridge__flag_cloth_v1"):
        old.name = "bridge__flag_cloth_v1"
        old.use_fake_user = True
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    slab(bm, uv, rounded_square())
    slab(bm, uv, circle(RING_C, RING_R))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # the pivot on the pole's axis: the mesh is moved so the object's origin sits there
    for v in bm.verts:
        v.co -= PIVOT
    me = bpy.data.meshes.new("bridge__flag")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(bpy.data.materials["MAT_badge_linkedin_flag"])
    me.materials.append(bpy.data.materials["MAT_toy_paint_linkedin_blue"])
    for p in me.polygons:
        p.use_smooth = False
    o.data = me
    if old.users == 0 and not old.use_fake_user:
        bpy.data.meshes.remove(old)
    for m in list(o.modifiers):  # the cloth's solidify: the panel has its own thickness
        o.modifiers.remove(m)
    bev = o.modifiers.new("Soft edges", "BEVEL")
    bev.width, bev.segments, bev.limit_method = 0.0004, 2, "ANGLE"
    bev.harden_normals = False
    # the origin moves to the pivot; the flag stays where it was (rotation and scale are identity)
    o.location = o.location + PIVOT
    w, h = (SQ[2] - SQ[0]) * S, (SQ[3] - SQ[1]) * S
    print(f"FLAG: panel {w * 100:.1f} x {h * 100:.1f} cm, (R) disc {2 * RING_R * S * 1000:.1f} mm, "
          f"{len(me.polygons)} faces, pivot on the pole at {tuple(round(v, 4) for v in o.location)}", flush=True)
    if SAVE:
        bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
        print("SAVED", bpy.data.filepath, flush=True)


main()
