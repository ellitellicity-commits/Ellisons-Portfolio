"""Small clutter for the bedroom (ASSETS.md, "Small clutter"): books and a pencil cup on the
desk, cap hooks on the left wall between the door and the window, a snake plant in the corner
by the window. Lived-in detail, away from the rug, never clickable.

Run inside Blender (scene "Room"):  exec(open(".../art/scripts/build_clutter.py").read())
Rebuilds everything it owns; touches nothing else.
"""
import math
import bmesh
import bpy
from mathutils import Matrix, Vector

SCENE = bpy.data.scenes["Room"]
COLL = bpy.data.collections["GLB_furniture"]
ROOTS = ["books", "pencil_cup", "cap_hooks", "plant"]

DESK_Z = 0.75          # desk top
WALL_Y = 3.488         # back beadboard face
WALL_X = 0.012         # left beadboard face


# ---------------------------------------------------------------- clean up
def remove_tree(name):
    o = bpy.data.objects.get(name)
    if not o:
        return
    for ob in [o, *o.children_recursive]:
        data = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        if data is not None and data.users == 0:
            if isinstance(data, bpy.types.Mesh):
                bpy.data.meshes.remove(data)
            elif isinstance(data, bpy.types.Curve):
                bpy.data.curves.remove(data)


for r in ROOTS:
    remove_tree(r)


# ---------------------------------------------------------------- materials
def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1.0,)


def principled(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def flat_mat(name, hexcol, rough, sheen=0.0, coat=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = principled(m)
    b.inputs["Base Color"].default_value = srgb(hexcol)
    b.inputs["Roughness"].default_value = rough
    if sheen and "Sheen Weight" in b.inputs:
        b.inputs["Sheen Weight"].default_value = sheen
    if coat and "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.15
    m.diffuse_color = srgb(hexcol)
    return m


# Quiet Clutter Rule: everything below the clickable toys in saturation.
M = {
    "book_navy": flat_mat("MAT_book_cloth_navy", "#34495C", 0.8, sheen=0.3),
    "book_olive": flat_mat("MAT_book_cloth_olive", "#6B7049", 0.8, sheen=0.3),
    "book_oat": flat_mat("MAT_book_cloth_oat", "#C4B392", 0.8, sheen=0.3),
    "book_red": flat_mat("MAT_book_cloth_red", "#94463C", 0.8, sheen=0.3),
    "book_chambray": flat_mat("MAT_book_cloth_chambray", "#7896AA", 0.8, sheen=0.3),
    "pages": bpy.data.materials["MAT_paper"],
    "foil": bpy.data.materials["MAT_brass_satin"],
    "glaze": flat_mat("MAT_glaze_olive", "#6E7550", 0.22, coat=0.4),
    "pencil_mustard": flat_mat("MAT_pencil_mustard", "#C99A3E", 0.4),
    "pencil_red": flat_mat("MAT_pencil_red", "#A24A3E", 0.4),
    "pencil_navy": flat_mat("MAT_pencil_navy", "#33475A", 0.4),
    "pencil_wood": flat_mat("MAT_pencil_wood", "#D8B98C", 0.75),
    "graphite": flat_mat("MAT_graphite", "#2B2D30", 0.35),
    "walnut": bpy.data.materials["MAT_walnut"],
    "brass": bpy.data.materials["MAT_brass"],
    "cap_navy": flat_mat("MAT_cap_twill_navy", "#26384A", 0.9, sheen=0.04),
    "cap_oat": flat_mat("MAT_cap_twill_oat", "#C2AF90", 0.9, sheen=0.12),
    "cap_olive": flat_mat("MAT_cap_twill_olive", "#5A5F42", 0.9, sheen=0.12),
    "terracotta": flat_mat("MAT_terracotta", "#B06F52", 0.85),
    "soil": flat_mat("MAT_soil", "#3B2A1F", 0.95),
}


def leaf_material():
    m = bpy.data.materials.get("MAT_leaf_snake") or bpy.data.materials.new("MAT_leaf_snake")
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != "OUTPUT_MATERIAL":
            nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.42
    uv = nt.nodes.new("ShaderNodeUVMap")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    mul_v = nt.nodes.new("ShaderNodeMath"); mul_v.operation = "MULTIPLY"; mul_v.inputs[1].default_value = 7.0
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 1.0
    wave.inputs["Distortion"].default_value = 5.0
    wave.inputs["Detail"].default_value = 3.0
    ramp_band = nt.nodes.new("ShaderNodeValToRGB")
    ramp_band.color_ramp.elements[0].position = 0.35
    ramp_band.color_ramp.elements[0].color = srgb("#36422A")
    ramp_band.color_ramp.elements[1].position = 0.75
    ramp_band.color_ramp.elements[1].color = srgb("#66744C")
    # Cream-yellow margin: |u - 0.5| > 0.43
    sub = nt.nodes.new("ShaderNodeMath"); sub.operation = "SUBTRACT"; sub.inputs[1].default_value = 0.5
    ab = nt.nodes.new("ShaderNodeMath"); ab.operation = "ABSOLUTE"
    edge = nt.nodes.new("ShaderNodeMapRange")
    edge.inputs["From Min"].default_value = 0.41
    edge.inputs["From Max"].default_value = 0.45
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    mix.inputs["B"].default_value = srgb("#BFB373")
    L = nt.links.new
    L(uv.outputs["UV"], sep.inputs[0])
    L(sep.outputs["Y"], mul_v.inputs[0])
    L(mul_v.outputs[0], comb.inputs["X"])
    L(sep.outputs["X"], comb.inputs["Y"])
    L(comb.outputs[0], wave.inputs["Vector"])
    L(wave.outputs["Fac"], ramp_band.inputs["Fac"])
    L(sep.outputs["X"], sub.inputs[0])
    L(sub.outputs[0], ab.inputs[0])
    L(ab.outputs[0], edge.inputs["Value"])
    L(edge.outputs["Result"], mix.inputs["Factor"])
    L(ramp_band.outputs["Color"], mix.inputs["A"])
    L(mix.outputs["Result"], bsdf.inputs["Base Color"])
    L(bsdf.outputs["BSDF"], out.inputs["Surface"])
    m.diffuse_color = srgb("#4A5636")
    return m


M["leaf"] = leaf_material()


# ---------------------------------------------------------------- helpers
def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.05
    e.location = loc
    COLL.objects.link(e)
    if parent:
        e.parent = parent
    return e


def mesh_obj(name, bm, mats, parent, bevel=0.0, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    COLL.objects.link(o)
    o.parent = parent
    if bevel:
        md = o.modifiers.new("Bevel", "BEVEL")
        md.width = bevel
        md.segments = 2
        md.limit_method = "ANGLE"
        md.harden_normals = False
    return o


def add_box(bm, mn, mx, mat_index=0):
    """Axis-aligned box from min to max corner, in the parent's local space."""
    c = [(a + b) / 2 for a, b in zip(mn, mx)]
    s = [b - a for a, b in zip(mn, mx)]
    mat = Matrix.Translation(c) @ Matrix.Diagonal((*s, 1.0))
    r = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    for v in r["verts"]:
        for f in v.link_faces:
            f.material_index = mat_index
    return r["verts"]


def lathe(bm, profile, segments=32, mat_index=0):
    """Spin a (radius, z) profile around Z."""
    verts = [bm.verts.new((r, 0.0, z)) for r, z in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    res = bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1),
                         angle=math.tau, steps=segments, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    # the spin's faces can come out facing in (the pot did): Cycles renders both sides the same, but a
    # light bake lights a face from the side it faces, and the 3D room's pots baked black (2026-12-16)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.material_index = mat_index
    return res


# ---------------------------------------------------------------- books
books = empty("books", (2.312, 3.392, DESK_Z))
upright = [  # thickness, height, cloth, spine bands
    (0.026, 0.178, "book_navy", True),
    (0.034, 0.162, "book_olive", False),
    (0.022, 0.186, "book_oat", True),
    (0.030, 0.170, "book_red", False),
]
DEPTH = 0.088
BOARD = 0.0025
x = 0.0
for i, (t, h, cloth, bands) in enumerate(upright, 1):
    bm = bmesh.new()
    # covers and spine (cloth), page block (paper), set back so the boards overhang
    add_box(bm, (0, 0, 0), (BOARD, DEPTH, h), 0)
    add_box(bm, (t - BOARD, 0, 0), (t, DEPTH, h), 0)
    add_box(bm, (0, 0, 0), (t, BOARD, h), 0)
    add_box(bm, (BOARD, BOARD, 0.003), (t - BOARD, DEPTH - 0.003, h - 0.003), 1)
    mats = [M[cloth], M["pages"]]
    if bands:  # two foil lines on the spine, no lettering
        for z0 in (0.018, h - 0.021):
            add_box(bm, (0.002, -0.0004, z0), (t - 0.002, 0.0002, z0 + 0.0025), 2)
        mats.append(M["foil"])
    o = mesh_obj(f"books__upright_{i}", bm, mats, books, bevel=0.0007)
    o.location = (x, 0, 0)
    x += t + 0.0008

# two books lying flat at the end of the row, holding it up
x += 0.004
flat = [(0.170, 0.088, 0.028, "book_chambray", 0.0), (0.150, 0.084, 0.022, "book_navy", math.radians(-4))]
z = 0.0
for i, (w, d, t, cloth, rot) in enumerate(flat, 1):
    bm = bmesh.new()
    add_box(bm, (0, 0, 0), (w, d, BOARD), 0)
    add_box(bm, (0, 0, t - BOARD), (w, d, t), 0)
    add_box(bm, (0, 0, 0), (w, BOARD, t), 0)  # spine faces the room
    add_box(bm, (0.003, BOARD, BOARD), (w - 0.003, d - 0.003, t - BOARD), 1)
    o = mesh_obj(f"books__flat_{i}", bm, [M[cloth], M["pages"]], books, bevel=0.0007)
    o.location = (x + (0.008 if i == 2 else 0.0), 0.002 if i == 2 else 0.0, z)
    o.rotation_euler = (0, 0, rot)
    z += t

# ---------------------------------------------------------------- pencil cup
CUP = Vector((2.705, 3.434, DESK_Z))
cup_root = empty("pencil_cup", CUP)
bm = bmesh.new()
lathe(bm, [(0.0, 0.0), (0.029, 0.0), (0.0315, 0.002), (0.0325, 0.006), (0.0335, 0.094),
           (0.0335, 0.098), (0.032, 0.1), (0.0295, 0.099), (0.0292, 0.094), (0.0285, 0.008),
           (0.0, 0.008)], segments=40)
mesh_obj("pencil_cup__cup", bm, [M["glaze"]], cup_root, smooth=True)


def pencil(name, base, top_dir, length, body):
    """Hexagonal pencil, sharpened end up (cedar cone, graphite point)."""
    bm = bmesh.new()
    r = 0.0036
    cone = 0.017
    body_len = length - cone
    hexv = [(r * math.cos(a), r * math.sin(a)) for a in [math.radians(30 + 60 * k) for k in range(6)]]
    bottom = [bm.verts.new((x_, y_, 0.0)) for x_, y_ in hexv]
    top = [bm.verts.new((x_, y_, body_len)) for x_, y_ in hexv]
    bm.faces.new(list(reversed(bottom)))
    for k in range(6):
        f = bm.faces.new((bottom[k], bottom[(k + 1) % 6], top[(k + 1) % 6], top[k]))
        f.material_index = 0
    mid = [bm.verts.new((x_ * 0.28, y_ * 0.28, body_len + cone * 0.78)) for x_, y_ in hexv]
    tip = bm.verts.new((0, 0, length))
    for k in range(6):
        f = bm.faces.new((top[k], top[(k + 1) % 6], mid[(k + 1) % 6], mid[k]))
        f.material_index = 1
        f = bm.faces.new((mid[k], mid[(k + 1) % 6], tip))
        f.material_index = 2
    o = mesh_obj(name, bm, [M[body], M["pencil_wood"], M["graphite"]], cup_root)
    d = Vector(top_dir).normalized()
    o.matrix_parent_inverse = Matrix.Identity(4)
    o.location = base
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
    return o


pencil("pencil_cup__pencil_1", (0.012, 0.006, 0.009), (-0.20, -0.10, 1), 0.165, "pencil_mustard")
pencil("pencil_cup__pencil_2", (-0.010, 0.010, 0.009), (0.16, -0.14, 1), 0.150, "pencil_red")
pencil("pencil_cup__pencil_3", (0.004, -0.012, 0.009), (0.05, 0.22, 1), 0.172, "pencil_navy")

# ---------------------------------------------------------------- cap hooks
HOOKS_Y = (1.48, 1.63, 1.78)
BOARD_Z = (1.40, 1.47)
hooks = empty("cap_hooks", (WALL_X, 1.63, BOARD_Z[0]))
bm = bmesh.new()
add_box(bm, (0, -0.235, 0), (0.019, 0.235, BOARD_Z[1] - BOARD_Z[0]))
mesh_obj("cap_hooks__board", bm, [M["walnut"]], hooks, bevel=0.003)


def hook_curve(name, y_local):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.0032
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    sp = cu.splines.new("NURBS")
    pts = [(0.019, 0, 0.040), (0.034, 0, 0.034), (0.050, 0, 0.026), (0.060, 0, 0.032),
           (0.062, 0, 0.046), (0.058, 0, 0.054)]
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts):
        p.co = (*c, 1.0)
    sp.use_endpoint_u = True
    sp.order_u = 3
    sp.resolution_u = 10
    tmp = bpy.data.objects.new(name + "_tmp", cu)
    COLL.objects.link(tmp)
    tmp.parent = hooks
    tmp.location = (0, y_local, 0)
    deps = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(deps))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    # rosette where the hook meets the board
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.0085, radius2=0.0075, depth=0.004,
                          matrix=Matrix.Translation((0.021, 0, 0.040)) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
    o = mesh_obj(name, bm, [M["brass"]], hooks, smooth=True)
    o.location = (0, y_local, 0)
    return o


for i, y in enumerate(HOOKS_Y, 1):
    hook_curve(f"cap_hooks__hook_{i}", y - 1.63)


def cap(name, crown_mat, brim_mat, hook_y, swing_deg, yaw_deg):
    """Six-panel cap hung by its back strap: crown faces the room, brim hangs down."""
    rx, ry, h = 0.090, 0.102, 0.084
    bm = bmesh.new()
    seg, rings = 48, 12
    rows = []
    for j in range(rings):
        phi = (math.pi / 2) * j / rings  # 0 at the opening, the top vertex closes it
        row = []
        for k in range(seg):
            th = math.tau * k / seg
            # six panels: a shallow seam every 60 degrees, the panels puffed slightly between
            p = (k % 8) / 8.0
            seam = 0.94 if k % 8 == 0 else 1.0 + 0.012 * math.sin(math.pi * p)
            row.append(bm.verts.new((rx * seam * math.cos(phi) * math.sin(th),
                                     -ry * seam * math.cos(phi) * math.cos(th),
                                     h * (1.0 if k % 8 else 0.985) * math.sin(phi))))
        rows.append(row)
    for j in range(rings - 1):
        for k in range(seg):
            bm.faces.new((rows[j][k], rows[j][(k + 1) % seg], rows[j + 1][(k + 1) % seg], rows[j + 1][k]))
    top = bm.verts.new((0, 0, h))
    for k in range(seg):
        bm.faces.new((rows[rings - 1][k], rows[rings - 1][(k + 1) % seg], top))
    # button on top
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=6, radius=0.0075,
                              matrix=Matrix.Translation((0, 0, h - 0.001)) @ Matrix.Diagonal((1, 1, 0.55, 1)))
    crown = mesh_obj(name + "_crown", bm, [M[crown_mat]], hooks, smooth=True)
    sol = crown.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.002
    sol.offset = -1

    # brim: a curved bill from the front of the opening
    bm = bmesh.new()
    nu, nv = 17, 5
    grid = []
    for a in range(nu):
        th = math.radians(-78 + 156 * a / (nu - 1))
        row = []
        for b in range(nv):
            v = b / (nv - 1)
            reach = 0.070 * (math.cos(th) ** 0.7)
            x_ = (rx * math.sin(th)) * (1 + 0.04 * v)
            y_ = -(ry * math.cos(th)) - reach * v
            z_ = -0.016 * (math.sin(th) ** 2) * (0.4 + 0.6 * v) - 0.004 * v
            row.append(bm.verts.new((x_, y_, z_)))
        grid.append(row)
    for a in range(nu - 1):
        for b in range(nv - 1):
            bm.faces.new((grid[a][b], grid[a + 1][b], grid[a + 1][b + 1], grid[a][b + 1]))
    brim = mesh_obj(name + "_brim", bm, [M[brim_mat]], hooks, smooth=True)
    sol = brim.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.0032
    sol.offset = 0
    brim.modifiers.new("Bevel", "BEVEL").width = 0.0012

    # Hang: local z -> room (+x), local y -> up (+z), so the back of the opening is at the top.
    hang = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    swing = Matrix.Rotation(math.radians(swing_deg), 4, "X")
    tilt = Matrix.Rotation(math.radians(-6), 4, "Y")  # bottom kicks out from the wall a little
    yaw = Matrix.Rotation(math.radians(yaw_deg), 4, "Z")  # turned on the strap, so the dome shows
    hook_tip = Vector((0.050, hook_y - 1.63, 0.030))  # in cap_hooks space, where the strap rests
    for part in (crown, brim):
        part.matrix_basis = Matrix.Translation(hook_tip) @ yaw @ swing @ tilt @ hang @ Matrix.Translation((0, -ry, 0))
        part.location.x += 0.004
    return crown, brim


cap("cap_hooks__cap_navy", "cap_navy", "cap_navy", HOOKS_Y[0], 3, 22)
cap("cap_hooks__cap_oat", "cap_oat", "cap_olive", HOOKS_Y[2], -2, 16)

# ---------------------------------------------------------------- plant
plant = empty("plant", (0.40, 3.17, 0.0))
bm = bmesh.new()
lathe(bm, [(0.0, 0.0), (0.096, 0.0), (0.104, 0.004), (0.114, 0.014), (0.116, 0.016), (0.0, 0.016)], 40)
mesh_obj("plant__saucer", bm, [M["terracotta"]], plant, smooth=True)
bm = bmesh.new()
lathe(bm, [(0.0, 0.016), (0.080, 0.016), (0.084, 0.020), (0.104, 0.178), (0.116, 0.180),
           (0.118, 0.214), (0.114, 0.218), (0.104, 0.216), (0.101, 0.200), (0.0, 0.200)], 40)
mesh_obj("plant__pot", bm, [M["terracotta"]], plant, smooth=True)
bm = bmesh.new()
bmesh.ops.create_circle(bm, cap_ends=True, segments=40, radius=0.100, matrix=Matrix.Translation((0, 0, 0.198)))
soil = mesh_obj("plant__soil", bm, [M["soil"]], plant)

LEAVES = [  # azimuth deg, outward tilt deg, length, max width, base offset (r, deg), twist deg
    (10, 6, 0.56, 0.058, (0.010, 40), 18),
    (75, 11, 0.47, 0.052, (0.035, 80), -22),
    (140, 9, 0.52, 0.055, (0.030, 150), 25),
    (200, 14, 0.40, 0.050, (0.045, 210), -15),
    (255, 8, 0.50, 0.054, (0.030, 260), 20),
    (315, 13, 0.43, 0.050, (0.042, 320), -28),
    (35, 18, 0.34, 0.046, (0.060, 30), 30),
    (170, 20, 0.31, 0.044, (0.062, 175), -20),
    (285, 19, 0.36, 0.047, (0.060, 290), 24),
]
bm = bmesh.new()
uv_layer = bm.loops.layers.uv.new("UVMap")
for az, tilt, L, W, (br, bdeg), twist in LEAVES:
    nv, nu = 16, 5
    xf = (Matrix.Translation((br * math.cos(math.radians(bdeg)), br * math.sin(math.radians(bdeg)), 0.19))
          @ Matrix.Rotation(math.radians(az), 4, "Z") @ Matrix.Rotation(math.radians(tilt), 4, "X"))
    grid = []
    for j in range(nv):
        t = j / (nv - 1)
        width = W * (math.sin(math.pi * min(1.0, t / 0.92) ** 0.75) if t < 0.92 else 0.0) * (1 - 0.15 * t) + 0.004 * (1 - t)
        tw = math.radians(twist) * t
        bend = 0.05 * L * t * t  # leaf leans further out toward its tip
        row = []
        for k in range(nu):
            u = k / (nu - 1)
            s = (u - 0.5) * width
            cup = 0.010 * ((u - 0.5) * 2) ** 2 * (1 - t)
            px = s * math.cos(tw) - cup * math.sin(tw)
            py = s * math.sin(tw) + cup * math.cos(tw) - bend
            v = bm.verts.new(xf @ Vector((px, py, L * t)))
            row.append((v, u, t))
        grid.append(row)
    for j in range(nv - 1):
        for k in range(nu - 1):
            quad = (grid[j][k], grid[j][k + 1], grid[j + 1][k + 1], grid[j + 1][k])
            f = bm.faces.new([q[0] for q in quad])
            for loop, (_, u, t) in zip(f.loops, quad):
                loop[uv_layer].uv = (u, t)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
leaves = mesh_obj("plant__leaves", bm, [M["leaf"]], plant, smooth=True)
sol = leaves.modifiers.new("Solidify", "SOLIDIFY")
sol.thickness = 0.0018
sol.offset = 0

for r in ROOTS:
    o = bpy.data.objects[r]
    for ob in [o, *o.children_recursive]:
        ob["pf_clickable"] = False

print("clutter built:", {r: len(bpy.data.objects[r].children) for r in ROOTS})
