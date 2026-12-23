"""The front door reads as shut, in the 2D house and in the 3D room (owner, 2026-12-23: "it has a couple of see thru
lines", "it is not closed all the way"). The leaf was shut already (shut_door.py); what showed was round it:

- 2D: the trim ended exactly where the wall's panelling is cut, so the cut ends showed as a dark gap beside the frame,
  with a grey end of skirting at the floor, and there was nothing under the leaf. The trim now laps 4 mm over the
  frame, and a sill closes the bottom. The bridge's, the mailbox's and three of the engine's layers had that gap in
  their own pictures, and laid it over the door as if it were their shadow: rendered again.
- 3D: the same lap, let 3 mm into the frame. The strips round the door's panels stood 1 mm off it: let in too. Their
  thin sides, and the panels' rims under them, took the dark of what nobody sees: they take the light of the face beside
  them. Only lightmap UVs change, so nothing is baked again.

  Blender -b scene.blend --scene House2D --python art/scripts/seal_door.py -- [--save]

Then: render-seal-2d.sh (the desktop's plates, and the layers that showed the old gap), export_glb.py --only room-shell. Running it again changes nothing.
"""
import sys

import bmesh
import bpy
import numpy as np

D = bpy.data.objects
LAP = 0.004
src, rt = D["door__casing"], D["door__casing__rt"]
if src.get("lapped"):
    print("ALREADY SEALED")
    raise SystemExit(0)


def lap(o, let_in):
    for v in o.data.vertices:
        inner = False
        if abs(v.co.y - 0.35) < 0.0035:
            v.co.y += LAP
            inner = True
        elif abs(v.co.y - 1.2) < 0.0035:
            v.co.y -= LAP
            inner = True
        if abs(v.co.z - 2.05) < 0.0035:
            v.co.z -= LAP
            inner = True
        if inner and let_in and v.co.x < 0.003:
            v.co.x = -0.003
    o["lapped"] = True


lap(src, False)
lap(rt, True)

# ---- the sill, in the flat house (the 3D room has one, shut_door.py)
jambs = D["door__jambs"]
me = bpy.data.meshes.new("door__sill")
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1)
for v in bm.verts:
    v.co = (-0.1 if v.co.x < 0 else 0.002, 0.368 if v.co.y < 0 else 1.182, -0.02 if v.co.z < 0 else 0.0118)
bm.to_mesh(me)
bm.free()
sill = bpy.data.objects.new("door__sill", me)
for c in jambs.users_collection:
    c.objects.link(sill)
me.materials.append(src.data.materials[0])
b = sill.modifiers.new("Bevel", "BEVEL")
b.width, b.segments = 0.002, 3

# ---- the 3D leaf
o = D["door__rt"]
bm = bmesh.new()
bm.from_mesh(o.data)
uv = bm.loops.layers.uv["UV_lightmap"]
for v in bm.verts:
    if 0.0340 <= v.co.x <= 0.0362:  # the back of the strips: into the panel
        v.co.x = 0.0325
bm.normal_update()
fronts = [f for f in bm.faces if f.normal.x > 0.95 and f.calc_center_median().x > 0.039]


def light_of(face):
    """The lightmap UV at (y, z) on this flat face, never nearer its rim than a texel."""
    a = np.array([[l.vert.co.y, l.vert.co.z, 1] for l in face.loops])
    m = np.linalg.lstsq(a, np.array([tuple(l[uv].uv) for l in face.loops]), rcond=None)[0]
    lo, hi = a[:, :2].min(0), a[:, :2].max(0)
    rim = np.minimum(0.012, (hi - lo) * 0.2)
    return lambda y, z: tuple(np.array([*np.clip((y, z), lo + rim, hi - rim), 1]) @ m), lo, hi


lights = [light_of(f) for f in fronts]
sides = 0
for f in bm.faces:
    c = f.calc_center_median()
    if c.x < 0.0326 or f.normal.x > 0.95:
        continue
    at, _, _ = min(lights, key=lambda t: float(np.linalg.norm(np.clip((c.y, c.z), t[1], t[2]) - (c.y, c.z))))
    for l in f.loops:
        l[uv].uv = at(l.vert.co.y, l.vert.co.z)
    sides += 1
# the panel behind the strips: cut along them, and what shows keeps off the dark texels under them
for axis, at in ((1, 0.110), (1, 0.698), (2, 0.212), (2, 0.960), (2, 1.080), (2, 1.919)):
    panel = [f for f in bm.faces if f.normal.x > 0.95 and 0.033 < f.calc_center_median().x < 0.0342]
    geom = panel + list({e for f in panel for e in f.edges}) + list({v for f in panel for v in f.verts})
    no = (0, 1, 0) if axis == 1 else (0, 0, 1)
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=tuple(at * n for n in no), plane_no=no)
seen = 0
for f in bm.faces:
    c = f.calc_center_median()
    if not (f.normal.x > 0.95 and 0.033 < c.x < 0.0342 and 0.11 < c.y < 0.698 and (0.212 < c.z < 0.96 or 1.08 < c.z < 1.919)):
        continue
    at, _, _ = light_of(f)
    for l, w in [(l, at(l.vert.co.y, l.vert.co.z)) for l in f.loops]:
        l[uv].uv = w
    seen += 1
bm.to_mesh(o.data)
bm.free()
print("SEALED", sides, "sides lit as their faces,", seen, "panels")
if "--save" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SAVED", bpy.data.filepath)
