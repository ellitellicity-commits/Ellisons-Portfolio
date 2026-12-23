"""Shared by the builders and renderers of the popups' small toys (build_block_intros.py, build_paper_props.py; #100):
rounded pieces in the house's own materials, each in a collection that is in no scene, and one soft light to picture them in.
"""
import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

D, M = bpy.data.objects, bpy.data.materials
COL, PREFIX = None, ""


def collection(name, prefix):
    """The pieces made from here on go in this collection, under this prefix; what it held before goes."""
    global COL, PREFIX
    COL, PREFIX = bpy.data.collections.get(name) or bpy.data.collections.new(name), prefix
    COL.use_fake_user = True
    for o in list(COL.objects):
        bpy.data.meshes.remove(o.data, do_unlink=True)
    return COL


MM = 0.001


def mat(name, colour, rough=0.6, metal=0.0, glow=0.0):
    m = M.get(name) or M.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rough, metal
    b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = (*colour, 1), glow
    return m


def part(name, bm, mats, smooth=40):
    me = bpy.data.meshes.new(f"{PREFIX}{name}")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set("use_smooth", [bool(smooth)] * len(me.polygons))
    if smooth and smooth < 180:
        me.set_sharp_from_angle(angle=math.radians(smooth))
    o = D.new(f"{PREFIX}{name}", me)
    COL.objects.link(o)
    return o


def add(bm, make, at=(0, 0, 0), scale=(1, 1, 1), rot=None, idx=0):
    t = bmesh.new()
    make(t)
    m = Matrix.Translation(at) @ (rot or Matrix()) @ Matrix.Diagonal((*scale, 1))
    bmesh.ops.transform(t, matrix=m, verts=t.verts)
    for f in t.faces:
        f.material_index = idx
    me = bpy.data.meshes.new("tmp")
    t.to_mesh(me)
    n = len(bm.faces)
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    for f in bm.faces[n:]:
        f.material_index = idx
    bpy.data.meshes.remove(me)
    t.free()


ball = lambda t: bmesh.ops.create_uvsphere(t, u_segments=40, v_segments=24, radius=1)


def rounded(bm, size, at, r, idx=0, rot=None):
    def make(t):
        bmesh.ops.create_cube(t, size=1)
        bmesh.ops.scale(t, vec=size, verts=t.verts)
        bmesh.ops.bevel(t, geom=t.edges[:], offset=r, segments=4, affect="EDGES", profile=0.5)
    add(bm, make, at, (1, 1, 1), rot, idx)


def rod(bm, a, b, r, idx=0):
    a, b = Vector(a), Vector(b)
    q = (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
    add(bm, lambda t: bmesh.ops.create_cone(t, cap_ends=True, segments=20, radius1=1, radius2=1, depth=1), (a + b) / 2, (r, r, (b - a).length), q, idx)


def plate(bm, outline, depth, idx=0, bevel=0.0, y=0.0):
    """A flat piece facing -Y, `depth` thick, its outline in x and z."""
    def make(t):
        f = t.faces.new([t.verts.new((x, 0, z)) for x, z in outline])
        e = bmesh.ops.extrude_face_region(t, geom=[f])
        bmesh.ops.translate(t, vec=(0, -depth, 0), verts=[v for v in e["geom"] if isinstance(v, bmesh.types.BMVert)])
        if bevel:
            front = [g for g in t.edges if all(abs(v.co.y + depth) < 1e-7 for v in g.verts)]
            bmesh.ops.bevel(t, geom=front, offset=bevel, segments=3, affect="EDGES", profile=0.5)
    add(bm, make, (0, y, 0), idx=idx)


star = lambda r, k=0.52, n=5: [((r if i % 2 == 0 else r * k) * math.sin(math.pi * i / n), (r if i % 2 == 0 else r * k) * math.cos(math.pi * i / n)) for i in range(2 * n)]
disc = lambda r, n=48, cx=0.0, cz=0.0: [(cx + r * math.cos(2 * math.pi * i / n), cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def shoot(shots, out, prefix, only=None):
    """A picture of each: {name: (object or objects, turn (degrees), width and height (m), px wide, its middle's height (m))}."""
    os.makedirs(out, exist_ok=True)
    sc = bpy.data.scenes.new("props")
    bpy.context.window.scene = sc
    sc.world = bpy.data.worlds.new("props")
    sc.world.use_nodes = True
    sky = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
    sky.inputs[0].default_value, sky.inputs[1].default_value = (0.78, 0.76, 0.74, 1), 0.75
    sun = D.new("props_sun", bpy.data.lights.new("props_sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.data.color = 2.6, 0.5, (1.0, 0.93, 0.84)
    sun.rotation_euler = (math.radians(48), 0, math.radians(-34))
    cam = D.new("props_cam", bpy.data.cameras.new("props_cam"))
    cam.data.type, cam.rotation_euler, cam.location = "ORTHO", (math.pi / 2, 0, 0), (0, -2, 0)
    for o in (sun, cam):
        sc.collection.objects.link(o)
    sc.camera = cam
    r = sc.render
    r.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising = "GPU", 64, True
    r.film_transparent = True
    r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
    sc.view_settings.view_transform, sc.view_settings.look = "AgX", "AgX - Medium High Contrast"
    for name, (src, turn, w, h, px, z) in shots.items():
        if only and name not in only:
            continue
        objs = [D[f"{prefix}{s}"] for s in ([src] if isinstance(src, str) else src)]
        for o in objs:
            sc.collection.objects.link(o)
            o.matrix_world = Euler([math.radians(a) for a in turn]).to_matrix().to_4x4()
        cam.data.ortho_scale, cam.location.z = max(w, h), z
        r.resolution_x, r.resolution_y = px, round(px * h / w)
        r.filepath = f"{out}/{name}.png"
        bpy.ops.render.render(write_still=True, scene=sc.name)
        for o in objs:
            sc.collection.objects.unlink(o)
        print("DONE", name, flush=True)
