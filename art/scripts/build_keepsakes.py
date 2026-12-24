"""The three things of Step 6 (owner, 2026-12-23, #125), modelled together: the TV on the bookcase, the framed photo on
the right wall with its plaque, and the Portfolio Forge folder that hangs from a nail on the front door.

    Blender -b scene.blend --scene House2D --python art/scripts/build_keepsakes.py -- [--save] [--preview <dir>]

Rebuilds only its own collection, GLB_keepsakes (linked into Room and House2D), so it can be run again. Roots: tv,
photo_frame, door_folder; art/scripts/render_2d.py renders each as a layer of the flat house, and export_keepsakes.py
writes them for the 3D room. Pictures: the framed photo from the photo pipeline (npm run photos -- --framed), the TV's
island from scripts/pixel-island.ts, the folder's prints from this house's own renders. All gitignored, packed in the file.

Each piece is built facing -y, x to its right and z up, about its own origin, then stood in its place.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

REPO = os.path.dirname(bpy.data.filepath)
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
COL = "GLB_keepsakes"

# ------------------------------------------------------------------ a clean collection of our own
col = bpy.data.collections.get(COL) or bpy.data.collections.new(COL)
for o in list(col.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for me in [m for m in (*bpy.data.meshes, *bpy.data.curves) if m.users == 0 and m.name.startswith(("tv", "photo_frame", "door_folder"))]:
    (bpy.data.meshes if isinstance(me, bpy.types.Mesh) else bpy.data.curves).remove(me)
for s in ("Room", "House2D"):
    if COL not in bpy.data.scenes[s].collection.children:
        bpy.data.scenes[s].collection.children.link(col)


# ------------------------------------------------------------------ materials
def lin(h):
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))


def material(name, hexc, rough, metal=0.0, coat=0.0, glow=0.0, image=None, lift=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    p, out = nt.nodes.new("ShaderNodeBsdfPrincipled"), nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(p.outputs[0], out.inputs["Surface"])
    p.inputs["Base Color"].default_value = (*lin(hexc), 1)
    p.inputs["Roughness"].default_value, p.inputs["Metallic"].default_value = rough, metal
    p.inputs["Coat Weight"].default_value, p.inputs["Coat Roughness"].default_value = coat, 0.12
    if image:
        tex = nt.nodes.new("ShaderNodeTexImage")
        img = bpy.data.images.get(os.path.basename(image))
        if img:
            bpy.data.images.remove(img)
        tex.image = bpy.data.images.load(image)
        tex.image.name = os.path.basename(image)
        tex.image.pack()
        tex.interpolation = "Closest" if "island" in image else "Cubic"
        tex.extension = "EXTEND"
        nt.links.new(tex.outputs["Color"], p.inputs["Emission Color" if glow else "Base Color"])
        if lift:  # a picture in a dim corner, a touch brighter than the wall round it
            nt.links.new(tex.outputs["Color"], p.inputs["Emission Color"])
    if glow or lift:
        p.inputs["Emission Strength"].default_value = glow or lift
    return m


BLACK = material("MAT_keep_frame", "#1B1D20", 0.42)
MAT_ = material("MAT_keep_mat", "#F4F0E8", 0.9)
MAT_CUT = material("MAT_keep_mat_cut", "#FFFDF8", 0.9)
PHOTO = material("MAT_keep_photo", "#FFFFFF", 0.42, coat=0.15, image=f"{REPO}/art/textures/prints/retainiq-win.jpg", lift=0.12)
BRASS, WALNUT = bpy.data.materials["MAT_brass_satin"], bpy.data.materials["MAT_walnut"]
ENGRAVED = material("MAT_keep_engraved", "#2A1A08", 0.7)
CREAM = material("MAT_keep_tv_cream", "#EADBC0", 0.4, coat=0.3)
BEZEL = material("MAT_keep_tv_bezel", "#17181B", 0.32)
GRILLE = material("MAT_keep_tv_grille", "#5B4A3A", 0.85)
TELLTALE = material("MAT_keep_tv_light", "#D8432B", 0.3)
BLUE = material("MAT_keep_blueprint", "#2B5C9E", 0.78)
BLUE_DARK = material("MAT_keep_blueprint_back", "#22497F", 0.8)
SHEET = material("MAT_keep_blueprint_sheet", "#3A70B8", 0.85)
CHALK = material("MAT_keep_chalk", "#F3F6FA", 0.8)
PAPER = material("MAT_keep_paper", "#FBF6EA", 0.85)
STRING = material("MAT_keep_string", "#D9C39A", 0.95)
STEEL = material("MAT_keep_steel", "#B9BEC4", 0.3, 1.0)
SHOT_ROOM = material("MAT_keep_shot_room", "#FFFFFF", 0.6, image=f"{REPO}/art/textures/tv/shot_room.png")
SHOT_ISLAND = material("MAT_keep_shot_island", "#FFFFFF", 0.6, image=f"{REPO}/art/textures/tv/shot_island.png")
SCREEN = {t: material(f"MAT_keep_screen_{t}", "#050608", 0.12, coat=0.6, glow=g, image=f"{REPO}/art/textures/tv/island_{t}.png")
          for t, g in (("day", 1.5), ("night", 2.4))}

for m in SCREEN.values():
    m.use_fake_user = True  # (only one is on the set at a time: the file would drop the other)


# ------------------------------------------------------------------ shapes
def root(name, at, turn, size=1.0):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.05
    o.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Scale(size, 4)
    col.objects.link(o)
    return o


def put(name, bm, mats, parent, m=Matrix(), smooth=False):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for x in mats if isinstance(mats, (list, tuple)) else [mats]:
        me.materials.append(x)
    if smooth:
        me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    o.parent = parent
    o.matrix_parent_inverse = Matrix()
    o.matrix_basis = m
    return o


def box(x0, x1, y0, y1, z0, z1, r=0.0, seg=3, only=None):
    """A box, its edges rounded; only='y': the four that run front to back."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1)))
    if r:
        edges = [e for e in bm.edges if only != "y" or abs((e.verts[0].co - e.verts[1].co).normalized().y) > 0.9]
        bmesh.ops.bevel(bm, geom=edges, offset=r, segments=seg, profile=0.5, affect="EDGES")
    return bm


def uv_from_xz(o, x0, x1, z0, z1):
    layer = o.data.uv_layers.new(name="UVMap")
    for loop in o.data.loops:
        v = o.data.vertices[loop.vertex_index].co
        layer.data[loop.index].uv = ((v.x - x0) / (x1 - x0), (v.z - z0) / (z1 - z0))


def rounded(w, h, r, seg=8):
    pts = []
    for cx, cz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx * (w / 2 - r) + math.cos(a) * r, cz * (h / 2 - r) + math.sin(a) * r))
    return pts


def ring_slab(outer, inner, y0, y1, soft=0.0):
    """A flat ring (outer and inner outlines with as many points), its front at y0, softened on the front edges."""
    bm = bmesh.new()
    def loop(pts, y, grow=0.0):
        return [bm.verts.new((x - math.copysign(grow, x), y, z - math.copysign(grow, z))) for x, z in pts]
    rings = [loop(outer, y1), loop(outer, y0 + soft), loop(outer, y0, soft), loop(inner, y0, -soft), loop(inner, y0 + soft), loop(inner, y1)]
    for a, b in zip(rings, rings[1:]):
        for i in range(len(a)):
            bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i]))
    return bm


def lathe_y(profile, steps=40):
    """Turned about y: (radius, y) pairs, front first; closed at both ends."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / steps), y, r * math.sin(2 * math.pi * i / steps))) for i in range(steps)] for r, y in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            bm.faces.new((a[i], a[(i + 1) % steps], b[(i + 1) % steps], b[i]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    return bm


def tube(points, r, steps=8):
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        q = Vector((0, 0, 1)).rotation_difference(t)
        rings.append([bm.verts.new(p + q @ Vector((r * math.cos(2 * math.pi * k / steps), r * math.sin(2 * math.pi * k / steps), 0))) for k in range(steps)])
    for a, b in zip(rings, rings[1:]):
        for k in range(steps):
            bm.faces.new((a[k], a[(k + 1) % steps], b[(k + 1) % steps], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    return bm


FONTS = {"bagel": f"{REPO}/art/fonts/BagelFatOne-Regular.ttf", "nunito": f"{REPO}/art/fonts/Nunito-ExtraBold-instance.ttf"}


def words(name, text, size, at, mat, parent, font="nunito", align="CENTER", thick=0.0004, line=1.0):
    """Text as a mesh, facing -y, its middle at (x, y, z)."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body, cu.size, cu.align_x, cu.align_y, cu.space_line = text, size, align, "CENTER", line
    cu.font = bpy.data.fonts.load(FONTS[font], check_existing=True)
    cu.extrude, cu.resolution_u = thick, 3
    tmp = bpy.data.objects.new(name, cu)
    col.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    me.name = name
    me.materials.clear()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    o.parent = parent
    o.matrix_basis = Matrix.Translation(at) @ Matrix.Rotation(math.radians(90), 4, "X")
    return o


# ------------------------------------------------------------------ the framed photo
def build_frame():
    # whole and uncropped: the picture keeps its 4 to 3
    W, H, BORDER, BAR, DEEP = 0.50, 0.375, 0.05, 0.016, 0.024
    r = root("photo_frame", (3.1875, 0.74, 1.475), -90)
    hw, hh = W / 2 + BORDER, H / 2 + BORDER
    square = lambda x, z: [(x, z), (-x, z), (-x, -z), (x, -z)]
    put("photo_frame__bar", ring_slab(square(hw + BAR, hh + BAR), square(hw, hh), -DEEP, 0, 0.0022), BLACK, r)
    put("photo_frame__mat", ring_slab(square(hw, hh), square(W / 2, H / 2), -0.011, -0.004), MAT_, r)
    lip = 0.0016  # the cut edge of the mat, whiter than its face
    put("photo_frame__mat_cut", ring_slab(square(W / 2 + lip, H / 2 + lip), square(W / 2 - 0.0004, H / 2 - 0.0004), -0.0114, -0.006), MAT_CUT, r)
    p = put("photo_frame__photo", box(-W / 2, W / 2, -0.007, -0.004, -H / 2, H / 2), PHOTO, r)
    uv_from_xz(p, -W / 2, W / 2, -H / 2, H / 2)
    # the plaque: a small brass plate with the first words cut in it (all of them are in the page)
    z = -hh - BAR - 0.046
    put("photo_frame__plaque", box(-0.105, 0.105, -0.005, 0, z - 0.024, z + 0.024, 0.0018, 2), BRASS, r)
    words("photo_frame__plaque_words", "Where it all began", 0.0205, (0, -0.0053, z), ENGRAVED, r, "bagel")
    for x in (-0.097, 0.097):
        put(f"photo_frame__plaque_pin_{'l' if x < 0 else 'r'}", lathe_y([(0.0012, -0.0068), (0.0024, -0.0062), (0.0026, -0.004)], 12), STEEL, r, Matrix.Translation((x, 0, z)), True)


# ------------------------------------------------------------------ the TV
def build_tv():
    W, H, D, FOOT = 0.236, 0.172, 0.138, 0.016
    r = root("tv", (3.018, 0.172, 0.926), -27)
    put("tv__case", box(-W / 2, W / 2, -D / 2 + 0.008, D / 2, FOOT, FOOT + H, 0.013, 5), WALNUT, r, smooth=True)
    # the cream front, set into the case
    f = -D / 2
    zc = FOOT + H / 2
    face = box(-W / 2 + 0.007, W / 2 - 0.007, f, f + 0.02, FOOT + 0.007, FOOT + H - 0.007, 0.009, 4, only="y")
    put("tv__face", face, CREAM, r)
    # the screen: a black bezel round a picture that bulges a little, 4 to 3
    # as far from the front's left edge as from its top and bottom (owner, 2026-12-24)
    SW, SH = 0.146, 0.1095
    sx = -(W / 2 - 0.007) + (H - 0.014 - SH - 0.019) / 2 + (SW + 0.019) / 2
    put("tv__bezel", ring_slab(rounded(SW + 0.019, SH + 0.019, 0.016), rounded(SW - 0.002, SH - 0.002, 0.011), f - 0.0065, f + 0.004, 0.002), BEZEL, r, Matrix.Translation((sx, 0, zc)), True)
    bm = bmesh.new()
    nx, nz = 24, 18
    grid = []
    for j in range(nz + 1):
        row = []
        for i in range(nx + 1):
            u, v = i / nx * 2 - 1, j / nz * 2 - 1
            row.append(bm.verts.new((u * SW / 2, f - 0.0005 - 0.0052 * (1 - u * u) * (1 - v * v), v * SH / 2)))
        grid.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    s = put("tv__screen", bm, [SCREEN["night"]], r, Matrix.Translation((sx, 0, zc)), True)
    uv_from_xz(s, -SW / 2, SW / 2, -SH / 2, SH / 2)
    # the column of controls: two brass knobs, the grille, a small red light
    kx = sx + (SW + 0.019) / 2 + (W / 2 - 0.007 - sx - (SW + 0.019) / 2) / 2
    for n, (z, rad) in enumerate(((zc + 0.052, 0.0125), (zc + 0.021, 0.0095))):
        put(f"tv__knob_{n}", lathe_y([(rad * 0.82, f - 0.0125), (rad, f - 0.011), (rad, f - 0.003), (rad * 1.18, f - 0.002), (rad * 1.18, f + 0.001)], 36), BRASS, r, Matrix.Translation((kx, 0, z)), True)
        put(f"tv__knob_{n}_mark", box(-0.0009, 0.0009, f - 0.0131, f - 0.012, 0.002, rad * 0.78), BEZEL, r, Matrix.Translation((kx, 0, z)) @ Matrix.Rotation(math.radians(38 if n else -52), 4, "Y"))
    for i in range(6):
        put(f"tv__grille_{i}", box(-0.0125, 0.0125, f - 0.0008, f + 0.002, -0.0016, 0.0016, 0.0007, 2), GRILLE, r, Matrix.Translation((kx, 0, zc - 0.010 - i * 0.0075)))
    put("tv__light", lathe_y([(0.0012, f - 0.0024), (0.0026, f - 0.0014), (0.0026, f + 0.001)], 16), TELLTALE, r, Matrix.Translation((kx, 0, zc - 0.064)), True)
    for x in (-1, 1):
        for y in (-1, 1):
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.0045, radius2=0.0075, depth=FOOT + 0.002, matrix=Matrix.Translation((x * (W / 2 - 0.028), y * (D / 2 - 0.026) + 0.004, FOOT / 2 + 0.001)))
            put(f"tv__foot_{'l' if x < 0 else 'r'}{'f' if y < 0 else 'b'}", bm, BRASS, r, smooth=True)
    # rabbit ears on a small dome
    top = FOOT + H
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=14, radius=0.017, matrix=Matrix.Translation((0, 0.025, top - 0.002)) @ Matrix.Diagonal((1.25, 1, 0.62, 1)))
    put("tv__ears_base", bm, BEZEL, r, smooth=True)
    for x, high in ((-1, 0.07), (1, 0.06)):
        a, b = Vector((x * 0.006, 0.025, top + 0.005)), Vector((x * 0.056, 0.034, top + high))
        put(f"tv__ear_{'l' if x < 0 else 'r'}", tube([a, a.lerp(b, 0.5), b], 0.0011), STEEL, r, smooth=True)
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=8, radius=0.0032, matrix=Matrix.Translation(b))
        put(f"tv__ear_tip_{'l' if x < 0 else 'r'}", bm, BRASS, r, smooth=True)


# ------------------------------------------------------------------ the folder on the door
def build_folder():
    W, H = 0.36, 0.27
    r = root("door_folder", (-0.054, 0.775, 1.32), 90, 1.18)
    # the back leaf with its tab, a sheet of the plan peeping out of it, and the front leaf
    outline = [(-W / 2, -H / 2), (W / 2, -H / 2), (W / 2, H / 2), (-0.02, H / 2), (-0.036, H / 2 + 0.022), (-W / 2 + 0.024, H / 2 + 0.022), (-W / 2, H / 2 + 0.004)]
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in outline]
    bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    for v in [g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)]:
        v.co.y = -0.0016
    put("door_folder__back", bm, BLUE_DARK, r, Matrix.Translation((0, -0.001, 0)))
    tilt = Matrix.Rotation(math.radians(-1.6), 4, "Y")
    m = Matrix.Translation((0.012, -0.0042, 0.0135)) @ tilt
    put("door_folder__sheet", box(-W / 2 + 0.02, W / 2 - 0.012, -0.0008, 0, -H / 2 + 0.01, H / 2 - 0.004), SHEET, r, m)
    edge = [box(-W / 2 + 0.026, W / 2 - 0.018, -0.0011, -0.0007, H / 2 - 0.0105, H / 2 - 0.0095)]
    edge += [box(x - 0.0006, x + 0.0006, -0.0011, -0.0007, H / 2 - 0.017, H / 2 - 0.0095) for x in (-0.12, -0.075, 0.03, 0.055, 0.115)]
    for i, e in enumerate(edge):
        put(f"door_folder__sheet_line_{i}", e, CHALK, r, m)
    front = box(-W / 2, W / 2, -0.0034, -0.0014, -H / 2, H / 2 - 0.018, 0.012, 4, only="y")
    lean = Matrix.Translation((0, -0.0044, 0)) @ Matrix.Translation((0, 0, -H / 2)) @ Matrix.Rotation(math.radians(1.7), 4, "X") @ Matrix.Translation((0, 0, H / 2))
    put("door_folder__front", front, BLUE, r, lean)
    y = -0.0036
    # a plan's double border in chalk
    for n, (inset, wide) in enumerate(((0.009, 0.0011), (0.0125, 0.0005))):
        hw, hh = W / 2 - inset, (H - 0.018) / 2 - inset
        sq = lambda a, b: [(a, b), (-a, b), (-a, -b), (a, -b)]
        put(f"door_folder__line_{n}", ring_slab(sq(hw, hh), sq(hw - wide, hh - wide), y, y + 0.0004), CHALK, r, lean @ Matrix.Translation((0, 0, -0.009)))
    name = words("door_folder__name", "Portfolio\nForge", 0.047, (0, y - 0.0002, 0), CHALK, r, "bagel", "LEFT", 0.0005, 0.78)
    name.matrix_basis = lean @ Matrix.Translation((-0.158, 0, 0.07)) @ name.matrix_basis
    sub = words("door_folder__sub", "The plan of the house", 0.0125, (0, y - 0.0002, 0), CHALK, r, "nunito", "LEFT")
    sub.matrix_basis = lean @ Matrix.Translation((-0.156, 0, 0.0165)) @ sub.matrix_basis
    # its pictures: this very room, clipped on, and the island
    def print_(key, mat, x, z, w, h, deg, rise):
        pm = lean @ Matrix.Translation((x, y - rise, z)) @ Matrix.Rotation(math.radians(deg), 4, "Y")
        put(f"door_folder__print_{key}", box(-w / 2 - 0.005, w / 2 + 0.005, -0.0007, 0, -h / 2 - 0.005, h / 2 + 0.005), PAPER, r, pm)
        o = put(f"door_folder__shot_{key}", box(-w / 2, w / 2, -0.001, -0.0006, -h / 2, h / 2), mat, r, pm)
        uv_from_xz(o, -w / 2, w / 2, -h / 2, h / 2)
        return pm
    print_("island", SHOT_ISLAND, -0.083, -0.07, 0.106, 0.0596, 4.5, 0.0004)
    pm = print_("room", SHOT_ROOM, 0.058, -0.0405, 0.187, 0.1052, -4, 0.0014)
    clip = [(0.0, -0.0016, 0.012), (0.0, -0.0016, -0.017), (0.003, -0.0016, -0.0205), (0.0065, -0.0016, -0.017), (0.0065, -0.0016, 0.007), (0.0045, -0.0016, 0.0105), (0.002, -0.0016, 0.0085), (0.002, -0.0016, -0.012)]
    put("door_folder__clip", tube(clip, 0.0007, 6), STEEL, r, pm @ Matrix.Translation((0.052, 0, 0.0555)), True)
    # string through two brass eyelets, up over the nail
    nail = Vector((0, -0.013, 0.262))
    for x in (-1, 1):
        e = Vector((x * (W / 2 - 0.026), -0.004, H / 2 - 0.01))
        put(f"door_folder__eyelet_{'l' if x < 0 else 'r'}", ring_slab([(0.0062 * math.cos(a), 0.0062 * math.sin(a)) for a in (2 * math.pi * i / 24 for i in range(24))],
            [(0.003 * math.cos(a), 0.003 * math.sin(a)) for a in (2 * math.pi * i / 24 for i in range(24))], -0.0042, -0.001, 0.0005), BRASS, r, Matrix.Translation((e.x, -0.0018, e.z)), True)
        put(f"door_folder__string_{'l' if x < 0 else 'r'}", tube([e + Vector((0, 0.001, -0.001)), e + Vector((0, -0.0035, 0.003)), e.lerp(nail, 0.5) + Vector((0, -0.001, 0)), nail + Vector((x * 0.0025, 0, -0.001)), nail + Vector((0, 0, 0.0024))], 0.0013), STRING, r, smooth=True)
    put("door_folder__nail", lathe_y([(0.0035, -0.0205), (0.0058, -0.0195), (0.006, -0.0178), (0.0021, -0.0172), (0.0019, 0.012)], 20), STEEL, r, Matrix.Translation((0, 0, nail.z)), True)


for build in (build_frame, build_tv, build_folder):
    build()
bpy.context.view_layer.update()
print("KEEPSAKES", len(col.objects), "objects,", sum(len(o.data.polygons) for o in col.objects if o.type == "MESH"), "faces", flush=True)

if "--save" in ARGS:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SAVED", bpy.data.filepath, flush=True)

# ------------------------------------------------------------------ previews (nothing saved)
if "--preview" in ARGS:
    out = ARGS[ARGS.index("--preview") + 1]
    only = ARGS[ARGS.index("--shots") + 1].split(",") if "--shots" in ARGS else None
    mood = ARGS[ARGS.index("--mood") + 1] if "--mood" in ARGS else "lamplit"
    H2D = bpy.data.scenes["House2D"]
    src = open(f"{REPO}/art/scripts/build_lighting.py").read().replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', "")
    exec(src)
    set_mood(H2D, mood)  # noqa: F821
    bpy.data.objects["tv__screen"].data.materials[0] = SCREEN["night" if mood == "lamplit" else "day"]
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    sc = H2D
    sc.cycles.device, sc.cycles.samples = "GPU", 96
    sc.render.image_settings.file_format = "PNG"
    sc.render.resolution_percentage = 100

    def shot(name, look, dist, lens, w, h, turn=0, up=0.1):
        o = bpy.data.objects[look]
        c = o.matrix_world @ Vector((0, 0, 0.1 if look == "tv" else 0))
        front = (o.matrix_world.to_3x3() @ Matrix.Rotation(math.radians(turn), 3, "Z") @ Vector((0, -1, 0))).normalized()
        cd = bpy.data.cameras.new("P")
        cam = bpy.data.objects.new("P", cd)
        sc.collection.objects.link(cam)
        cd.lens = lens
        cam.location = c + front * dist + Vector((0, 0, up))
        cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.camera = cam
        sc.render.resolution_x, sc.render.resolution_y = w, h
        sc.render.filepath = f"{out}/{name}.png"
        bpy.ops.render.render(write_still=True, scene=sc.name)

    if not only or "room" in only:
        sc.camera = bpy.data.objects["CAM_house2d_desktop"]
        sc.render.resolution_x, sc.render.resolution_y = 1600, 900
        sc.render.filepath = f"{out}/room_{mood}.png"
        bpy.ops.render.render(write_still=True, scene=sc.name)
    for name, look, dist, lens, w, h, turn, up in (("frame", "photo_frame", 0.95, 45, 900, 760, 12, 0.0), ("tv", "tv", 0.62, 60, 900, 760, 14, 0.08), ("folder", "door_folder", 0.8, 50, 900, 800, -14, 0.05)):
        if not only or name in only:
            shot(name, look, dist, lens, w, h, turn, up)
    print("PREVIEWS DONE", flush=True)
