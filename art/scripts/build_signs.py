"""The house's buttons and labels as wooden signs (owner, 2026-12-23, #125, #68: "replace the beige text boxes with
wood-textured, carved words", hung from one rail). Modelled and rendered here with the room's own oak, walnut and brass.

  Blender -b scene.blend --scene House2D --python art/scripts/build_signs.py -- [--save]

Its own scene, SignArt; rebuilt from nothing each time. Writes art/exports/signs/<mood>/{board_s,board_m,board_l,
board_lit_s,...,rail,eye}.png (gitignored), 4 px to a CSS pixel; scripts/compose-signs.ts makes the site's files from them.
Lengths are CSS pixels here: 1 Blender unit is 100 of them.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
SAVE = "--save" in sys.argv
U = 0.01
PX = 4  # rendered pixels to a CSS pixel
BOARDS = {"s": 96, "m": 176, "l": 320}
H = 44
RAIL = (1600, 14)

sc = bpy.data.scenes.get("SignArt")
if sc:
    for o in list(sc.collection.all_objects):
        bpy.data.objects.remove(o)
else:
    sc = bpy.data.scenes.new("SignArt")
for me in [m for m in bpy.data.meshes if m.users == 0 and m.name.startswith("sign_")]:
    bpy.data.meshes.remove(me)
bpy.context.window.scene = sc


def wood(name, source, scale, tint, rings, contrast):
    """The room's wood, its grain laid along the board at the size of a small sign, with a tree's darker rings drawn long
    through it (a sign this small shows only a few)."""
    m = bpy.data.materials.get(name)
    if m:
        bpy.data.materials.remove(m)
    img = next(n.image for n in bpy.data.materials[source].node_tree.nodes if n.type == "TEX_IMAGE" and "diff" in n.image.name)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    new, link = nt.nodes.new, nt.links.new
    p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    co, mp, tex = new("ShaderNodeTexCoord"), new("ShaderNodeMapping"), new("ShaderNodeTexImage")
    tex.image, tex.projection, tex.projection_blend = img, "BOX", 0.2
    mp.inputs["Scale"].default_value = (scale,) * 3
    link(co.outputs["Object"], mp.inputs["Vector"])
    link(mp.outputs["Vector"], tex.inputs["Vector"])
    bc = new("ShaderNodeBrightContrast")
    bc.inputs["Contrast"].default_value = contrast
    link(tex.outputs["Color"], bc.inputs["Color"])
    # the rings: noise stretched long along the board, cut into lines
    long, noise, ring, ramp = new("ShaderNodeMapping"), new("ShaderNodeTexNoise"), new("ShaderNodeMath"), new("ShaderNodeValToRGB")
    long.inputs["Scale"].default_value = (0.42, 1.0, 3.1)
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value, noise.inputs["Distortion"].default_value = 1.15, 2.5, 0.35
    mul = new("ShaderNodeMath")
    mul.operation, mul.inputs[1].default_value = "MULTIPLY", rings
    ring.operation = "FRACT"
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (0.68, 0.60, 0.52, 1), (1, 1, 1, 1)
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.0, 0.42
    last = ramp.color_ramp.elements.new(1.0)
    last.color = (0.87, 0.82, 0.76, 1)
    link(co.outputs["Object"], long.inputs["Vector"])
    link(long.outputs["Vector"], noise.inputs["Vector"])
    link(noise.outputs["Fac"], mul.inputs[0])
    link(mul.outputs[0], ring.inputs[0])
    link(ring.outputs[0], ramp.inputs["Fac"])

    def mix(a, b, k=1.0):
        n = new("ShaderNodeMix")
        n.data_type, n.blend_type = "RGBA", "MULTIPLY"
        n.inputs["Factor"].default_value = k
        link(a, n.inputs[6])
        if isinstance(b, tuple):
            n.inputs[7].default_value = (*b, 1)
        else:
            link(b, n.inputs[7])
        return n.outputs[2]

    link(mix(mix(bc.outputs["Color"], ramp.outputs["Color"], 0.8), tint), p.inputs["Base Color"])
    bump = new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.5, 0.012
    link(ramp.outputs["Color"], bump.inputs["Height"])
    link(bump.outputs["Normal"], p.inputs["Normal"])
    p.inputs["Roughness"].default_value = 0.5
    m.use_fake_user = True
    return m


GRAIN = {n: next(x for x in bpy.data.materials[n].node_tree.nodes if x.type == "TEX_IMAGE" and "diff" in x.image.name).image.size[:] for n in ("MAT_oak_lid", "MAT_walnut")}
print("GRAIN", GRAIN, flush=True)
OAK = wood("MAT_sign_board", "MAT_oak_lid", 0.45, (1.0, 0.85, 0.65), 7.0, 0.12)
WALNUT = wood("MAT_sign_rail", "MAT_walnut", 0.4, (0.80, 0.44, 0.25), 9.0, 0.1)
BRASS = bpy.data.materials["MAT_brass_satin"]


def slab(name, w, h, d, r, bevel, mat, at, groove=False):
    """A board facing the camera (-Y), its corners rounded by r, its front edges eased."""
    bm = bmesh.new()
    pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(9):
            a = math.radians(a0 + k * 90 / 8)
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    face = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in pts])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, verts=[v for v in top["geom"] if isinstance(v, bmesh.types.BMVert)], vec=(0, d, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    rim = [e for e in bm.edges if all(abs(v.co.y) < 1e-6 for v in e.verts)]
    bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=4, affect="EDGES", profile=0.6)
    if groove:
        front = max((f for f in bm.faces if abs(f.normal.y) > 0.99 and f.calc_center_median().y < d / 2), key=lambda f: f.calc_area())
        for thick, deep in ((0.022, 0.0), (0.007, 0.012), (0.007, -0.012)):  # in from the edge; down; and up again
            bmesh.ops.inset_region(bm, faces=[front], thickness=thick, depth=0.0, use_even_offset=True)
            for v in front.verts:
                v.co.y += deep
    bmesh.ops.translate(bm, verts=bm.verts, vec=at)  # (in the mesh, not the object: the grain is laid out from its origin)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    o["middle"] = at
    sc.collection.objects.link(o)
    mod = o.modifiers.new("flat", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    return o


things = {}
for i, (k, w) in enumerate(BOARDS.items()):
    # each cut from another part of the tree
    things[f"board_{k}"] = (slab(f"sign_board_{k}", w * U, H * U, 0.07, 0.07, 0.026, OAK, (i * 7.3 + 1.7, 0, -20 - i * 3.1), True), w, H)
things["rail"] = (slab("sign_rail", RAIL[0] * U, RAIL[1] * U, 0.09, 0.02, 0.02, WALNUT, (0, 0, -40)), *RAIL)

# the eye a board hangs by: a brass ring through a small screw eye, and the pin in the rail above it
bm = bmesh.new()


def torus(R, r, m):
    n, k = 40, 14
    v = [[bm.verts.new(m @ Vector(((R + r * math.cos(b)) * math.cos(a), r * math.sin(b), (R + r * math.cos(b)) * math.sin(a)))) for b in (j * math.tau / k for j in range(k))] for a in (i * math.tau / n for i in range(n))]
    for i in range(n):
        for j in range(k):
            bm.faces.new((v[i][j], v[(i + 1) % n][j], v[(i + 1) % n][(j + 1) % k], v[i][(j + 1) % k]))


torus(0.034, 0.0095, Matrix.Translation((0, -0.05, 0.036)))
torus(0.034, 0.0095, Matrix.Translation((0, -0.05, -0.022)) @ Matrix.Rotation(math.radians(62), 4, "Z"))
bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=0.016, matrix=Matrix.Translation((0, -0.07, 0.072)))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("sign_eye")
bm.to_mesh(me)
bm.free()
me.materials.append(BRASS)
me.shade_smooth()
eye = bpy.data.objects.new("sign_eye", me)
eye.location = (0, 0, -60)
sc.collection.objects.link(eye)
things["eye"] = (eye, 12, 20)

# ------------------------------------------------------------------ light and camera
world = bpy.data.worlds.get("SignArt") or bpy.data.worlds.new("SignArt")
world.use_nodes = True
sc.world = world
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
key = bpy.data.objects.new("sign_key", bpy.data.lights.new("sign_key", "SUN"))
sc.collection.objects.link(key)
key.rotation_euler = (math.radians(52), math.radians(-24), 0)  # from above, a little from the left
key.data.angle = math.radians(12)
cam = bpy.data.objects.new("CAM_sign", bpy.data.cameras.new("CAM_sign"))
sc.collection.objects.link(cam)
cam.data.type = "ORTHO"
cam.rotation_euler = (math.radians(90), 0, 0)
sc.camera = cam
r = sc.render
r.engine = "CYCLES"
r.film_transparent = True
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "8"
r.resolution_percentage = 100
sc.view_settings.view_transform = "Standard"
sc.view_settings.look = "None"
sc.cycles.samples, sc.cycles.use_denoising = 160, True
try:
    pf = bpy.context.preferences.addons["cycles"].preferences
    pf.compute_device_type = "METAL"
    pf.get_devices()
    for d in pf.devices:
        d.use = True
    sc.cycles.device = "GPU"
except Exception as e:  # noqa: BLE001  (the CPU does it too)
    print("GPU not used:", e)
MOODS = {"lamplit": ((1.0, 0.82, 0.64), 2.3, (0.72, 0.60, 0.52), 0.5), "daylight": ((1.0, 0.97, 0.92), 2.5, (0.82, 0.90, 1.0), 0.62)}
for mood, (sun, power, sky, amount) in MOODS.items():
    key.data.color, key.data.energy = sun, power
    bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = (*sky, 1), amount
    out = f"{REPO}/art/exports/signs/{mood}"
    os.makedirs(out, exist_ok=True)
    for name, (o, w, h) in things.items():
        for other, *_ in things.values():
            other.hide_render = other is not o
        r.resolution_x, r.resolution_y = (w * PX, h * PX) if name != "rail" else (w * 2, h * 2)
        cam.location = Vector(o.get("middle", o.location)) + Vector((0, -5, 0))
        cam.data.ortho_scale = max(w, h) * U
        r.filepath = f"{out}/{name}.png"
        bpy.ops.render.render(write_still=True, scene=sc.name)
        print("RENDERED", mood, name, flush=True)
for o, *_ in things.values():
    o.hide_render = False
if SAVE:
    bpy.context.window.scene = bpy.data.scenes["Room"]
    bpy.ops.wm.save_as_mainfile(filepath=f"{REPO}/scene.blend")
    print("SAVED", flush=True)
print("SIGNS DONE", flush=True)
