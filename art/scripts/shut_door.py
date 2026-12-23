"""The front door is shut, in the 2D house and in the 3D room (owner, 2026-12-22, #101: "CLOSE THE ROOM Door
for both"). Until then it stood 15 degrees ajar. Turns the door on its own hinge line, with its realtime copy.

  Blender -b scene.blend --scene House2D --python art/scripts/shut_door.py -- [--save]

Then: render_2d.py (the plates, and what stood in the light from the doorway), bake_lightmaps.py, export_glb.py
--only room-shell. Running it again changes nothing.
"""
import sys

import bpy

for name in ("door", "door__rt"):
    o = bpy.data.objects[name]
    o.rotation_mode = "XYZ"
    o.rotation_euler.z = 0
    print("SHUT", name, tuple(round(a, 4) for a in o.rotation_euler))
# the 3D room's shell has no ground under the shut door (the 2D house shows the step outside): the top of its frame,
# which nobody can see and which is just as large, painted and lit as a face of its own, becomes the sill
# (just over the step outside, which would keep the light off it as it is baked)
SILL = 0.005
me = bpy.data.objects["door__jambs__rt"].data
top = [p for p in me.polygons if p.normal.z > 0.99 and p.area > 0.05]
if abs(top[0].center.z - SILL) > 1e-4:
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    out = bmesh.ops.split(bm, geom=[bm.faces[top[0].index]])["geom"]
    for v in {v for f in out if isinstance(f, bmesh.types.BMFace) for v in f.verts}:
        v.co.z = SILL
        v.co.x = 0.004 if v.co.x > -0.05 else -0.1  # up to the floor's edge
    bm.to_mesh(me)
    bm.free()
    print("SILL made of the frame's top face")
if "--save" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SAVED", bpy.data.filepath)
