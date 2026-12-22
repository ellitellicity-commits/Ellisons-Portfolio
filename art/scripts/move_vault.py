"""Step 5, object 5 (#80): the V.A.U.L.T. block off the photo prints (owner, 2026-12-22).

The block lay across the prints' right half. It now lies on the open rug behind them, in front of the toy
box, about 8 cm clear of everything, its face to the camera. Both copies move: the full-detail one the flat
house renders, and the 3D room's (its collider is parented to it). Then:

  Blender -b scene.blend --scene House2D --python art/scripts/move_vault.py -- --save
  sh art/scripts/render-vault-2d.sh
  Blender -b scene.blend --scene Room --python art/scripts/export_glb.py -- --only toy-blocks
  npx tsx scripts/optimize-glb.ts --only toy-blocks      (then put manifest.json back: --only shortens it)

Safe to run twice.
"""
import sys

import bpy

AT, TURN = (1.87, 0.49), 0.35  # m on the rug, radians
for name in ("block_vault", "block_vault__rt"):
    o = bpy.data.objects[name]
    assert o.parent is None and o.rotation_mode != "QUATERNION", name
    o.location.x, o.location.y = AT
    o.rotation_euler.z = TURN
bpy.context.view_layer.update()
for name in ("block_vault", "block_vault__rt"):
    m = bpy.data.objects[name].matrix_world
    print("VAULT", name, [round(v, 3) for v in m.translation], round(m.to_euler().z, 3))
if "--save" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SAVED", bpy.data.filepath)
