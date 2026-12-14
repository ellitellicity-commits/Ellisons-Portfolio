"""Loading scene (DESIGN.md, "Loading screen: the path to the house"; ASSETS.md, "Loading scene").

A fixed, eye-level view (CAM_loading, 1.65 m above the path, horizon at 45 to 50%) of a sandy
path rising gently to a small navy cottage on a little island: sakura trees on both sides
(the owner's choice, 2026-12-04, #33; fallen petals on the path) with gaps
that show the sea, flowers and grass out to the shore, sea at the horizon, a high sun on the left,
a few soft clouds, three birds and the signpost (the original street sign beside the path, its
words Blender letters; owner, 2026-12-13, #65).

The path, house and signpost stay inside the central 9:16 safe area so phones can use a
portrait crop of the same render. Collections are named after the 2D layers (ASSETS.md):
LOADING_sky, LOADING_sea, LOADING_house, LOADING_trees_back, LOADING_trees_left,
LOADING_trees_right, LOADING_path, LOADING_foreground, LOADING_signpost, LOADING_birds,
LOADING_petals_air (one petal tumbling through eight frames: the sprite for the petals that fall
from the trees to the grass on the page; owner, 2026-12-13).
Prototypes for instancing live in LOADING_library (excluded from render).

Run inside Blender:  exec(open(".../art/scripts/build_loading.py").read())
Rebuilds everything in the Loading scene; touches nothing in the other scenes.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector, noise

REPO = "/Users/eldigardonaz/Portfolio-Forge"
SCENE = bpy.data.scenes["Loading"]
rng = random.Random(1300)          # fixed seed: the scene is the same every rebuild

LENS = 28.0                        # 36 mm sensor width
EYE = 1.65
HOUSE_Y = 72.0                     # house at the vanishing point, ~10% of the frame height
SIGN_Y = 20.0                      # signpost: on the right verge beside the path (owner, 2026-12-13), far
                                   # enough that the phone crop shows the whole sign beside the path
SIGN_W = 2.0                       # the street sign's panel, arrow tab included (the original design): its
                                   # far end stays inside what a 360 px phone shows
PATH_HALF = 0.85


# ---------------------------------------------------------------- clean up
def wipe_scene():
    """The Loading scene holds only what this script builds."""
    for o in list(SCENE.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in list(bpy.data.collections):
        if coll.name.startswith("LOADING_"):
            bpy.data.collections.remove(coll)
    for me in list(bpy.data.meshes):
        if me.users == 0 and me.name.startswith("loading"):
            bpy.data.meshes.remove(me)
    for store in (bpy.data.cameras, bpy.data.lights):
        for d in list(store):
            if d.users == 0 and ("loading" in d.name):
                store.remove(d)
    for ng in list(bpy.data.node_groups):
        if ng.name.startswith("GN_loading_"):
            bpy.data.node_groups.remove(ng)


wipe_scene()


def collection(name, parent=None, render=True):
    c = bpy.data.collections.new(name)
    (parent or SCENE.collection).children.link(c)
    c.hide_render = not render
    return c


C = {n: collection("LOADING_" + n) for n in (
    "sky", "sea", "house", "trees_back", "trees_left", "trees_right",
    "path", "foreground", "signpost", "lamps", "birds", "petals_air")}
LIB = collection("LOADING_library", render=False)
SCENE.view_layers[0].layer_collection.children["LOADING_library"].exclude = True


# ---------------------------------------------------------------- materials
def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1.0,)


def principled(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def new_mat(name):
    m = bpy.data.materials.get(name)
    if m:
        bpy.data.materials.remove(m)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m


def flat_mat(name, hexcol, rough=0.7, sheen=0.0, coat=0.0, subsurface=0.0, emission=0.0):
    m = new_mat(name)
    b = principled(m)
    b.inputs["Base Color"].default_value = srgb(hexcol)
    b.inputs["Roughness"].default_value = rough
    if sheen:
        b.inputs["Sheen Weight"].default_value = sheen
    if coat:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.2
    if subsurface:
        b.inputs["Subsurface Weight"].default_value = subsurface
        b.inputs["Subsurface Radius"].default_value = (0.6, 0.6, 0.6)
    if emission:
        b.inputs["Emission Color"].default_value = srgb(hexcol)
        b.inputs["Emission Strength"].default_value = emission
    m.diffuse_color = srgb(hexcol)
    return m


def noise_mix_mat(name, hex_a, hex_b, scale, rough=0.8, bump=0.0, attr=None, hex_attr=None):
    """Two-tone noise material; optional color attribute that blends a third color in."""
    m = new_mat(name)
    nt = m.node_tree
    b = principled(m)
    b.inputs["Roughness"].default_value = rough
    tex = nt.nodes.new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = scale
    tex.inputs["Detail"].default_value = 4.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = srgb(hex_a)
    ramp.color_ramp.elements[1].color = srgb(hex_b)
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[1].position = 0.65
    nt.links.new(tex.outputs["Fac"], ramp.inputs["Fac"])
    col_out = ramp.outputs["Color"]
    if attr:
        a = nt.nodes.new("ShaderNodeAttribute")
        a.attribute_name = attr
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        nt.links.new(a.outputs["Fac"], mix.inputs[0])
        nt.links.new(col_out, mix.inputs[6])
        mix.inputs[7].default_value = srgb(hex_attr)
        col_out = mix.outputs[2]
    nt.links.new(col_out, b.inputs["Base Color"])
    if bump:
        bn = nt.nodes.new("ShaderNodeBump")
        bn.inputs["Strength"].default_value = bump
        nt.links.new(tex.outputs["Fac"], bn.inputs["Height"])
        nt.links.new(bn.outputs["Normal"], b.inputs["Normal"])
    m.diffuse_color = srgb(hex_a)
    return m


M = {
    # island: fresh greens, warm sand (render palette, not UI tokens)
    "grass_ground": noise_mix_mat("MAT_ld_grass_ground", "#5E9E3F", "#7DB54E", 0.35, 0.9, 0.2,
                                  attr="path", hex_attr="#E6BF82"),
    "grass_blade": flat_mat("MAT_ld_grass_blade", "#7DBB4A", 0.55, subsurface=0.3),
    "grass_blade_dark": flat_mat("MAT_ld_grass_blade_dark", "#5E9E3A", 0.55, subsurface=0.3),
    "stem": flat_mat("MAT_ld_flower_stem", "#4E8A35", 0.6),
    "petal_red": flat_mat("MAT_ld_petal_lamp_red", "#B3261E", 0.5, sheen=0.3),
    "petal_yellow": flat_mat("MAT_ld_petal_pastel_yellow", "#FFD166", 0.5, sheen=0.3),
    "petal_pink": flat_mat("MAT_ld_petal_pastel_pink", "#F9C6D5", 0.5, sheen=0.3),
    "petal_chambray": flat_mat("MAT_ld_petal_chambray", "#8FB0C6", 0.5, sheen=0.3),
    "flower_eye": flat_mat("MAT_ld_flower_eye", "#E8B03A", 0.6),
    "sea": flat_mat("MAT_ld_sea", "#1F8F95", 0.38),
    "far_island": noise_mix_mat("MAT_ld_far_island", "#4F8C4A", "#6A9E58", 0.08, 0.95),
    "bark": noise_mix_mat("MAT_ld_bark", "#6B4A32", "#80593C", 2.0, 0.9, 0.3),
    # sakura (owner, 2026-12-04, #33): soft pink and pinkish-white blossom, dark gnarled bark
    "blossom_pink": None,      # built by blossom_mat() below (needs srgb and principled)
    "blossom_white": None,
    "sakura_bark": noise_mix_mat("MAT_ld_sakura_bark", "#3E302C", "#56433C", 3.0, 0.85, 0.4),
    "petal": flat_mat("MAT_ld_fallen_petal", "#FBD6E1", 0.55, sheen=0.4, subsurface=0.5, emission=0.25),
    "leaf_a": noise_mix_mat("MAT_ld_leaves_a", "#4E9A3C", "#6CB04A", 0.9, 0.75, 0.25),
    "leaf_b": noise_mix_mat("MAT_ld_leaves_b", "#3F7F37", "#5A9640", 0.9, 0.75, 0.25),
    "leaf_c": noise_mix_mat("MAT_ld_leaves_c", "#5FA845", "#86BE58", 0.9, 0.75, 0.25),
    # cottage: matches the bedroom (navy siding, linen trim, oak shingles, the bedroom window)
    "siding": flat_mat("MAT_ld_siding_navy", "#1E2B38", 0.6),
    "trim": flat_mat("MAT_ld_trim_linen", "#F1E9DC", 0.55),
    "shingle": noise_mix_mat("MAT_ld_shingle_oak", "#B98A57", "#A47646", 6.0, 0.8, 0.35),
    "glass": flat_mat("MAT_ld_window_glass", "#7FA6BF", 0.08),
    "curtain": flat_mat("MAT_ld_curtain_linen", "#F1E9DC", 0.85, sheen=0.3, subsurface=0.1),
    "stone": flat_mat("MAT_ld_foundation", "#9A9489", 0.85),
    "room_dim": flat_mat("MAT_ld_room_dim", "#3A3128", 0.9),
    "door": flat_mat("MAT_ld_door_lamp_red", "#B3261E", 0.45, coat=0.3),   # room-lamp: the way in
    "brass": flat_mat("MAT_ld_door_brass", "#C9A45C", 0.3),
    "step": flat_mat("MAT_ld_door_step", "#B9B2A6", 0.85),
    # signpost (DESIGN.md tokens)
    "pole": flat_mat("MAT_ld_sign_pole", "#8E969D", 0.35),
    "sign_green": flat_mat("MAT_ld_sign_green", "#7CC644", 0.45),
    "sign_panel": flat_mat("MAT_ld_sign_panel", "#2F3A45", 0.5),
    "sign_arrow": flat_mat("MAT_ld_sign_arrow", "#1F2A33", 0.5),
    "sign_border": flat_mat("MAT_ld_sign_border", "#F3ECE0", 0.5),
    # sky
    "bird_body": flat_mat("MAT_ld_bird_body", "#F4F1EA", 0.7),
    "bird_wing": flat_mat("MAT_ld_bird_wing", "#5C6670", 0.7),
    "beak": flat_mat("MAT_ld_bird_beak", "#E8A13A", 0.6),
}


# ---------------------------------------------------------------- mesh helpers
# (blossom materials are made once the helpers below exist; see blossom_mat)
def mesh_obj(name, bm, mats, coll, smooth=False, bevel=0.0, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(50))
    o = bpy.data.objects.new(name, me)
    o.location = loc
    coll.objects.link(o)
    if bevel:
        md = o.modifiers.new("Bevel", "BEVEL")
        md.width = bevel
        md.segments = 3
        md.limit_method = "ANGLE"
    return o


def add_box(bm, mn, mx, mat_index=0):
    c = [(a + b) / 2 for a, b in zip(mn, mx)]
    s = [b - a for a, b in zip(mn, mx)]
    r = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*s, 1.0)))
    for f in {f for v in r["verts"] for f in v.link_faces}:
        f.material_index = mat_index
    return r["verts"]


def add_sphere(bm, center, radii, subdiv=2, mat_index=0, wobble=0.0, seed=0):
    r = bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    for v in r["verts"]:
        n = v.co.copy()
        if wobble:
            n *= 1.0 + wobble * noise.noise(n * 1.7 + Vector((seed, seed * 0.37, 0)))
        v.co = Vector((center[0] + n.x * radii[0], center[1] + n.y * radii[1], center[2] + n.z * radii[2]))
    for f in {f for v in r["verts"] for f in v.link_faces}:
        f.material_index = mat_index
        f.smooth = True
    return r["verts"]


def add_cyl(bm, center, r1, r2, depth, segs=16, mat_index=0):
    r = bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r1, radius2=r2, depth=depth,
                              matrix=Matrix.Translation(center))
    for f in {f for v in r["verts"] for f in v.link_faces}:
        f.material_index = mat_index
    return r["verts"]


# ---------------------------------------------------------------- island height
def smoothstep(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def path_x(y):
    """The path runs straight ahead, with a barely-there sway so it reads as worn, not paved."""
    return 0.25 * math.sin(y * 0.045) * smoothstep(8, 40, y)


def ground(x, y):
    """A long, narrow island: a ridge along the path that rises gently to the house and falls
    to the sea on both sides and just past the house, so the sea shows through the tree gaps."""
    rise = 0.5 + 2.6 * smoothstep(6, HOUSE_Y - 6, y)                 # the path climbs ~2.6 m
    half_w = 20 + 10 * smoothstep(0, 60, y)                           # island half-width
    side = 1.0 - smoothstep(half_w * 0.45, half_w, abs(x))
    ends = (1.0 - smoothstep(HOUSE_Y + 14, HOUSE_Y + 34, y)) * smoothstep(-60, -35, y)
    h = rise * side * ends
    h += 0.35 * noise.noise(Vector((x * 0.05, y * 0.05, 0.3))) * side * ends
    on_path = 1.0 - smoothstep(PATH_HALF * 0.7, PATH_HALF * 1.25, abs(x - path_x(y)))
    on_path *= 1.0 - smoothstep(HOUSE_Y - 6, HOUSE_Y - 2, y)
    h -= 0.03 * on_path
    return h - 0.6 * (1 - side * ends), on_path


# ---------------------------------------------------------------- terrain
def build_terrain():
    bm = bmesh.new()
    xs = [(-60 + i * 1.0) for i in range(121)]
    # finer rows near the camera, coarser far away
    ys, y = [], -20.0
    while y <= 140:
        ys.append(y)
        y += 0.25 if y < 20 else (0.6 if y < 60 else 1.2)
    # finer columns near the path
    xs = sorted(set([round(v, 3) for v in xs] + [round(-6 + i * 0.25, 3) for i in range(49)]))
    grid, path_vals = [], []
    for yy in ys:
        row = []
        for xx in xs:
            h, p = ground(xx, yy)
            row.append(bm.verts.new((xx, yy, h)))
            path_vals.append(p)
        grid.append(row)
    for j in range(len(ys) - 1):
        for i in range(len(xs) - 1):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    for f in bm.faces:
        f.smooth = True
    o = mesh_obj("loading__island", bm, [M["grass_ground"]], C["path"], smooth=True)
    me = o.data
    attr = me.color_attributes.new("path", "FLOAT_COLOR", "POINT")
    verge = me.attributes.new("verge", "FLOAT", "POINT")
    lawn = me.attributes.new("lawn", "FLOAT", "POINT")
    for v in me.vertices:
        p = path_vals[v.index]
        attr.data[v.index].color = (p, p, p, 1.0)
        x, yv = v.co.x, v.co.y
        d = abs(x - path_x(yv))
        near_path = 1.0 - smoothstep(4.0, 9.0, d)
        on_land = 1.0 if v.co.z > 0.25 else 0.0
        verge.data[v.index].value = (1.0 - p) * near_path * on_land * (1.0 - smoothstep(HOUSE_Y - 14, HOUSE_Y - 4, yv))
        lawn.data[v.index].value = lawn_at(v.co.x, yv, v.co.z, p)
    return o


def lawn_at(x, y, z, p):
    """Where the grass grows: all the land, out to the shore on both sides (owner, 2026-12-13: "there
    are grass patches on the side that haven't been covered"), thinning to 45% past 9 m from the
    path, where the camera sees the lawn edge-on and fewer blades still cover it, and stopping short
    of the cottage."""
    d = abs(x - path_x(y))
    on_land = smoothstep(0.03, 0.12, z)
    far = 1.0 - 0.55 * smoothstep(7.0, 11.0, d)
    return (1.0 - p) * on_land * far * (1.0 - smoothstep(HOUSE_Y - 10, HOUSE_Y - 4, y))


def build_sea():
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=3000)
    sea = mesh_obj("loading__sea", bm, [M["sea"]], C["sea"])
    # gentle waves as a bump, never a texture you can read
    nt = M["sea"].node_tree
    b = principled(M["sea"])
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 0.6
    wave.inputs["Distortion"].default_value = 4.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    # far island, low on the horizon to the left
    bm = bmesh.new()
    add_sphere(bm, (0, 0, 0), (140, 60, 9), subdiv=4, wobble=0.25, seed=3)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1], context="VERTS")
    mesh_obj("loading__far_island", bm, [M["far_island"]], C["sea"], smooth=True, loc=(-520, 1150, -2))
    return sea


# ---------------------------------------------------------------- cottage
def build_house():
    principled(M["glass"]).inputs["Transmission Weight"].default_value = 0.85   # curtains show through
    root = bpy.data.objects.new("loading_house", None)
    C["house"].objects.link(root)
    gx = path_x(HOUSE_Y)
    root.location = (gx, HOUSE_Y, ground(gx, HOUSE_Y)[0] + 0.02)
    W, D, WALL = 5.6, 5.0, 3.2              # gable end faces the path
    bm = bmesh.new()
    add_box(bm, (-W / 2 - 0.1, -D / 2 - 0.1, -0.4), (W / 2 + 0.1, D / 2 + 0.1, 0.3), 1)   # foundation
    add_box(bm, (-W / 2, -D / 2, 0.3), (W / 2, D / 2, WALL), 0)
    # gable triangle
    ridge = WALL + 2.1
    v = [bm.verts.new(p) for p in [(-W / 2, -D / 2, WALL), (W / 2, -D / 2, WALL), (0, -D / 2, ridge),
                                    (-W / 2, D / 2, WALL), (W / 2, D / 2, WALL), (0, D / 2, ridge)]]
    for f in [(v[0], v[1], v[2]), (v[5], v[4], v[3]), (v[0], v[2], v[5], v[3]), (v[1], v[4], v[5], v[2])]:
        bm.faces.new(f).material_index = 0
    body = mesh_obj("loading_house__body", bm, [M["siding"], M["stone"]], C["house"], bevel=0.03)
    body.parent = root
    # clapboard siding as horizontal grooves (bump from a wave texture in object space)
    nt = M["siding"].node_tree
    b = principled(M["siding"])
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Z"
    wave.wave_profile = "SAW"
    wave.inputs["Scale"].default_value = 0.55
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])

    # roof: two shingled slabs with an overhang
    bm = bmesh.new()
    over, th = 0.45, 0.14
    run = W / 2 + over
    pitch = math.atan2(ridge - WALL, W / 2)
    slab_len = run / math.cos(pitch)
    for side in (-1, 1):
        r = add_box(bm, (0, -D / 2 - over, 0), (slab_len, D / 2 + over, th), 0)
        rot = Matrix.Rotation(pitch, 4, "Y")              # +pitch about Y slopes +X downward
        if side < 0:
            rot = Matrix.Rotation(math.pi, 4, "Z") @ rot
        bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0, ridge + 0.02)) @ rot, verts=r)
    roof = mesh_obj("loading_house__roof", bm, [M["shingle"]], C["house"], bevel=0.025)
    roof.parent = root
    # shingle courses: brick texture bump in object space
    nt = M["shingle"].node_tree
    b = principled(M["shingle"])
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.inputs["Scale"].default_value = 3.0
    brick.inputs["Mortar Size"].default_value = 0.015
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.4
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])

    # linen trim: corner boards, fascia along the gable, sill band
    bm = bmesh.new()
    fy = -D / 2 - 0.04
    for sx in (-1, 1):
        add_box(bm, (sx * W / 2 - 0.12, fy - 0.02, 0.3), (sx * W / 2 + 0.12, fy + 0.1, WALL), 0)
    for side in (-1, 1):
        r = add_box(bm, (0, -0.07, -0.09), (math.hypot(W / 2 + 0.3, ridge - WALL + 0.2), 0.07, 0.09), 0)
        ang = math.atan2(ridge - WALL, W / 2)
        m = Matrix.Translation((0, -D / 2 - 0.45, ridge + 0.05)) @ Matrix.Rotation(math.pi if side < 0 else 0, 4, "Z") \
            @ Matrix.Rotation(ang, 4, "Y")
        bmesh.ops.transform(bm, matrix=m, verts=r)
    add_box(bm, (-W / 2, fy - 0.03, 0.28), (W / 2, fy + 0.06, 0.42), 0)
    trim = mesh_obj("loading_house__trim", bm, [M["trim"]], C["house"], bevel=0.015)
    trim.parent = root

    # the bedroom window: double-hung sash, linen casing, curtains inside. Like the owner's house
    # (2026-12-04): the door is in line with the path and the window is to its left, seen from the path
    wx, wz, ww, wh = -1.6, 1.75, 1.0, 1.3
    wf = -D / 2                                   # wall face; everything below sits in front of it
    bm = bmesh.new()
    t = 0.09
    add_box(bm, (wx - ww / 2 - t, wf - 0.13, wz - wh / 2 - t), (wx + ww / 2 + t, wf, wz - wh / 2), 0)       # sill
    add_box(bm, (wx - ww / 2 - t, wf - 0.10, wz + wh / 2), (wx + ww / 2 + t, wf, wz + wh / 2 + t), 0)       # head
    for sx in (-1, 1):
        add_box(bm, (wx + sx * ww / 2 - (t if sx < 0 else 0), wf - 0.10, wz - wh / 2),
                (wx + sx * ww / 2 + (t if sx > 0 else 0), wf, wz + wh / 2), 0)
    add_box(bm, (wx - ww / 2, wf - 0.085, wz - 0.025), (wx + ww / 2, wf - 0.06, wz + 0.025), 0)          # meeting rail
    add_box(bm, (wx - 0.018, wf - 0.08, wz - wh / 2), (wx + 0.018, wf - 0.06, wz + wh / 2), 0)            # mullion
    casing = mesh_obj("loading_house__window_casing", bm, [M["trim"]], C["house"], bevel=0.008)
    casing.parent = root
    bm = bmesh.new()
    add_box(bm, (wx - ww / 2, wf - 0.06, wz - wh / 2), (wx + ww / 2, wf - 0.055, wz + wh / 2), 0)
    glass = mesh_obj("loading_house__window_glass", bm, [M["glass"]], C["house"])
    glass.parent = root
    bm = bmesh.new()
    add_box(bm, (wx - ww / 2, wf - 0.012, wz - wh / 2), (wx + ww / 2, wf - 0.004, wz + wh / 2), 0)
    room = mesh_obj("loading_house__window_room", bm, [M["room_dim"]], C["house"])
    room.parent = root
    bm = bmesh.new()
    for x0, x1 in ((wx - ww / 2, wx - ww / 2 + 0.28), (wx + ww / 2 - 0.28, wx + ww / 2)):
        add_box(bm, (x0, wf - 0.04, wz - wh / 2 + 0.04), (x1, wf - 0.02, wz + wh / 2 - 0.02), 0)
    cur = mesh_obj("loading_house__curtains", bm, [M["curtain"]], C["house"], bevel=0.008)
    cur.parent = root
    # the front door at x = 0, which is where the path arrives (the root sits on the path's line):
    # four raised panels, linen casing, brass knob, a stone step
    dw, dh, z0 = 0.96, 2.05, 0.3
    bm = bmesh.new()
    add_box(bm, (-dw / 2, wf - 0.05, z0), (dw / 2, wf - 0.005, z0 + dh), 0)
    for px in (-1, 1):
        for pz, ph in ((z0 + 0.18, 0.78), (z0 + 1.08, 0.78)):
            cx = px * dw / 4
            add_box(bm, (cx - 0.17, wf - 0.07, pz), (cx + 0.17, wf - 0.05, pz + ph), 0)
    door = mesh_obj("loading_house__door", bm, [M["door"]], C["house"], bevel=0.008)
    door.parent = root
    bm = bmesh.new()
    t = 0.11
    for sx in (-1, 1):
        add_box(bm, (sx * dw / 2 - (t if sx < 0 else 0), wf - 0.09, z0), (sx * dw / 2 + (t if sx > 0 else 0), wf, z0 + dh), 0)
    add_box(bm, (-dw / 2 - t - 0.04, wf - 0.11, z0 + dh), (dw / 2 + t + 0.04, wf, z0 + dh + 0.14), 0)    # head
    add_box(bm, (-dw / 2 - t - 0.08, wf - 0.15, z0 + dh + 0.14), (dw / 2 + t + 0.08, wf, z0 + dh + 0.19), 0)  # cap
    dcase = mesh_obj("loading_house__door_casing", bm, [M["trim"]], C["house"], bevel=0.008)
    dcase.parent = root
    bm = bmesh.new()
    add_sphere(bm, (dw / 2 - 0.12, wf - 0.11, z0 + 1.0), (0.04, 0.04, 0.04), subdiv=2)
    knob = mesh_obj("loading_house__door_knob", bm, [M["brass"]], C["house"], smooth=True)
    knob.parent = root
    bm = bmesh.new()
    add_box(bm, (-0.8, wf - 0.55, -0.1), (0.8, wf, z0 - 0.02), 0)        # where the path arrives
    step = mesh_obj("loading_house__step", bm, [M["step"]], C["house"], bevel=0.02)
    step.parent = root
    return root


# ---------------------------------------------------------------- trees (instanced)
def tree_round(name, leaf):
    bm = bmesh.new()
    add_cyl(bm, (0, 0, 1.4), 0.22, 0.14, 2.8, segs=10, mat_index=0)
    for i in range(7):
        a = i / 7 * math.tau
        rr = 0.9 if i else 0.0
        c = (math.cos(a) * rr, math.sin(a) * rr, 3.6 + rng.uniform(-0.3, 0.6))
        s = rng.uniform(1.2, 1.7)
        add_sphere(bm, c, (s, s, s * 0.85), subdiv=3, mat_index=1, wobble=0.18, seed=i + 7)
    add_sphere(bm, (0, 0, 4.4), (1.5, 1.5, 1.2), subdiv=2, mat_index=1, wobble=0.18, seed=31)
    o = mesh_obj(name, bm, [M["bark"], M[leaf]], LIB, smooth=True)
    return o


def tree_pine(name, leaf):
    bm = bmesh.new()
    add_cyl(bm, (0, 0, 1.0), 0.18, 0.12, 2.0, segs=10, mat_index=0)
    for i, (z, r) in enumerate([(1.9, 1.5), (3.0, 1.2), (4.0, 0.9), (4.8, 0.55)]):
        add_cyl(bm, (0, 0, z), r, 0.12, 1.6 - i * 0.18, segs=16, mat_index=1)
    o = mesh_obj(name, bm, [M["bark"], M[leaf]], LIB, smooth=True, bevel=0.06)
    return o


def tube(bm, pts, radii, ring, mat_index=0):
    """A tapered tube along a polyline (parallel-transported frame, so it never twists)."""
    rings, prev_n = [], None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = t.orthogonal().normalized() if prev_n is None else (prev_n - t * prev_n.dot(t)).normalized()
        prev_n = n
        b = t.cross(n)
        rings.append([bm.verts.new(p + (n * math.cos(a) + b * math.sin(a)) * radii[i])
                      for a in (k / ring * math.tau for k in range(ring))])
    for i in range(len(rings) - 1):
        for k in range(ring):
            f = bm.faces.new((rings[i][k], rings[i][(k + 1) % ring], rings[i + 1][(k + 1) % ring], rings[i + 1][k]))
            f.material_index = mat_index
            f.smooth = True


# per level: trunk, limbs, branches, twigs
SEGS = [7, 6, 5, 3]
RING = [12, 8, 6, 4]
WANDER = [0.08, 0.16, 0.24, 0.30]
DROOP = [0.0, 0.05, 0.11, 0.14]          # the outer wood arches over, as in the reference
TAPER = [0.55, 0.40, 0.35, 0.3]


def grow(bm, r, p, d, length, radius, level, twigs):
    """One branch, then its children: sakura limbs spread wide and low, the outer wood droops."""
    pts, cur, dd = [p.copy()], p.copy(), d.copy()
    for _ in range(SEGS[level]):
        jit = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1))) * WANDER[level]
        dd = (dd + jit + Vector((0, 0, -DROOP[level]))).normalized()
        cur = cur + dd * (length / SEGS[level])
        pts.append(cur.copy())
    tip = radius * TAPER[level]
    radii = [radius + (tip - radius) * (i / SEGS[level]) for i in range(len(pts))]
    tube(bm, pts, radii, RING[level])
    if level == 3:
        twigs.append(pts)
        return
    if level == 2:
        twigs.append(pts[len(pts) // 2:])          # blossom on the outer half of branches too
    count = [r.randint(4, 5), r.randint(3, 4), r.randint(4, 5)][level]
    for c in range(count):
        if level == 0:                                # limbs fan out from the top of the trunk
            a = c / count * math.tau + r.uniform(-0.3, 0.3)
            tilt = math.radians(r.uniform(24, 42))      # limbs climb before they spread
            cd = Vector((math.cos(a) * math.sin(tilt), math.sin(a) * math.sin(tilt), math.cos(tilt)))
            at = len(pts) - 1 - (c % 2)
        else:
            at = r.randint(len(pts) // 2, len(pts) - 1)
            base = (pts[at] - pts[at - 1]).normalized()
            axis = base.orthogonal().normalized()
            axis.rotate(Quaternion(base, r.uniform(0, math.tau)))
            cd = base.copy()
            cd.rotate(Quaternion(axis, math.radians(r.uniform(28, 52))))
            cd = (cd + Vector((0, 0, 0.12))).normalized()
        clen = [r.uniform(2.8, 3.6), r.uniform(1.5, 2.1), r.uniform(0.6, 0.95)][level]
        crad = min(radii[at] * 0.8, [0.14, 0.05, 0.018][level])
        grow(bm, r, pts[at], cd, clen, crad, level + 1, twigs)


def tree_sakura(name, blossom, seed):
    """A sakura grown branch by branch: a short gnarled trunk, four or five limbs spreading wide,
    branches and twigs off each, and blossom in small clusters along every twig, with gaps where
    the branches and the sky show through. Wider than it is tall."""
    r = random.Random(seed)
    bm = bmesh.new()
    twigs = []
    grow(bm, r, Vector((0, 0, -0.2)), Vector((r.uniform(-0.1, 0.1), r.uniform(-0.1, 0.1), 1)).normalized(),
         r.uniform(2.3, 2.9), 0.28, 0, twigs)
    k = 0
    for tw in twigs:
        # lacy blossom: many small clusters strung along each twig (the reference reads as lace)
        for i, q in enumerate(tw[1:], start=1):
            prev = tw[i - 1]
            for _ in range(r.randint(2, 3)):
                at = prev.lerp(q, r.uniform(0.2, 1.0))
                rad = r.uniform(0.08, 0.15) * (1.2 if i == len(tw) - 1 else 1.0)
                off = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-0.8, 0.6))) * 0.1
                add_sphere(bm, at + off, (rad, rad, rad * 0.85), subdiv=2, mat_index=1,
                           wobble=0.3, seed=seed * 101 + k)
                k += 1
        if r.random() < 0.35:                         # a cluster hanging under the twig's end
            add_sphere(bm, tw[-1] + Vector((0, 0, -0.28)), (0.16, 0.16, 0.22), subdiv=2, mat_index=1,
                       wobble=0.3, seed=seed * 131 + k)
            k += 1
    o = mesh_obj(name, bm, [M["sakura_bark"], M[blossom]], LIB, smooth=True)
    print(name, "twigs", len(twigs), "clusters", k, "faces", len(o.data.polygons))
    return o


def blossom_mat(name, deep, light):
    """Blossom: a Voronoi cell per floret (pale centre, deeper pink edge), light passing through."""
    m = new_mat(name)
    nt = m.node_tree
    b = principled(m)
    b.inputs["Roughness"].default_value = 0.65
    b.inputs["Subsurface Weight"].default_value = 0.6       # sun glows through the blossom
    b.inputs["Subsurface Radius"].default_value = (0.08, 0.05, 0.05)
    b.inputs["Sheen Weight"].default_value = 0.4
    tc = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 24.0
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.05, srgb(light)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.6, srgb(deep)
    nt.links.new(vor.outputs["Distance"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.6
    nt.links.new(vor.outputs["Distance"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    m.diffuse_color = srgb(light)
    return m


def tree_bush(name, leaf):
    bm = bmesh.new()
    add_cyl(bm, (0, 0, 0.5), 0.14, 0.1, 1.0, segs=8, mat_index=0)
    for i in range(5):
        a = i / 5 * math.tau
        add_sphere(bm, (math.cos(a) * 0.6, math.sin(a) * 0.6, 1.6 + rng.uniform(-0.2, 0.3)),
                   (1.0, 1.0, 0.85), subdiv=2, mat_index=1, wobble=0.2, seed=i + 50)
    add_sphere(bm, (0, 0, 2.1), (1.1, 1.1, 0.9), subdiv=2, mat_index=1, wobble=0.2, seed=77)
    return mesh_obj(name, bm, [M["bark"], M[leaf]], LIB, smooth=True)


def build_trees():
    # sakura along the path (owner's choice), with a few low green bushes for contrast
    M["blossom_pink"] = blossom_mat("MAT_ld_blossom_pink", "#EBA0BA", "#FBDDE7")
    M["blossom_white"] = blossom_mat("MAT_ld_blossom_white", "#F2B7CA", "#FFF0F4")
    protos = [tree_sakura("loading_proto__sakura_a", "blossom_pink", 1),
              tree_sakura("loading_proto__sakura_b", "blossom_white", 2),
              tree_sakura("loading_proto__sakura_c", "blossom_pink", 3),
              tree_bush("loading_proto__bush", "leaf_a")]
    weights = [4, 3, 3, 0]
    # gaps (y ranges) where the sea shows through, different on each side
    gaps = {-1: [(19, 25), (35, 41)], 1: [(24, 30), (42, 48)]}
    n = 0
    for side in (-1, 1):
        y = 11.0
        while y < HOUSE_Y - 14:
            if any(a <= y <= b for a, b in gaps[side]):
                y += 1.5
                continue
            for row in range(2):
                # wider canopies: rows further out, and further still near the house (focal point)
                x = path_x(y) + side * (5.0 + row * 4.0 + rng.uniform(0, 2.0) + 2.5 * smoothstep(30, 55, y))
                if abs(x) > 15:
                    continue
                proto = rng.choices(protos, weights)[0]
                o = bpy.data.objects.new(f"loading_tree_{n:03d}", proto.data)
                gz, _ = ground(x, y)
                o.location = (x, y + rng.uniform(-1.0, 1.0), gz - 0.05)
                o.rotation_euler = (0, 0, rng.uniform(0, math.tau))
                s = rng.uniform(0.85, 1.1) * (1.0 + 0.2 * smoothstep(40, 80, y))
                o.scale = (s, s, s * rng.uniform(0.92, 1.1))
                key = "trees_back" if y > 36 else ("trees_left" if side < 0 else "trees_right")
                C[key].objects.link(o)
                n += 1
            y += rng.uniform(3.2, 5.0)
    # a few trees around the house, never in front of it
    for x, y in [(-7.5, HOUSE_Y + 3), (6.8, HOUSE_Y + 5)]:
        o = bpy.data.objects.new(f"loading_tree_{n:03d}", rng.choice(protos[:2]).data)
        o.location = (x, y, ground(x, y)[0] - 0.05)
        o.rotation_euler = (0, 0, rng.uniform(0, math.tau))
        C["trees_back"].objects.link(o)
        n += 1
    return n


# ---------------------------------------------------------------- grass and flowers
def grass_clump(name, mat_key):
    bm = bmesh.new()
    for i in range(22):                      # a short, fine lawn: many thin blades
        a = rng.uniform(0, math.tau)
        r0 = rng.uniform(0, 0.06)
        base = Vector((math.cos(a) * r0, math.sin(a) * r0, 0))
        h = rng.uniform(0.07, 0.17)
        lean = Vector((math.cos(a), math.sin(a), 0)) * rng.uniform(0.02, 0.06)
        w = 0.0055
        side = Vector((-math.sin(a), math.cos(a), 0)) * w
        segs = 4
        prev = None
        for s in range(segs + 1):
            t = s / segs
            c = base + lean * (t * t) + Vector((0, 0, h * t))
            k = 1.0 - t * 0.9
            l = bm.verts.new(c - side * k)
            r = bm.verts.new(c + side * k)
            if prev:
                bm.faces.new((prev[0], prev[1], r, l))
            prev = (l, r)
    for f in bm.faces:
        f.smooth = True
    return mesh_obj(name, bm, [M[mat_key]], LIB_GRASS, smooth=True)


def flower(name, petal_key):
    bm = bmesh.new()
    h = rng.uniform(0.14, 0.22)              # flowers stand just above the lawn
    add_cyl(bm, (0, 0, h / 2), 0.006, 0.005, h, segs=6, mat_index=0)
    for i in range(5):
        a = i / 5 * math.tau
        pv = add_sphere(bm, (0.032, 0.0, h + 0.004), (0.032, 0.019, 0.007), subdiv=1, mat_index=1)
        bmesh.ops.rotate(bm, verts=pv, cent=(0, 0, h), matrix=Matrix.Rotation(a, 3, "Z"))
    add_sphere(bm, (0, 0, h + 0.01), (0.015, 0.015, 0.011), subdiv=1, mat_index=2)
    return mesh_obj(name, bm, [M["stem"], M[petal_key], M["flower_eye"]], LIB_GRASS, smooth=True)


def build_scatter(terrain):
    for i in range(3):
        # Collection Info orders children by name: "a_" grass gets indices 0-2, "b_" flowers 3-6
        grass_clump(f"loading_proto__a_grass_{i}", "grass_blade" if i != 1 else "grass_blade_dark")
    for key in ("petal_red", "petal_yellow", "petal_pink", "petal_chambray"):
        flower("loading_proto__b_flower_" + key.split("_", 1)[1], key)

    # fallen petals, mostly on the path and close to it, thinning toward the house
    bm = bmesh.new()
    add_sphere(bm, (0, 0, 0.006), (0.032, 0.022, 0.004), subdiv=1)
    petal = mesh_obj("loading_proto__petal", bm, [M["petal"]], LIB_PETAL, smooth=True)
    ng = bpy.data.node_groups.new("GN_loading_petals", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L = ng.nodes, ng.links
    gout = N.new("NodeGroupOutput")
    info = N.new("GeometryNodeObjectInfo")
    info.inputs["Object"].default_value = terrain
    info.transform_space = "RELATIVE"
    pathattr = N.new("GeometryNodeInputNamedAttribute"); pathattr.data_type = "FLOAT"
    pathattr.inputs["Name"].default_value = "path"
    verge = N.new("GeometryNodeInputNamedAttribute"); verge.data_type = "FLOAT"
    verge.inputs["Name"].default_value = "verge"
    # strongest where the path meets the lawn: p * (1 - p) peaks at the path's edge
    inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0
    L.new(pathattr.outputs["Attribute"], inv.inputs[1])
    edge = N.new("ShaderNodeMath"); edge.operation = "MULTIPLY"
    L.new(pathattr.outputs["Attribute"], edge.inputs[0]); L.new(inv.outputs[0], edge.inputs[1])
    edge4 = N.new("ShaderNodeMath"); edge4.operation = "MULTIPLY"; edge4.inputs[1].default_value = 4.0
    L.new(edge.outputs[0], edge4.inputs[0])
    pmix = N.new("ShaderNodeMath"); pmix.operation = "MULTIPLY_ADD"
    L.new(pathattr.outputs["Attribute"], pmix.inputs[0]); pmix.inputs[1].default_value = 0.35
    L.new(edge4.outputs[0], pmix.inputs[2])
    both = N.new("ShaderNodeMath"); both.operation = "ADD"
    L.new(pmix.outputs[0], both.inputs[0])
    vw = N.new("ShaderNodeMath"); vw.operation = "MULTIPLY"; vw.inputs[1].default_value = 0.35
    L.new(verge.outputs["Attribute"], vw.inputs[0]); L.new(vw.outputs[0], both.inputs[1])
    dens = N.new("ShaderNodeMath"); dens.operation = "MULTIPLY"; dens.inputs[1].default_value = 260.0
    L.new(both.outputs[0], dens.inputs[0])
    dist = N.new("GeometryNodeDistributePointsOnFaces"); dist.distribute_method = "RANDOM"
    dist.inputs["Seed"].default_value = 41
    L.new(info.outputs["Geometry"], dist.inputs["Mesh"])
    L.new(dens.outputs[0], next(sk for sk in dist.inputs if sk.name == "Density" and sk.enabled))
    oinfo = N.new("GeometryNodeObjectInfo"); oinfo.inputs["Object"].default_value = petal
    oinfo.inputs["As Instance"].default_value = True
    inst = N.new("GeometryNodeInstanceOnPoints")
    L.new(dist.outputs["Points"], inst.inputs["Points"])
    L.new(oinfo.outputs["Geometry"], inst.inputs["Instance"])
    rrot = N.new("FunctionNodeRandomValue"); rrot.data_type = "FLOAT_VECTOR"
    rv = [sk for sk in rrot.inputs if sk.enabled]
    rv[0].default_value, rv[1].default_value = (-0.4, -0.4, 0), (0.4, 0.4, math.tau)
    L.new([sk for sk in rrot.outputs if sk.enabled][0], inst.inputs["Rotation"])
    L.new(inst.outputs["Instances"], gout.inputs[0])
    holder = bpy.data.objects.new("loading__fallen_petals", bpy.data.meshes.new("loading__fallen_petals"))
    C["path"].objects.link(holder)
    holder.modifiers.new("Scatter", "NODES").node_group = ng

    scatter_grass(terrain, "grass_foreground", C["foreground"], -1.0, 9.0, 420.0, 11)
    scatter_grass(terrain, "grass_verges", C["path"], 9.0, HOUSE_Y - 6, 150.0, 21)


def scatter_grass(terrain, name, coll, y_min, y_max, density, seed, mask="lawn"):
    """Grass clumps (and the odd flower) on the island between y_min and y_max, density per m²
    times the terrain's `mask` attribute."""
    ng = bpy.data.node_groups.new("GN_loading_" + name, "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L = ng.nodes, ng.links
    gout = N.new("NodeGroupOutput")
    info = N.new("GeometryNodeObjectInfo")
    info.inputs["Object"].default_value = terrain
    info.transform_space = "RELATIVE"
    verge = N.new("GeometryNodeInputNamedAttribute")
    verge.data_type = "FLOAT"
    verge.inputs["Name"].default_value = mask
    # keep only the band of the island between y_min and y_max
    pos = N.new("GeometryNodeInputPosition")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(pos.outputs["Position"], sep.inputs["Vector"])
    gt = N.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"; gt.inputs[1].default_value = y_min
    lt = N.new("ShaderNodeMath"); lt.operation = "LESS_THAN"; lt.inputs[1].default_value = y_max
    L.new(sep.outputs["Y"], gt.inputs[0]); L.new(sep.outputs["Y"], lt.inputs[0])
    band = N.new("ShaderNodeMath"); band.operation = "MULTIPLY"
    L.new(gt.outputs[0], band.inputs[0]); L.new(lt.outputs[0], band.inputs[1])
    fac = N.new("ShaderNodeMath"); fac.operation = "MULTIPLY"
    L.new(verge.outputs["Attribute"], fac.inputs[0]); L.new(band.outputs[0], fac.inputs[1])
    dist = N.new("GeometryNodeDistributePointsOnFaces")
    dist.distribute_method = "RANDOM"
    dist.inputs["Seed"].default_value = seed
    L.new(info.outputs["Geometry"], dist.inputs["Mesh"])
    dens = N.new("ShaderNodeMath"); dens.operation = "MULTIPLY"; dens.inputs[1].default_value = density
    L.new(fac.outputs[0], dens.inputs[0])
    L.new(dens.outputs[0], next(sk for sk in dist.inputs if sk.name == "Density" and sk.enabled))
    cinfo = N.new("GeometryNodeCollectionInfo")
    cinfo.inputs["Collection"].default_value = LIB_GRASS
    cinfo.inputs["Separate Children"].default_value = True
    cinfo.inputs["Reset Children"].default_value = True
    inst = N.new("GeometryNodeInstanceOnPoints")
    inst.inputs["Pick Instance"].default_value = True
    L.new(dist.outputs["Points"], inst.inputs["Points"])
    L.new(cinfo.outputs["Instances"], inst.inputs["Instance"])
    # weighted pick: grass clumps far more often than flowers (index 0-2 grass, 3-6 flowers)
    rpick = N.new("FunctionNodeRandomValue"); rpick.data_type = "FLOAT"
    fl = [s for s in rpick.inputs if s.enabled]
    fl[0].default_value, fl[1].default_value = 0.0, 1.0
    rpick.inputs["Seed"].default_value = seed + 1
    isflower = N.new("ShaderNodeMath"); isflower.operation = "GREATER_THAN"; isflower.inputs[1].default_value = 0.992
    L.new([s for s in rpick.outputs if s.enabled][0], isflower.inputs[0])
    rg = N.new("FunctionNodeRandomValue"); rg.data_type = "INT"
    ig = [s for s in rg.inputs if s.enabled]; ig[0].default_value, ig[1].default_value = 0, 2
    rg.inputs["Seed"].default_value = seed + 2
    rf = N.new("FunctionNodeRandomValue"); rf.data_type = "INT"
    iff = [s for s in rf.inputs if s.enabled]; iff[0].default_value, iff[1].default_value = 3, 6
    rf.inputs["Seed"].default_value = seed + 3
    sw = N.new("GeometryNodeSwitch"); sw.input_type = "INT"
    L.new(isflower.outputs[0], sw.inputs[0])
    L.new([s for s in rg.outputs if s.enabled][0], sw.inputs[1])
    L.new([s for s in rf.outputs if s.enabled][0], sw.inputs[2])
    L.new(sw.outputs[0], inst.inputs["Instance Index"])
    rrot = N.new("FunctionNodeRandomValue"); rrot.data_type = "FLOAT_VECTOR"
    rv = [s for s in rrot.inputs if s.enabled]
    rv[0].default_value, rv[1].default_value = (0, 0, 0), (0.12, 0.12, math.tau)
    rrot.inputs["Seed"].default_value = seed + 4
    L.new([s for s in rrot.outputs if s.enabled][0], inst.inputs["Rotation"])
    rsc = N.new("FunctionNodeRandomValue"); rsc.data_type = "FLOAT"
    rs = [s for s in rsc.inputs if s.enabled]; rs[0].default_value, rs[1].default_value = 0.75, 1.35
    rsc.inputs["Seed"].default_value = seed + 5
    L.new([s for s in rsc.outputs if s.enabled][0], inst.inputs["Scale"])
    # sway attribute for the 3D version's vertex shader (phase 0..1 per instance)
    store = N.new("GeometryNodeStoreNamedAttribute")
    store.data_type = "FLOAT"
    store.domain = "INSTANCE"
    store.inputs["Name"].default_value = "sway"
    rsw = N.new("FunctionNodeRandomValue"); rsw.data_type = "FLOAT"
    rsw.inputs["Seed"].default_value = seed + 6
    L.new(inst.outputs["Instances"], store.inputs["Geometry"])
    L.new([s for s in rsw.outputs if s.enabled][0], store.inputs["Value"])
    L.new(store.outputs["Geometry"], gout.inputs[0])
    holder = bpy.data.objects.new("loading__" + name, bpy.data.meshes.new("loading__" + name))
    coll.objects.link(holder)
    md = holder.modifiers.new("Scatter", "NODES")
    md.node_group = ng
    return holder


# ---------------------------------------------------------------- falling petals
PETAL_TUMBLE = [-15, 30, 75, 120, 165, 210, 255, 300]   # flip angle per frame: 8 frames, one turn


def petal_fall_mat():
    """Sakura pink, deeper at the base and paler at the notched tip, the sun glowing through it."""
    m = new_mat("MAT_ld_petal_fall")
    nt = m.node_tree
    b = principled(m)
    b.inputs["Roughness"].default_value = 0.6
    b.inputs["Subsurface Weight"].default_value = 0.5
    b.inputs["Subsurface Radius"].default_value = (0.05, 0.03, 0.03)
    b.inputs["Sheen Weight"].default_value = 0.35
    b.inputs["Emission Strength"].default_value = 0.15     # a petal is thin: light comes through it
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeMapRange")              # base (y = 0) to tip (y = 0.03)
    ramp.inputs["From Max"].default_value = 0.03
    nt.links.new(sep.outputs["Y"], ramp.inputs["Value"])
    mix = nt.nodes.new("ShaderNodeValToRGB")
    mix.color_ramp.elements[0].color = srgb("#EFA3BE")
    mix.color_ramp.elements[1].color = srgb("#FCE3EC")
    nt.links.new(ramp.outputs["Result"], mix.inputs["Fac"])
    nt.links.new(mix.outputs["Color"], b.inputs["Base Color"])
    nt.links.new(mix.outputs["Color"], b.inputs["Emission Color"])
    m.diffuse_color = srgb("#F6C4D4")
    return m


def build_falling_petal():
    """Petals fall from the sakura to the grass (owner, 2026-12-13: "they should be falling down from
    the Sakura Trees and to the grass, not static"). The page draws each falling petal from one
    sprite sheet: a sakura petal (rounded, a notch at the tip, slightly cupped) tumbling through
    eight frames, rendered by render_loading.py like the birds' flap. It hangs in sunlight in front
    of the camera only to be rendered; render_loading.py works out where petals start (blossom in
    the trees) and land (the ground straight below, a little downwind). Frame 1 is the petal lying
    nearly flat, as it rests on the grass."""
    bm = bmesh.new()
    outline = []
    for i in range(25):                              # half outline, base (0, 0) to tip (0, 0.03)
        t = i / 24
        y = 0.03 * t
        w = 0.0115 * math.sin(math.pi * min(1.0, t * 0.92 + 0.08)) ** 0.7 * (1.0 - 0.25 * t)
        outline.append((w, y))
    notch = [(0.0035, 0.0302), (0.0, 0.0268)]        # the notch at the tip, as sakura petals have
    right = outline[:-1] + notch[:1]
    pts = right + [notch[1]] + [(-x, y) for x, y in reversed(right)]
    vs = [bm.verts.new((x, y - 0.015, 0.0)) for x, y in pts[:-1]]
    bm.faces.new(vs)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
    for v in bm.verts:                               # cupped across, curled a little at the tip
        v.co.z = 28.0 * v.co.x ** 2 + 5.0 * max(0.0, v.co.y) ** 2
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.0008)
    me = bpy.data.meshes.new("loading_petal_fall")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(petal_fall_mat())
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new("loading_petal_fall", me)
    C["petals_air"].objects.link(o)
    o.location = (-0.45, 3.0, 2.0)
    o.scale = (1.8, 1.8, 1.8)
    for fr, ang in enumerate(PETAL_TUMBLE, start=1):
        o.rotation_euler = (math.radians(ang), math.radians(12 * math.sin(fr)), math.radians(25 + 9 * fr))
        o.keyframe_insert("rotation_euler", frame=fr)    # only whole frames are rendered
    return o


# ---------------------------------------------------------------- signpost
SIGN_LINES = ("Ellison's House,", "1.3KM Away")    # exactly "Ellison's House, 1.3KM Away" (DESIGN.md)
SIGN_FONT = "art/fonts/Nunito-ExtraBold-instance.ttf"  # Nunito 800, the sign's type (sign-text)


def sign_font():
    path = f"{REPO}/{SIGN_FONT}"
    return next((f for f in bpy.data.fonts if bpy.path.abspath(f.filepath) == path), None) or bpy.data.fonts.load(path)


def build_signpost():
    """The street sign from Sign_Reference.webp, its original design (owner, 2026-12-13: "revert the
    sign back to its original design"): a grey pole with a green cap, and one dark panel with a thin
    linen border on a two-arm bracket, ending in the square green arrow tab with a dark arrow pointing
    up the path. It stands on the right verge beside the path, the panel reaching away from the path
    (owner, 2026-12-13: beside the path, never over it), so the arrow tab is at its far, right end.
    The words are Blender letters on the panel, in two lines, "Ellison's House," over "1.3KM Away":
    white Nunito 800 (sign-text), raised a few millimetres off the panel like a real sign's lettering
    (owner, 2026-12-13: "actual blender letters ... instead of letters typed onto it"). The page keeps
    the same words as real text over them, unpainted, for screen readers and search."""
    root = bpy.data.objects.new("loading_signpost", None)
    C["signpost"].objects.link(root)
    px = path_x(SIGN_Y) + PATH_HALF + 0.12          # the pole: just off the path's right edge
    root.location = (px, SIGN_Y, ground(px, SIGN_Y)[0] - 0.05)
    pw, ph = SIGN_W, 0.55                           # panel incl. the arrow tab
    pz = 2.3                                        # the panel's bottom edge: a street sign's height
    bm = bmesh.new()
    add_cyl(bm, (0, 0, 1.4), 0.055, 0.055, 2.8, segs=20, mat_index=0)            # grey pole
    add_cyl(bm, (0, 0, 2.8 + 0.2), 0.065, 0.065, 0.4, segs=20, mat_index=1)      # green cap section
    add_sphere(bm, (0, 0, 3.2), (0.065, 0.065, 0.03), subdiv=2, mat_index=1)
    pole = mesh_obj("loading_signpost__pole", bm, [M["pole"], M["sign_green"]], C["signpost"], smooth=True)
    pole.parent = root
    tab = ph                                        # square arrow tab at the far (right) end
    x0 = 0.056                                      # the panel's left edge, against the pole (no gap)
    x1 = x0 + pw                                    # the tab's right edge, away from the path
    bm = bmesh.new()
    add_box(bm, (x0, -0.05, pz), (x1 - tab, 0.0, pz + ph), 0)
    panel = mesh_obj("loading_signpost__panel", bm, [M["sign_panel"]], C["signpost"], bevel=0.012)
    panel.parent = root
    # a thin linen border inset on the panel's face, as street signs have
    bm = bmesh.new()
    ins, w, z = 0.035, 0.014, -0.053
    for a, b in (((x0 + ins, pz + ins), (x1 - tab - ins, pz + ins + w)),
                 ((x0 + ins, pz + ph - ins - w), (x1 - tab - ins, pz + ph - ins)),
                 ((x0 + ins, pz + ins), (x0 + ins + w, pz + ph - ins)),
                 ((x1 - tab - ins - w, pz + ins), (x1 - tab - ins, pz + ph - ins))):
        add_box(bm, (a[0], z, a[1]), (b[0], z + 0.004, b[1]), 0)
    border = mesh_obj("loading_signpost__border", bm, [M["sign_border"]], C["signpost"])
    border.parent = root
    bm = bmesh.new()
    add_box(bm, (x1 - tab, -0.05, pz), (x1, 0.0, pz + ph), 0)
    t = mesh_obj("loading_signpost__arrow_tab", bm, [M["sign_green"]], C["signpost"], bevel=0.012)
    t.parent = root
    # bracket: the arms the panel hangs on, from the pole, behind the panel where the path can't see
    # them (owner, 2026-12-13: in front, between pole and panel, they read as tape beside the "E")
    bm = bmesh.new()
    add_box(bm, (0.0, 0.004, pz + ph * 0.3), (x0 + 0.3, 0.024, pz + ph * 0.3 + 0.04), 0)
    add_box(bm, (0.0, 0.004, pz + ph * 0.7 - 0.04), (x0 + 0.3, 0.024, pz + ph * 0.7), 0)
    br = mesh_obj("loading_signpost__bracket", bm, [M["pole"]], C["signpost"], bevel=0.004)
    br.parent = root
    # dark arrow pointing up the path (straight ahead): shaft + head, slightly raised
    cx, cz = x1 - tab / 2, pz + ph / 2
    bm = bmesh.new()
    s = tab * 0.62
    pts = [(-0.09, -0.5), (0.09, -0.5), (0.09, 0.05), (0.28, 0.05), (0.0, 0.5), (-0.28, 0.05), (-0.09, 0.05)]
    vs = [bm.verts.new((cx + x * s, -0.055, cz + z * s)) for x, z in pts]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0.008, 0), verts=[e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    a = mesh_obj("loading_signpost__arrow", bm, [M["sign_arrow"]], C["signpost"])
    a.parent = root
    # the words: Blender text, two centred lines, fitted inside the border with a margin
    tx0, tx1 = x0 + ins + w + 0.06, x1 - tab - ins - w - 0.06
    tz0, tz1 = pz + ins + w + 0.045, pz + ph - ins - w - 0.045
    cu = bpy.data.curves.new("loading_signpost__words", "FONT")
    cu.body = "\n".join(SIGN_LINES)
    cu.font = sign_font()
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.size, cu.space_line = 1.0, 0.92
    cu.extrude = 0.0025                             # raised lettering, a few millimetres deep
    cu.bevel_depth, cu.bevel_resolution = 0.0006, 1
    cu.resolution_u = 6
    txt = bpy.data.objects.new("loading_signpost__words", cu)
    C["signpost"].objects.link(txt)
    txt.data.materials.append(bpy.data.materials.get("MAT_ld_sign_text") or flat_mat("MAT_ld_sign_text", "#FFFFFF", 0.45))
    txt.rotation_euler = (math.radians(90), 0, 0)   # stood up, facing down the path (-y)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = txt.evaluated_get(dg).to_mesh()
    xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]
    txt.evaluated_get(dg).to_mesh_clear()
    tw, th = max(xs) - min(xs), max(ys) - min(ys)
    k = min((tx1 - tx0) / tw, (tz1 - tz0) / th)
    cu.size = k
    cu.extrude, cu.bevel_depth = 0.0025, 0.0006     # millimetres, whatever the size
    # centre the letters' own box on the text area (align CENTER centres the em box, not the ink)
    txt.location = ((tx0 + tx1) / 2 - k * (min(xs) + max(xs)) / 2, -0.0535,
                    (tz0 + tz1) / 2 - k * (min(ys) + max(ys)) / 2)
    txt.parent = root
    # empty marking the panel's text area, for the layout JSON (the page's unpainted text sits here)
    e = bpy.data.objects.new("LBL_loading_sign_text", None)
    e.empty_display_type = "CUBE"
    e.empty_display_size = 0.5
    e.scale = ((pw - tab) / 1.0, 0.01, ph / 1.0)
    e.location = (x0 + (pw - tab) / 2, -0.06, pz + ph / 2)
    C["signpost"].objects.link(e)
    e.parent = root
    return root


# ---------------------------------------------------------------- street lamps
# Old-town street lamps along the path (owner, 2026-12-14: "Night Lights in Streets, on during
# night, off during the daytime"): alternating verges, clear of the signpost. By day the lantern's
# frosted glass is unlit; loading_night.py lights it and puts a warm light inside each lantern.
LAMP_YS = {-1: (9.0, 22.0, 36.0, 52.0), 1: (48.0, 62.0)}   # the near right verge is the signpost's: there a lamp covers it
LAMP_OFF = PATH_HALF + 0.45                                  # from the path's centre line to the post
LAMP_DROP = 0.9    # owner, 2026-12-14: "a little shorter", they stood nearly as tall as the trees:
                   # the post is 0.9 m shorter (the lamp 2.9 m, not 3.8 m), the lantern its own size
LAMP_BULB_Z = 3.33 - LAMP_DROP                               # the light's height inside the lantern


def lamp_square(bm, z, r_bottom, r_top, depth, mat_index):
    """A four-sided tapered block, its faces square to the path (bmesh cones start on a corner)."""
    m = Matrix.Translation((0, 0, z)) @ Matrix.Rotation(math.pi / 4, 4, "Z")
    r = bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=r_bottom, radius2=r_top, depth=depth, matrix=m)
    for f in {f for v in r["verts"] for f in v.link_faces}:
        f.material_index = mat_index
    return r


def build_street_lamps():
    iron = flat_mat("MAT_ld_lamp_iron", "#23272B", 0.4, coat=0.2)
    glass = flat_mat("MAT_ld_lamp_glass", "#EDE4D0", 0.25)
    # the iron: plinth, collars, post, capital, the lantern's base and frame, roof and finial
    bm = bmesh.new()
    add_cyl(bm, (0, 0, 0.225), 0.13, 0.10, 0.45, segs=20)
    add_cyl(bm, (0, 0, 0.48), 0.075, 0.075, 0.06, segs=20)
    add_cyl(bm, (0, 0, 1.725 - LAMP_DROP / 2), 0.05, 0.04, 2.55 - LAMP_DROP, segs=16)
    add_cyl(bm, (0, 0, 0.9), 0.062, 0.062, 0.05, segs=16)
    add_cyl(bm, (0, 0, 2.95 - LAMP_DROP), 0.05, 0.08, 0.1, segs=16)
    lamp_square(bm, 3.06 - LAMP_DROP, 0.05, 0.165, 0.12, 0)
    frame = bmesh.new()
    lamp_square(frame, LAMP_BULB_Z, 0.157, 0.217, 0.42, 0)
    bmesh.ops.wireframe(frame, faces=frame.faces[:], thickness=0.014, use_replace=True)
    me_tmp = bpy.data.meshes.new("tmp_lamp_frame")
    frame.to_mesh(me_tmp)
    frame.free()
    bm.from_mesh(me_tmp)
    bpy.data.meshes.remove(me_tmp)
    lamp_square(bm, 3.565 - LAMP_DROP, 0.23, 0.23, 0.03, 0)
    lamp_square(bm, 3.66 - LAMP_DROP, 0.27, 0.03, 0.17, 0)
    add_sphere(bm, (0, 0, 3.78 - LAMP_DROP), (0.035, 0.035, 0.035), subdiv=2)
    me_iron = bpy.data.meshes.new("loading_lamp__iron")
    bm.to_mesh(me_iron)
    bm.free()
    me_iron.materials.append(iron)
    for f in me_iron.polygons:
        f.use_smooth = True
    me_iron.set_sharp_from_angle(angle=math.radians(40))
    # the glass: its own object, so it never shadows the lamp's own light
    bm = bmesh.new()
    lamp_square(bm, LAMP_BULB_Z, 0.15, 0.21, 0.42, 0)
    me_glass = bpy.data.meshes.new("loading_lamp__glass")
    bm.to_mesh(me_glass)
    bm.free()
    me_glass.materials.append(glass)
    n = 0
    for side, ys in LAMP_YS.items():
        for y in ys:
            x = path_x(y) + side * LAMP_OFF
            root = bpy.data.objects.new(f"loading_lamp_{n:02d}", me_iron)
            root.location = (x, y, ground(x, y)[0] - 0.03)
            C["lamps"].objects.link(root)
            g = bpy.data.objects.new(f"loading_lamp_{n:02d}__glass", me_glass)
            g.parent = root
            g.visible_shadow = False
            C["lamps"].objects.link(g)
            b = bpy.data.objects.new(f"loading_lamp_{n:02d}__bulb", None)   # where the night light goes
            b.parent = root
            b.location = (0, 0, LAMP_BULB_Z)
            b.empty_display_size = 0.1
            C["lamps"].objects.link(b)
            n += 1
    return n


# ---------------------------------------------------------------- sky: clouds, birds
def cloud_material():
    """Airy cloud: a volume whose density is carved by noise, so the edges go wispy."""
    m = new_mat("MAT_ld_cloud")
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type == "BSDF_PRINCIPLED":
            nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    vol.inputs["Anisotropy"].default_value = 0.35
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tex = nt.nodes.new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = 2.2
    tex.inputs["Detail"].default_value = 8.0
    tex.inputs["Roughness"].default_value = 0.62
    nt.links.new(tc.outputs["Generated"], tex.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.48, (0, 0, 0, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.68, (1, 1, 1, 1)
    nt.links.new(tex.outputs["Fac"], ramp.inputs["Fac"])
    # thin out toward the shell so no hard silhouette survives
    grad = nt.nodes.new("ShaderNodeTexGradient")
    grad.gradient_type = "SPHERICAL"
    nt.links.new(tc.outputs["Object"], grad.inputs["Vector"])
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    nt.links.new(ramp.outputs["Color"], mul.inputs[0]); nt.links.new(grad.outputs["Fac"], mul.inputs[1])
    dens = nt.nodes.new("ShaderNodeMath"); dens.operation = "MULTIPLY"; dens.inputs[1].default_value = 0.06      # thin: light passes through, edges go wispy
    nt.links.new(mul.outputs[0], dens.inputs[0])
    nt.links.new(dens.outputs[0], vol.inputs["Density"])
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    return m


def build_clouds():
    """A few wide, flat, airy clouds high in the sky; none over the house."""
    mat = cloud_material()
    spots = [(-300, 700, 150, 120, 26), (120, 760, 185, 150, 22), (360, 690, 120, 110, 20),
             (-80, 880, 240, 170, 24), (520, 900, 250, 130, 22), (-560, 950, 215, 140, 24),
             (240, 980, 300, 190, 26)]
    for i, (x, y, z, w, h) in enumerate(spots):
        bm = bmesh.new()
        # unit sphere; the object's scale makes it wide and flat, the noise does the shape
        add_sphere(bm, (0, 0, 0), (1, 1, 1), subdiv=3, wobble=0.15, seed=200 + i)
        o = mesh_obj(f"loading_cloud_{i}", bm, [mat], C["sky"], smooth=True, loc=(x, y, z))
        o.scale = (w, w * 0.45, h)
        o.rotation_euler = (0, 0, rng.uniform(-0.25, 0.25))


FLAP = [38, 18, -8, -32, -14, 16]      # wing angle per frame, 6-frame flap


def build_birds():
    bm = bmesh.new()
    add_sphere(bm, (0, 0, 0), (0.09, 0.2, 0.08), subdiv=2, mat_index=0)
    add_sphere(bm, (0, 0.2, 0.03), (0.06, 0.06, 0.055), subdiv=2, mat_index=0)
    r = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.018, radius2=0.0, depth=0.06,
                              matrix=Matrix.Translation((0, 0.28, 0.025)) @ Matrix.Rotation(math.radians(-90), 4, "X"))
    for f in {f for v in r["verts"] for f in v.link_faces}:
        f.material_index = 1
    # tail
    v = [bm.verts.new(p) for p in [(-0.06, -0.18, 0.0), (0.06, -0.18, 0.0), (0.0, -0.34, 0.01)]]
    bm.faces.new(v).material_index = 2
    body_me = bpy.data.meshes.new("loading_proto__bird_body")
    bm.to_mesh(body_me); bm.free()
    for m in (M["bird_body"], M["beak"], M["bird_wing"]):
        body_me.materials.append(m)
    for p in body_me.polygons:
        p.use_smooth = True
    bm = bmesh.new()
    pts = [(0.0, 0.08), (0.42, 0.02), (0.5, -0.06), (0.2, -0.1), (0.0, -0.08)]
    vs = [bm.verts.new((x, y, 0)) for x, y in pts]
    bm.faces.new(vs)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.012)
    wing_me = bpy.data.meshes.new("loading_proto__bird_wing")
    bm.to_mesh(wing_me); bm.free()
    wing_me.materials.append(M["bird_wing"])
    perches = [(-6.5, 24, 6.2, 70), (7.5, 34, 6.8, -110), (-4.0, 52, 8.0, 40)]
    for i, (x, y, z, yaw) in enumerate(perches):
        root = bpy.data.objects.new(f"loading_bird_{i}", body_me)
        root.location = (x, y, z)
        root.rotation_euler = (0, 0, math.radians(yaw))
        root.scale = (1.4, 1.4, 1.4)
        C["birds"].objects.link(root)
        for side in (-1, 1):
            w = bpy.data.objects.new(f"loading_bird_{i}__wing_{'L' if side < 0 else 'R'}", wing_me)
            w.parent = root
            w.location = (side * 0.06, 0.02, 0.04)
            w.scale = (side, 1, 1)
            C["birds"].objects.link(w)
            for fr, ang in enumerate(FLAP, start=1):
                w.rotation_euler = (0, -side * math.radians(ang), 0)   # positive angle = wings up
                w.keyframe_insert("rotation_euler", frame=fr)
    SCENE.frame_start, SCENE.frame_end = 1, 6


# ---------------------------------------------------------------- camera, world, sun
def build_camera_and_light():
    cd = bpy.data.cameras.new("CAM_loading")
    cd.lens = LENS
    cd.sensor_fit = "HORIZONTAL"
    cd.sensor_width = 36.0
    cd.clip_end = 5000
    cam = bpy.data.objects.new("CAM_loading", cd)
    gz, _ = ground(0.0, 0.0)
    cam.location = (0.0, 0.0, gz + EYE)
    cam.rotation_euler = (math.radians(91.5), 0, 0)        # horizon at ~46% from the bottom
    SCENE.collection.objects.link(cam)
    SCENE.camera = cam

    ld = bpy.data.lights.new("LIGHT_loading_sun", "SUN")
    ld.energy = 4.2
    ld.angle = math.radians(1.5)
    ld.color = (1.0, 0.97, 0.92)
    sun = bpy.data.objects.new("LIGHT_loading_sun", ld)
    # high on the left, a little behind the visitor, so the cottage's face is lit
    sun.rotation_euler = (math.radians(40), 0, math.radians(-60))
    SCENE.collection.objects.link(sun)

    w = bpy.data.worlds.get("WORLD_loading") or bpy.data.worlds.new("WORLD_loading")
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    # what the camera sees: sky with a visible sun disc high on the left
    sky_cam = nt.nodes.new("ShaderNodeTexSky")
    sky_cam.sky_type = "MULTIPLE_SCATTERING"
    sky_cam.sun_disc = False
    sky_cam.sun_size = math.radians(2.2)
    sky_cam.sun_elevation = math.radians(48)
    sky_cam.sun_rotation = math.radians(28)      # left of straight ahead
    sky_cam.sun_intensity = 0.35
    sky_cam.altitude = 30
    sky_cam.aerosol_density = 0.2      # clear island air: a deep, clean blue (reference)
    sky_cam.ozone_density = 6.0
    # what lights the scene: the same sky without its disc (the sun lamp does the key light)
    sky_light = nt.nodes.new("ShaderNodeTexSky")
    sky_light.sky_type = "MULTIPLE_SCATTERING"
    sky_light.sun_disc = False
    sky_light.sun_elevation = math.radians(45)
    sky_light.sun_rotation = math.radians(-60)
    sky_light.altitude = 30
    bg_cam = nt.nodes.new("ShaderNodeBackground"); bg_cam.inputs["Strength"].default_value = 0.2
    bg_light = nt.nodes.new("ShaderNodeBackground"); bg_light.inputs["Strength"].default_value = 0.18
    deepen = nt.nodes.new("ShaderNodeHueSaturation")      # the reference's deep, clean blue
    deepen.inputs["Saturation"].default_value = 1.6
    deepen.inputs["Value"].default_value = 0.92
    nt.links.new(sky_cam.outputs["Color"], deepen.inputs["Color"])
    nt.links.new(deepen.outputs["Color"], bg_cam.inputs["Color"])
    nt.links.new(sky_light.outputs["Color"], bg_light.inputs["Color"])
    lp = nt.nodes.new("ShaderNodeLightPath")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
    nt.links.new(bg_light.outputs[0], mix.inputs[1])
    nt.links.new(bg_cam.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    SCENE.world = w
    # the visible sun: a warm disc high on the left of the frame, seen by the camera only
    bm = bmesh.new()
    add_sphere(bm, (0, 0, 0), (1, 1, 1), subdiv=3)
    sun_disc = mesh_obj("loading_sun", bm, [flat_mat("MAT_ld_sun", "#FFF3D6", 1.0, emission=14.0)],
                        C["sky"], smooth=True)
    dist, el, az = 2500.0, math.radians(17.0), math.radians(-12)    # clear of the left canopy
    sun_disc.location = (dist * math.cos(el) * math.sin(az), dist * math.cos(el) * math.cos(az), dist * math.sin(el))
    sun_disc.scale = (38, 38, 38)
    for vis in ("visible_diffuse", "visible_glossy", "visible_transmission", "visible_volume_scatter", "visible_shadow"):
        setattr(sun_disc, vis, False)
    return cam


def scene_settings():
    SCENE.unit_settings.system = "METRIC"
    SCENE.unit_settings.scale_length = 1.0
    try:
        SCENE.render.engine = "CYCLES"
    except TypeError as e:
        print("engine:", e)
    SCENE.cycles.samples = 128
    SCENE.cycles.volume_bounces = 4          # bright, airy clouds need light to scatter inside
    SCENE.cycles.use_denoising = True
    SCENE.render.resolution_x, SCENE.render.resolution_y = 3840, 2160
    SCENE.render.resolution_percentage = 50
    SCENE.view_settings.view_transform = "AgX"
    SCENE.view_settings.exposure = 0.0
    for want in ("AgX - Medium High Contrast", "Medium High Contrast"):   # dynamic enum: try names
        try:
            SCENE.view_settings.look = want
            break
        except TypeError:
            pass


# ---------------------------------------------------------------- build
LIB_GRASS = collection("LOADING_library_grass", parent=LIB, render=False)
LIB_PETAL = collection("LOADING_library_petal", parent=LIB, render=False)
scene_settings()
island = build_terrain()
build_sea()
build_house()
n_trees = build_trees()
build_scatter(island)
build_signpost()
build_street_lamps()
build_falling_petal()
build_clouds()
build_birds()
build_camera_and_light()
# The room's door and window look out on this island: build_outside_view.py links its LOADING_
# collections into OUTSIDE_view_src. wipe_scene() removed them, so the links are made again here
# (2026-12-13: a rebuild had left the doorway showing two trees on a blank sky).
if bpy.data.collections.get("OUTSIDE_view_src"):
    exec(open(f"{REPO}/art/scripts/build_outside_view.py").read(), {"__name__": "__main__"})
print("loading scene built:", n_trees, "trees;", len(SCENE.objects), "objects")
