"""
Step 5 (#80), object 1: the name on the wall sign as its own object in the 3D room.

In the 2D house the name is real text (the <h1>) laid on the rendered, blank sign board. Over the
3D room that text cannot follow the camera, so it slid across the board (owner, 2026-12-17: "it
should be its own blender item, and stay stagnant"). This builds wall_sign__name__rt in scene
Room3D, under wall_sign__rt (so it swings with the sign), for the 3D room only: the 2D renders and
the plain HTML keep the real text, and the 3D room keeps the <h1> for screen readers.

It is drawn as the <h1> is drawn, measured in the browser (check 1): Bagel Fat One, its ink
21.87%..78.09% of the board's width and 33.05%..72.41% of its height (font 72 px on a 640 x 143.4 px
board, line-height 1.05, centred, 0.01em letter spacing), the face in --room-paneling-deep (#131C26)
and a solid oak extrusion 3 px down and right (--room-oak #B98A57, the text-shadow). Here the
extrusion is real: the letters stand off the board, their sides sheared down and right by the same
3/640 of the board's width, oak on the sides, paint on the face.

Light: the letters borrow the board's own baked light. Their UV_lightmap is the board front's,
interpolated at each letter vertex (the board is flat), so they sit in exactly the light the board
has, in both moods, with no new bake. UV_atlas is empty (the two materials are flat colours).

Run headless (Blender stays closed), then export the group:
  Blender -b scene.blend --scene Room --python art/scripts/build_sign_name.py -- [--save]
  Blender -b scene.blend --scene Room --python art/scripts/export_glb.py -- --only extras
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import barycentric_transform, intersect_point_tri_2d

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAVE = "--save" in ARGS
REPO = "/Users/eldigardonaz/Portfolio-Forge"
NAME = "Ellison Naz"  # content: the site's name (data.name), as the <h1> shows it
FONT = f"{REPO}/art/fonts/BagelFatOne-Regular.ttf"
INK_U = (0.21869, 0.78094)  # left, right: fractions of the board's width (measured, check 1)
INK_V = (0.33046, 0.72408)  # top, bottom: fractions of the board's height, from the top
SHADOW = 3 / 640            # the oak extrusion, as a fraction of the board's width (down and right)
LIFT = 0.0003               # the letters' back, off the board (no z-fighting)
DEPTH = 0.0018              # the letters' face, off the board
PAINT = "#131C26"
OAK = "#B98A57"
OBJ = "wall_sign__name__rt"


def log(*a):
    print("SIGNNAME", *a, flush=True)


def world(o):
    """Room3D objects' world matrix from the parent chain (export_glb.world: in a headless run
    Room3D is not the evaluated scene, so its stored matrix_world is stale)."""
    return world(o.parent) @ o.matrix_parent_inverse @ o.matrix_basis if o.parent else o.matrix_basis.copy()


def linear(hex_):
    def ch(c):
        c = int(c, 16) / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    h = hex_.lstrip("#")
    return (ch(h[0:2]), ch(h[2:4]), ch(h[4:6]), 1.0)


def flat_material(name, hex_, rough):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    for s in [l for l in m.node_tree.links if l.to_node == p]:
        m.node_tree.links.remove(s)
    p.inputs["Base Color"].default_value = linear(hex_)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = 0.0
    # glTF extras: the 3D room adds no sheen to it. The letters borrow the board's light, and the
    # board's sheen map (the cream board's gloss) turned the dark paint grey (check 1)
    m["pf_matte"] = True
    return m


# ---------------------------------------------------------------- the board's front, as the 2D house sees it
room = bpy.data.scenes["Room"]
board = bpy.data.objects["wall_sign__board"]
cam = bpy.data.objects["CAM_house2d_desktop"]
me = board.data
# the 2D camera lives in House2D and Room3D, not in Room: headless, its matrix_world here is stale
# (it reads as the origin), so its own transform is used (it has no parent)
assert cam.parent is None
cam_mw = cam.matrix_basis.copy()
cam_at = cam_mw.translation
# the largest face turned toward the room (the back is as large, and faces the wall)
facing = [p for p in me.polygons
          if (board.matrix_world.to_3x3() @ p.normal).dot(cam_at - board.matrix_world @ p.center) > 0]
front = max(facing, key=lambda p: p.area)
pts = [board.matrix_world @ me.vertices[i].co for i in front.vertices]
n = (board.matrix_world.to_3x3() @ front.normal).normalized()
c = sum(pts, Vector()) / len(pts)
up = Vector((0, 0, 1))
right = up.cross(n).normalized() if abs(n.dot(up)) < 0.9 else Vector((1, 0, 0))
up = n.cross(right).normalized()
# left to right as the 2D camera sees it
if right.dot(cam_mw.to_3x3() @ Vector((1, 0, 0))) < 0:
    right = -right
us = [(p - c).dot(right) for p in pts]
vs = [(p - c).dot(up) for p in pts]
u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs)
W, H = u1 - u0, v1 - v0
log(f"board front {W * 1000:.1f} x {H * 1000:.1f} mm, normal {tuple(round(x, 3) for x in n)}")


def on_board(u, v, lift):
    """Board fraction (u from the left, v from the top) to a world point, `lift` off the face."""
    return c + right * (u0 + u * W) + up * (v1 - v * H) + n * (lift + RT_OFF)


# ---------------------------------------------------------------- the realtime board: its lightmap UVs
rt_board = bpy.data.objects["wall_sign__board__rt"]
rw = world(rt_board)
rme = rt_board.data
assert "UV_lightmap" in rme.uv_layers, "the realtime board has no UV_lightmap (bake_lightmaps.py first)"
lm = rme.uv_layers["UV_lightmap"].data
tris = []  # (a, b, c) in board (u, v) coordinates with their lightmap UVs, front faces only
rn = rw.to_3x3()
for p in rme.polygons:
    if (rn @ p.normal).normalized().dot(n) < 0.95:
        continue
    loops = list(p.loop_indices)
    co = [rw @ rme.vertices[rme.loops[li].vertex_index].co for li in loops]
    if abs((co[0] - c).dot(n)) > 0.004:
        continue  # a face of the board's back or edge that happens to face the same way
    uv2 = [Vector(((x - c).dot(right), (x - c).dot(up))) for x in co]
    for k in range(1, len(loops) - 1):
        idx = (0, k, k + 1)
        tris.append(([uv2[i] for i in idx], [Vector((*lm[loops[i]].uv, 0)) for i in idx]))
log(f"realtime board front: {len(tris)} triangles")
assert tris, "no front faces found on the realtime board"
# the realtime board is a simplified copy: its front sits a hair off the 2D board's. The letters sit
# on the realtime one (the one they are seen on), from its frontmost point
front_d = [(rw @ rme.vertices[rme.loops[li].vertex_index].co - c).dot(n)
           for p in rme.polygons if (rn @ p.normal).normalized().dot(n) > 0.95 for li in p.loop_indices]
front_d = [d for d in front_d if abs(d) < 0.004]
RT_OFF = max(front_d)
log(f"realtime board front: {min(front_d) * 1000:+.2f}..{RT_OFF * 1000:+.2f} mm from the 2D board's")
assert RT_OFF - min(front_d) < 0.001, "the realtime board's front is not flat"


def lightmap_uv(p):
    q = Vector(((p - c).dot(right), (p - c).dot(up)))
    best, dist = None, 1e9
    for a, uvs in tris:
        if intersect_point_tri_2d(q, *a):
            best = (a, uvs)
            break
        d = min((q - x).length for x in a)
        if d < dist:
            best, dist = (a, uvs), d
    a, uvs = best
    a3 = [Vector((x.x, x.y, 0)) for x in a]
    return barycentric_transform(Vector((q.x, q.y, 0)), *a3, *uvs).to_2d()


# ---------------------------------------------------------------- the letters
for old in [o for o in bpy.data.objects if o.name.startswith(OBJ)]:
    bpy.data.objects.remove(old, do_unlink=True)
font = next((f for f in bpy.data.fonts if bpy.path.abspath(f.filepath) == FONT), None) or bpy.data.fonts.load(FONT)
scratch = bpy.data.scenes.new("SIGNNAME_scratch")


def build_text(spacing):
    cu = bpy.data.curves.new("SIGNNAME_text", "FONT")
    cu.body, cu.font, cu.size = NAME, font, 1.0
    cu.align_x, cu.align_y = "LEFT", "BOTTOM_BASELINE"
    cu.space_character = spacing
    cu.resolution_u = 5
    cu.extrude = 0.5  # 1 unit thick, from -0.5 to 0.5 (moved onto the board below)
    ob = bpy.data.objects.new("SIGNNAME_text", cu)
    scratch.collection.objects.link(ob)
    dg = scratch.evaluated_depsgraph_get() if hasattr(scratch, "evaluated_depsgraph_get") else bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.curves.remove(cu)
    xs = [v.co.x for v in mesh.vertices]
    ys = [v.co.y for v in mesh.vertices]
    return mesh, (min(xs), max(xs), min(ys), max(ys))


# the ink's height fixes the scale; the letter spacing then gives the ink's width (the browser's
# 0.01em is not Blender's), found by two tries and a straight line between them
target_w, target_h = (INK_U[1] - INK_U[0]) * W, (INK_V[1] - INK_V[0]) * H
ratios = []
for sp in (1.0, 1.15):
    m_, (x0, x1, y0, y1) = build_text(sp)
    ratios.append((sp, (x1 - x0) / (y1 - y0)))
    bpy.data.meshes.remove(m_)
want = target_w / target_h
(sa, ra), (sb, rb) = ratios
spacing = sa + (want - ra) * (sb - sa) / (rb - ra)
mesh, (x0, x1, y0, y1) = build_text(spacing)
s = target_h / (y1 - y0)
log(f"letter spacing {spacing:.3f}, ink {(x1 - x0) * s * 1000:.1f} x {(y1 - y0) * s * 1000:.1f} mm "
    f"(target {target_w * 1000:.1f} x {target_h * 1000:.1f})")
bpy.data.scenes.remove(scratch)

# into place: x, y onto the board; z from 1 unit thick to the back at LIFT, the face at DEPTH, and
# the back sheared down and right by the oak extrusion
bm = bmesh.new()
bm.from_mesh(mesh)
bpy.data.meshes.remove(mesh)
shear = SHADOW * W
for v in bm.verts:
    u = INK_U[0] + (v.co.x - x0) * s / W
    vv = INK_V[1] - (v.co.y - y0) * s / H
    t = v.co.z + 0.5  # 0 at the back, 1 at the face
    lift = LIFT + t * (DEPTH - LIFT)
    p = on_board(u, vv, lift)
    p += (right * shear - up * shear) * (1 - t)
    v.co = p
# the backs lie on the board and are never seen
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.dot(n) < -0.9], context="FACES")
bm.normal_update()
paint = flat_material("MAT_rt_sign_paint", PAINT, 0.55)
oak = flat_material("MAT_rt_sign_oak", OAK, 0.6)
for f in bm.faces:
    f.material_index = 0 if f.normal.dot(n) > 0.9 else 1
uv_atlas = bm.loops.layers.uv.new("UV_atlas")
uv_light = bm.loops.layers.uv.new("UV_lightmap")
for f in bm.faces:
    for l in f.loops:
        l[uv_atlas].uv = (0.0, 0.0)
        l[uv_light].uv = lightmap_uv(l.vert.co)
out = bpy.data.meshes.new(OBJ)
bm.to_mesh(out)
bm.free()
out.materials.append(paint)
out.materials.append(oak)
for p in out.polygons:
    p.use_smooth = False

ob = bpy.data.objects.new(OBJ, out)
bpy.data.collections["RT_extras"].objects.link(ob)
parent = bpy.data.objects["wall_sign__rt"]
ob.parent = parent
ob.matrix_parent_inverse = world(parent).inverted()  # the vertices are in world space
ob.matrix_basis = Matrix.Identity(4)
ob["pf_no_sheet"] = True  # flat colours: bake_realtime.py leaves it off the sheets
log(f"built {OBJ}: {len(out.polygons)} faces, {len(out.vertices)} vertices, under {parent.name}")

if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    log("saved", bpy.data.filepath)
