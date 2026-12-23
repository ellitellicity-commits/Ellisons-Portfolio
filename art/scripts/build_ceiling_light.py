"""The ceiling light and its switch, for the 3D room (owner, 2026-12-23, #101): a slim round lamp with a black rim,
two fine gold lines, lit slits in its side and a flat white face (the owner's reference picture), and a modern light
switch beside the front door, on its left. The flat house has neither: it cannot turn them on.

  Blender -b scene.blend --scene Room --python art/scripts/build_ceiling_light.py -- [--save]

Rebuilds only its own collection, RT_lights (in no scene's render: bake_lightmaps.py --ceiling links it), and writes
art/exports/room3d/raw/lights.glb. Nodes: ceiling_light, ceiling_light__face, light_switch, light_switch__rocker,
light_switch__led. Then: bake_lightmaps.py --ceiling (art/scripts/ceiling-3d.sh runs all of it).
"""
import math
import os
import sys

import bmesh
import bpy

RAW = os.path.join(os.path.dirname(bpy.data.filepath), "art", "exports", "room3d", "raw")
CENTRE, CEILING = (1.66, 2.8), 2.5  # over the foot of the bed, where the home view still sees the ceiling
R, TALL = 0.31, 0.06
SWITCH = (0.0117, 0.135, 1.13)  # on the beadboard, left of the door's casing (which starts at y 0.26)
PLATE = (0.082, 0.122)  # wide (along the wall), tall

col = bpy.data.collections.get("RT_lights") or bpy.data.collections.new("RT_lights")
for o in list(col.objects):
    bpy.data.objects.remove(o)
for me in [m for m in bpy.data.meshes if m.users == 0 and m.name.startswith(("ceiling_light", "light_switch"))]:
    bpy.data.meshes.remove(me)
col.use_fake_user = True


def material(name, colour, rough, metal=0.0, glow=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*colour, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if glow:
        p.inputs["Emission Color"].default_value = (*glow, 1)
        p.inputs["Emission Strength"].default_value = 1.0  # (the bake sets its own)
    return m


WARM = (1.0, 0.87, 0.72)  # a neutral white lamp, about 4500 K, a little warm
BLACK = material("MAT_ceiling_rim", (0.012, 0.012, 0.014), 0.42)
GOLD = material("MAT_ceiling_gold", (0.78, 0.5, 0.18), 0.3, 1.0)
FACE = material("MAT_ceiling_face", (0.86, 0.86, 0.84), 0.55, glow=WARM)
WHITE = material("MAT_switch_plate", (0.8, 0.8, 0.78), 0.38)
LED = material("MAT_switch_led", (0.5, 0.25, 0.08), 0.5, glow=(1.0, 0.42, 0.1))


def obj(name, bm, mats, at, parent=None):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    o.location = at
    col.objects.link(o)
    if parent:
        o.parent = parent
        o.location = [a - b for a, b in zip(at, parent.location)]
    return o


def lathe(bm, profile, mat=0, steps=96, close=False):
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / steps), r * math.sin(2 * math.pi * i / steps), z)) for i in range(steps)] for r, z in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            f = bm.faces.new((a[i], a[(i + 1) % steps], b[(i + 1) % steps], b[i]))
            f.material_index, f.smooth = mat, True
    if close:
        f = bm.faces.new(rings[-1])
        f.material_index, f.smooth = mat, True


def slab(bm, w, h, d, r, mat=0, seg=5, tilt=0.0):
    """A rounded plate on the wall: its back at x 0, its front at x d, edges softened."""
    def ring(inset, x):
        pts = []
        for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for i in range(seg + 1):
                a = math.radians(a0 + 90 * i / seg)
                pts.append((cx * (w / 2 - r) + math.cos(a) * (r - inset), cy * (h / 2 - r) + math.sin(a) * (r - inset)))
        return [bm.verts.new((x + tilt * z, y, z)) for y, z in pts]
    soft = min(0.0016, d / 2)
    rings = [ring(0, 0), ring(0, d - soft), ring(soft * 0.35, d - soft * 0.35), ring(soft, d)]
    for a, b in zip(rings, rings[1:]):
        for i in range(len(a)):
            f = bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(a)], b[i]))
            f.material_index = mat
    bm.faces.new(rings[-1]).material_index = mat


# ---- the lamp
at = (*CENTRE, CEILING)
bm = bmesh.new()
lathe(bm, [(R - 0.004, 0), (R, -0.003), (R, -TALL + 0.004), (R - 0.0012, -TALL + 0.0012), (R - 0.004, -TALL), (R - 0.011, -TALL), (R - 0.0125, -TALL + 0.004)])
for z in (-0.012, -TALL + 0.012):  # the two gold lines
    lathe(bm, [(R - 0.0002, z + 0.0018), (R + 0.0011, z + 0.0012), (R + 0.0011, z - 0.0012), (R - 0.0002, z - 0.0018)], mat=1)
lamp = obj("ceiling_light", bm, [BLACK, GOLD], at)
bm = bmesh.new()
lathe(bm, [(R - 0.0125, -TALL + 0.004), (R * 0.8, -TALL + 0.0022), (R * 0.4, -TALL + 0.001), (0.004, -TALL + 0.0006)], close=True)
half, long = 0.0065, math.radians(17)  # the slits between them, four round the side
for turn in range(4):
    mid, n = math.radians(45 + 90 * turn), 20
    end = half / R
    up, low = [], []
    for i in range(n + 1):
        a = -long + 2 * long * i / n
        over = max(0.0, abs(a) - (long - end)) / end
        h = half * math.sqrt(max(0.0, 1 - over * over)) + 1e-5
        for row, s in ((up, 1), (low, -1)):
            row.append(bm.verts.new(((R + 0.0006) * math.cos(mid + a), (R + 0.0006) * math.sin(mid + a), -TALL / 2 + s * h)))
    for i in range(n):
        bm.faces.new((up[i], up[i + 1], low[i + 1], low[i]))
obj("ceiling_light__face", bm, [FACE], at, lamp)

# ---- the switch: a slim plate, one wide rocker, a small amber light that shows where it is in the dark
bm = bmesh.new()
slab(bm, *PLATE, 0.006, 0.009)
plate = obj("light_switch", bm, [WHITE], SWITCH)
bm = bmesh.new()
slab(bm, PLATE[0] - 0.022, PLATE[1] - 0.03, 0.0052, 0.004)
rocker = obj("light_switch__rocker", bm, [WHITE], (SWITCH[0] + 0.0052, SWITCH[1], SWITCH[2]), plate)
bm = bmesh.new()
slab(bm, 0.012, 0.0032, 0.0012, 0.0015)
obj("light_switch__led", bm, [LED], (SWITCH[0] + 0.0052 + 0.0046, SWITCH[1], SWITCH[2] - 0.034), rocker)

# ---- the file for the 3D room
os.makedirs(RAW, exist_ok=True)
sc = bpy.data.scenes.new("lights_export")
sc.collection.children.link(col)
vl = sc.view_layers[0]
vl.update()
win = bpy.context.window_manager.windows[0]
was = win.scene
win.scene = sc
bpy.ops.export_scene.gltf(filepath=os.path.join(RAW, "lights.glb"), export_format="GLB", use_active_scene=True, export_yup=True,
                          export_apply=True, export_animations=False, export_cameras=False, export_lights=False)
win.scene = was
bpy.data.scenes.remove(sc)
print("LIGHTS", sum(len(o.data.polygons) for o in col.objects), "faces", os.path.getsize(os.path.join(RAW, "lights.glb")), "bytes")
if "--save" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SAVED", bpy.data.filepath)
