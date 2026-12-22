"""The desk's papers, laptop and pencil cup for the 3D room, close enough to read (Step 5, #80, objects 12, 13).

As export_trophies.py: in 3D the camera leans over the desk where the flat house cuts to a close-up, and the
copies in extras.glb are made for the view from across the room (their print cannot be read there). These are
the scene's own models. What is printed or stuck on (both top sheets, the laptop's lid with its stickers) is
drawn from above by Blender into one image each, so a sheet can bend and a sticker can peel with its print.

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/export_desk.py
    npx tsx scripts/optimize-glb.ts --only desk     (it rewrites manifest.json: keep the other entries)

Reads the scene and never saves it. Writes art/exports/room3d/raw/desk.glb and the images beside it.

Nodes (the names the room moves them by: src/room3d/desk.ts):
- papers_education, papers_interests       folder, clip, tab and the sheets that stay
- papers_education__sheets                 its top sheet (slides, its corner flutters)
- papers_interests__sheet_1..5             5 is the top one, the list
- desk_laptop (base, keyboard), desk_laptop__lid (turns about its hinge), desk_laptop__display,
  desk_laptop__sticker_<id>
- desk_pencil_cup
"""
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import box_fit_2d, convex_hull_2d

REPO = "/Users/eldigardonaz/Portfolio-Forge"
RAW = f"{REPO}/art/exports/room3d/raw"
OUT = f"{RAW}/desk.glb"
os.makedirs(RAW, exist_ok=True)
D = bpy.data.objects
dg = bpy.context.evaluated_depsgraph_get()
scratch = bpy.data.scenes.new("desk_export")


def principled(m):
    return next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def shows(o):
    return not o.name.endswith("__rt") and not o.hide_render and o.type in ("MESH", "FONT")


# ---- from above, without light: just the colours
def flat_colour(name):
    m = bpy.data.materials.get(f"{name}_flat")
    if m:
        return m
    c = tuple(principled(bpy.data.materials[name]).inputs["Base Color"].default_value)
    m = bpy.data.materials.new(f"{name}_flat")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e, out = nt.nodes.new("ShaderNodeEmission"), nt.nodes.new("ShaderNodeOutputMaterial")
    e.inputs["Color"].default_value = c
    nt.links.new(e.outputs[0], out.inputs["Surface"])
    return m


def from_above(name, objs, frame, w, h, px):
    """An image of these objects seen straight down in `frame` (its x to the right, y up), w by h metres."""
    s = bpy.data.scenes.new(f"above_{name}")
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        for i, m in enumerate(o.data.materials):  # (in place: clearing the slots would lose which face has which)
            me.materials[i] = flat_colour(m.name)
        k = bpy.data.objects.new(f"above_{o.name}", me)
        k.matrix_world = frame.inverted() @ o.matrix_world
        s.collection.objects.link(k)
    cam = bpy.data.objects.new("above_cam", bpy.data.cameras.new("above_cam"))
    cam.data.type, cam.data.ortho_scale = "ORTHO", max(w, h)
    cam.location = (0, 0, 0.5)
    s.collection.objects.link(cam)
    s.camera = cam
    s.render.engine = "CYCLES"
    s.cycles.samples, s.cycles.use_denoising, s.cycles.max_bounces = 32, False, 0
    s.render.resolution_x, s.render.resolution_y = px, round(px * h / w)
    s.view_settings.view_transform, s.view_settings.look = "Standard", "None"
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGB"
    s.render.filepath = f"{RAW}/desk_{name}.png"
    bpy.ops.render.render(write_still=True, scene=s.name)
    print("IMAGE", name, s.render.resolution_x, s.render.resolution_y, flush=True)
    m = bpy.data.materials.new(f"MAT_desk_{name}")
    m.use_nodes = True
    t = m.node_tree.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(s.render.filepath)
    p = principled(m)
    m.node_tree.links.new(t.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Metallic"].default_value = 0
    return m


def plain(name):
    m = bpy.data.materials.get(f"{name}_3d")
    if m:
        return m
    src = principled(bpy.data.materials[name])
    m = bpy.data.materials.new(f"{name}_3d")
    m.use_nodes = True
    p = principled(m)
    for k in ("Base Color", "Metallic", "Roughness"):
        p.inputs[k].default_value = src.inputs[k].default_value
    return m


# ---- pieces
frames = {}  # each node's place in the room


def add(name, bm, mats, frame, parent=None):
    """A node called `name` at `frame`; the mesh is given in that frame."""
    me = bpy.data.meshes.new(name)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new(f"{name}_3d", me)
    o["pf_part"], o["pf_group"] = name, "desk"
    scratch.collection.objects.link(o)
    if parent:
        o.parent = parent
        o.matrix_parent_inverse = Matrix()
        o.matrix_basis = frames[parent.name].inverted() @ frame
    else:
        o.matrix_world = frame
    frames[o.name] = frame.copy()
    print("PART", name, len(me.polygons), "triangles", flush=True)
    return o


def merged(objs, frame, skip=None):
    whole, mats = bmesh.new(), []
    whole.loops.layers.uv.new("UVMap")
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        me.transform(frame.inverted() @ o.matrix_world)
        slots = []
        for m in o.data.materials:
            m = plain(m.name)
            if m not in mats:
                mats.append(m)
            slots.append(mats.index(m))
        for f in me.polygons:
            f.material_index = slots[f.material_index] if slots else 0
        start = len(whole.faces)
        whole.from_mesh(me)
        bpy.data.meshes.remove(me)
        if skip and o in skip:
            whole.faces.ensure_lookup_table()
            bmesh.ops.delete(whole, geom=[f for f in whole.faces[start:] if skip[o](f)], context="FACES")
    return whole, mats


def boxes(o):
    """The loose pieces of a mesh, lowest first: (top z, the piece's corner points), in the world."""
    bm = bmesh.new()
    bm.from_mesh(o.evaluated_get(dg).to_mesh())
    bm.transform(o.matrix_world)
    left, out = set(bm.verts), []
    while left:
        todo, got = [left.pop()], []
        while todo:
            v = todo.pop()
            got.append(v.co.copy())
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in left:
                    left.remove(w)
                    todo.append(w)
        out.append((max(p.z for p in got), got))
    bm.free()
    return sorted(out, key=lambda t: t[0])


def sheet_frame(pts):
    """A sheet's own frame: its middle, x along its short side to the right, y away from the camera; and its size."""
    z = max(p.z for p in pts)
    a = -box_fit_2d([(p.x, p.y) for p in pts])
    a = (a + math.pi / 4) % (math.pi / 2) - math.pi / 4  # the turn nearest none
    x, y = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
    (u0, u1), (v0, v1) = ((min(p.dot(k) for p in pts), max(p.dot(k) for p in pts)) for k in (x, y))
    m = Matrix((x, y, Vector((0, 0, 1)))).transposed().to_4x4()
    m.translation = x * (u0 + u1) / 2 + y * (v0 + v1) / 2 + Vector((0, 0, z))
    print("SHEET", round(math.degrees(a), 2), round(u1 - u0, 4), round(v1 - v0, 4), flush=True)
    return m, u1 - u0, v1 - v0


def sheet(name, frame, w, h, mat, parent, nx=1, ny=1):
    """A sheet of paper: one face, seen from both sides, cut fine enough to bend."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    v = [[bm.verts.new((w * (i / nx - 0.5), h * (j / ny - 0.5), 0)) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]))
            for l in f.loops:
                l[uv].uv = (l.vert.co.x / w + 0.5, l.vert.co.y / h + 0.5)
    return add(name, bm, [mat], frame, parent)


PAPER = plain("MAT_paper")

# ---- the Education papers: every sheet is in one mesh, the top one is taken out of it
root = D["papers_education"]
kids = [o for o in root.children_recursive if shows(o)]
stack = D["papers_education__sheets"]
pieces = boxes(stack)
frame, w, h = sheet_frame(pieces[-1][1])
floor_z = pieces[-2][0]
printed = [o for o in kids if "__print_" in o.name]
inv = root.matrix_world.inverted()
body, mats = merged([o for o in kids if o not in printed], root.matrix_world,
                    {stack: lambda f, z=(floor_z + 1e-5): all((root.matrix_world @ v.co).z > z - 1e-5 for v in f.verts) and (root.matrix_world @ f.calc_center_median()).z > z})
edu = add("papers_education", body, mats, root.matrix_world.copy())
look = from_above("education", [stack, *printed], frame, w, h, 1536)
principled(look).inputs["Roughness"].default_value = 0.85
sheet("papers_education__sheets", frame, w, h, look, edu)

# ---- the Interests papers: five sheets, each its own object
root = D["papers_interests"]
kids = [o for o in root.children_recursive if shows(o)]
sheets = [D[f"papers_interests__sheet_{k}"] for k in range(1, 6)]
printed = [o for o in kids if "__print_" in o.name]
rest = [o for o in kids if o not in printed and "__sheet_" not in o.name]
body, mats = merged(rest, root.matrix_world)
ints = add("papers_interests", body, mats, root.matrix_world.copy())
for k, o in enumerate(sheets, 1):
    frame, w, h = sheet_frame(boxes(o)[-1][1])
    mat = PAPER
    if k == 5:
        mat = from_above("interests", [o, *printed], frame, w, h, 1536)
        principled(mat).inputs["Roughness"].default_value = 0.85
    sheet(f"papers_interests__sheet_{k}", frame, w, h, mat, ints)

# ---- the laptop: base, lid, and each sticker as a card cut to its own outline
root = D["desk_laptop"]
lid = D["desk_laptop__lid"]
R = root.matrix_world.copy()
body, mats = merged([D[f"desk_laptop__{k}"] for k in ("base", "feet", "deck", "keywell", "keys", "legends", "trackpad", "hinge")], R)
lap = add("desk_laptop", body, mats, R)
pts = [R.inverted() @ (lid.matrix_world @ Vector(c)) for c in lid.bound_box]
x0, x1 = min(p.x for p in pts), max(p.x for p in pts)
y0, y1 = min(p.y for p in pts), max(p.y for p in pts)
hinge = R @ Matrix.Translation(((x0 + x1) / 2, y1, min(p.z for p in pts)))  # along its back edge
on_lid = [o for o in lid.children_recursive if shows(o) and o.name not in ("desk_laptop__screen", "desk_laptop__display")]  # (its outside)
above = R @ Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, max(p.z for p in pts)))
W, H = x1 - x0, y1 - y0
stick = from_above("lid", [lid, *on_lid], above, W, H, 2048)
principled(stick).inputs["Roughness"].default_value = 0.35
body, mats = merged([lid, D["desk_laptop__screen"]], hinge)
top = add("desk_laptop__lid", body, mats, hinge, lap)
body, mats = merged([D["desk_laptop__display"]], hinge)
add("desk_laptop__display", body, mats, hinge, top)


def card(name, objs, thick):
    """A thin card with the outline of these objects from above, its face the picture from above."""
    v = []
    for o in objs:
        me = o.evaluated_get(dg).to_mesh()
        m = above.inverted() @ o.matrix_world
        v += [m @ p.co for p in me.vertices]
    flat = [Vector((p.x, p.y)) for p in v]
    hull = [flat[i] for i in convex_hull_2d(flat)]
    out = [hull[0]]
    for p in hull[1:]:
        if (p - out[-1]).length > 0.0006:
            out.append(p)
    mid = sum(out, Vector((0, 0))) / len(out)
    z = max(p.z for p in v)
    at = above @ Matrix.Translation((mid.x, mid.y, z))
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    up = [bm.verts.new((p.x - mid.x, p.y - mid.y, 0)) for p in out]
    down = [bm.verts.new((p.x - mid.x, p.y - mid.y, -thick)) for p in out]
    c = bm.verts.new((0, 0, 0))
    n = len(up)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((c, up[i], up[j]))
        bm.faces.new((up[i], down[i], down[j], up[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(q.normal.z for q in bm.faces if c in q.verts) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    for q in bm.faces:
        for l in q.loops:
            l[uv].uv = ((l.vert.co.x * 0.997 + mid.x) / W + 0.5, (l.vert.co.y * 0.997 + mid.y) / H + 0.5)
    # its back, seen when it peels: the white of its own edge
    edge = up[0].co * 0.975
    white = ((edge.x + mid.x) / W + 0.5, (edge.y + mid.y) / H + 0.5)
    under = bm.verts.new((0, 0, -thick))
    for i in range(n):
        f = bm.faces.new((under, down[(i + 1) % n], down[i]))
        f.normal_update()
        if f.normal.z > 0:
            f.normal_flip()
        for l in f.loops:
            l[uv].uv = white
    add(name, bm, [stick], at, top)


for o in sorted((o for o in lid.children if o.name.startswith("desk_laptop__sticker_")), key=lambda o: o.name):
    card(o.name, [o], 0.0006)
card("desk_laptop__label", [D["desk_laptop__label"], D["desk_laptop__label_tape"], D["desk_laptop__label_tape.001"]], 0.0006)

# ---- the pencil cup
root = D["pencil_cup"]
body, mats = merged([o for o in root.children_recursive if shows(o)], root.matrix_world)
# (the old one is part of the furniture's single mesh and stays: this one is a hair larger, right over it)
base = Vector((sum(v.co.x for v in body.verts) / len(body.verts), sum(v.co.y for v in body.verts) / len(body.verts), 0))
body.transform(Matrix.Translation(base) @ Matrix.Diagonal((1.035, 1.035, 1.01, 1)) @ Matrix.Translation(-base))
add("desk_pencil_cup", body, mats, root.matrix_world.copy())

bpy.context.window.scene = scratch
vl = scratch.view_layers[0]
vl.update()
for o in scratch.objects:
    o.select_set(True, view_layer=vl)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_extras=True, export_cameras=False,
                          export_lights=False, export_yup=True, export_apply=True, export_normals=True, export_animations=False,
                          export_image_format="AUTO", export_draco_mesh_compression_enable=False)
print(f"EXPORTED desk: {sum(len(o.data.polygons) for o in scratch.objects)} triangles, {os.path.getsize(OUT) // 1024} KB raw", flush=True)
