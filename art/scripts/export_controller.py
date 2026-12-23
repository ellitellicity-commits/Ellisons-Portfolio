"""The controller for the 3D room, close enough to hold in the hands (Step 5, #80, #100; fine_parts.py says how).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/export_controller.py
    npx tsx scripts/optimize-glb.ts --only controller-fine     (it rewrites manifest.json: keep the other entries)

Nodes: fine_controller, and as its children the left stick and the button nearest the player, each about its own pivot,
and the status light. Its smoked shell is see-through over a darker one in the renders; here it is one solid, darker
plastic with the same shine (see-through, it looked like a ghost of itself up close). src/room3d/controller-show.ts
moves them.
"""
import sys

import bpy

sys.path.insert(0, "/Users/eldigardonaz/Portfolio-Forge/art/scripts")
from fine_parts import D, bsdf, finish, node  # noqa: E402

root = D["controller"]
inv = root.matrix_world.inverted()
own = lambda *names: [D[f"controller__{n}"] for n in names]
pivot = lambda n: inv @ D[f"controller__{n}"].matrix_world.translation
body = node("fine_controller", [root, *own("stick_ring_L", "stick_ring_R", "stick_R", "shoulder_L", "shoulder_R", "dpad", "button_east", "button_north", "button_west")], inv)
node("controller_stick", own("stick_L"), inv, pivot("stick_L"), body)
node("controller_south", own("button_south"), inv, pivot("button_south"), body)
node("controller_light", own("light"), inv, pivot("light"), body)
for name, by in (("MAT_smoke_plastic_3d", 0.14), ("MAT_smoke_button_3d", 0.22), ("MAT_rubber_charcoal_3d", 0.5)):
    p = bsdf(bpy.data.materials[name])
    print("WAS", name, [round(v, 3) for v in p.inputs["Base Color"].default_value], round(p.inputs["Roughness"].default_value, 2), flush=True)
    p.inputs["Base Color"].default_value = (*(v * by for v in p.inputs["Base Color"].default_value[:3]), 1)
finish("controller-fine")
