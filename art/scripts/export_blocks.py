"""The building blocks for the 3D room, close enough to hold up (Step 5, #80, #100; fine_parts.py says how).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/export_blocks.py
    npx tsx scripts/optimize-glb.ts --only blocks-fine     (it rewrites manifest.json: keep the other entries)

Nodes: fine_<block>, and its moving parts as its children, each about its own axis: ball, dial, door, inside (what
is behind the vault's door, build_block_intros.py), wave_<n>. src/room3d/held.ts holds them up and moves them.
"""
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, "/Users/eldigardonaz/Portfolio-Forge/art/scripts")
from fine_parts import D, finish, node  # noqa: E402

own = lambda b, *names: [D[f"{b}__{n}"] for n in names]
b = "block_golazo26"
inv = D[b].matrix_world.inverted()
body = node(f"fine_{b}", [D[b], *own(b, "inlay_pitch_nx", "inlay_pitch_px", "inlay_pitch_py")], inv, size=1024)
node("golazo_ball", own(b, "inlay_ball", *(f"inlay_pent_{i}" for i in range(6))), inv, (0, 0, 0.087), body)
b = "block_vault"
inv = D[b].matrix_world.inverted()
body = node(f"fine_{b}", [D[b], *own(b, "inlay_hinge_0", "inlay_hinge_1")], inv, size=1024)
hinge = Vector((-0.0615, -0.0436, 0.022))  # (blocks.ts, HINGE)
door = node("vault_door", own(b, "inlay_door"), inv, hinge, body)
node("vault_dial", own(b, "inlay_dial"), inv, inv @ D[f"{b}__inlay_dial"].matrix_world.translation, door)
# (the inside is made in the block's own space)
inside = D["blockintro__vault_inside"]
bpy.context.window.scene.collection.objects.link(inside)
node("vault_inside", [inside], inside.matrix_world.inverted(), parent=body)
b = "block_floodnet-jamaica"
inv = D[b].matrix_world.inverted()
body = node(f"fine_{b}", [D[b]], inv, size=1024)
for w in ("wave_back", "wave_end_a", "wave_end_b", "wave_front", "wave_front_low"):
    node(f"flood_{w}", own(b, w, f"{w}_foam"), inv, parent=body)
b = "block_pomodorocritter"
inv = D[b].matrix_world.inverted()
body = node(f"fine_{b}", [D[b], *own(b, "inlay_pointer")], inv, size=1024)
node("pomodoro_dial", own(b, "inlay_dial", "inlay_leaf"), inv, inv @ D[f"{b}__inlay_dial"].matrix_world.translation, body)
finish("blocks-fine")
