"""Step 5, object 2 (#80): the black patch on the Golazo26 ball's 3D copy.

The ball is a thin disc let into the cube. Simplified for the 3D room, its rim went uneven: two corners
of one white patch sank 0.6 mm, below the floor of the cube's pocket (86.9 mm) and the disc's own
underside. Those showed through, black, and the occlusion baked on the patch was black too (owner,
2026-12-18: "a small black spot on the soccer ball"). Here the sunken corners go back up to the face's
real height (the original's face is 87.05 to 87.42 mm), and the underside, which nobody can see, goes.
The UVs stay as they are, so only the occlusion is baked again after this:

  Blender -b scene.blend --scene Room --python art/scripts/fix_ball_face.py -- --save
  Blender -b scene.blend --scene Room --python art/scripts/bake_realtime.py -- --ao-only --only toy-blocks
  Blender -b scene.blend --scene Room --python art/scripts/export_glb.py -- --only toy-blocks
  npx tsx scripts/optimize-glb.ts --only toy-blocks      (then put manifest.json back: --only shortens it)

Safe to run twice.
"""
import sys

import bmesh
import bpy

me = bpy.data.objects["block_golazo26__inlay_ball__rt"].data
bm = bmesh.new()
bm.from_mesh(me)
under = [f for f in bm.faces if f.normal.z < -0.5]
print(f"BALL {len(bm.faces)} faces, {len(under)} of them the underside: removed", flush=True)
bmesh.ops.delete(bm, geom=under, context="FACES")
FACE = 0.0871  # m above the cube's base
low = [v for v in bm.verts if v.co.z < FACE]
for v in low:
    v.co.z = FACE
bm.normal_update()
print(f"BALL {len(low)} sunken corners raised", flush=True)
bm.to_mesh(me)
bm.free()
if "--save" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("BALL saved", bpy.data.filepath, flush=True)
