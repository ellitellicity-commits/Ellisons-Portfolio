"""The site's name in oak, with Pelari on it: the link thumbnail and the README's title (owner, 2026-12-24: "ELLISON'S PORTFOLIO",
oak wood, "in Bagel Fat One, with Pelari as the mascot, hanging on those words").

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/render_title.py [-- --samples 96 --only thumb|readme]

thumb: two lines, Pelari hanging on to the last S of ELLISON'S, its fingers over the edge and the S giving under the weight,
waving with its left. readme: one line, Pelari bursting through between the two words: the S and the P shoved over, cracked
and chipped, splinters flying. The letters are the font's own shapes with depth and round edges, in the
signs' oak (build_signs.py) on a walnut back; Pelari is build_rise.py's. On a clear ground.
Reads the scene, never saves it. -> art/exports/title/{thumb,readme}.png; scripts/compose-title.ts makes the files from them.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = "/Users/eldigardonaz/Portfolio-Forge"
OUT = f"{ROOT}/art/exports/title"
os.makedirs(OUT, exist_ok=True)
arg = lambda n, d: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
sc = bpy.data.scenes.new("title")
bpy.context.window.scene = sc
font = bpy.data.fonts.load(f"{ROOT}/art/fonts/BagelFatOne-Regular.ttf")
OAK, WALNUT = bpy.data.materials["MAT_sign_board"].copy(), bpy.data.materials["MAT_sign_rail"]
p = next(n for n in OAK.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
p.inputs["Base Color"].links[0].from_node.inputs[7].default_value = (1.0, 0.74, 0.47, 1)  # (a little warmer: seen from far)
p.inputs["Roughness"].default_value = 0.42


def wood(name, tint):
    m = OAK.copy()
    m.name = name
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].links[0].from_node.inputs[7].default_value = (*tint, 1)
    b.inputs["Roughness"].default_value = 0.8
    return m


RAW, DEEP = wood("title_raw", (1.0, 0.92, 0.74)), wood("title_deep", (0.42, 0.25, 0.13))  # fresh wood where it broke; down in a crack


def word(text, at, cut):
    """The word in oak on its walnut back, facing -y: one (oak, walnut) pair a letter, each about its own middle, left to
    right. cut: where in the tree it is cut from."""
    made = []
    for back in (False, True):
        c = bpy.data.curves.new("title_text", "FONT")
        c.body, c.font, c.size, c.align_x, c.space_character = text, font, 1.0, "CENTER", 1.06
        c.extrude, c.bevel_depth, c.bevel_resolution, c.resolution_u = 0.10, 0.03 if back else 0.028, 5, 16
        c.offset = 0.038 if back else 0.0
        o = bpy.data.objects.new("title_text", c)
        sc.collection.objects.link(o)
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(o)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        todo, parts = set(bm.verts), []
        while todo:
            group, edge = set(), [todo.pop()]
            while edge:
                v = edge.pop()
                group.add(v)
                for e in v.link_edges:
                    w = e.other_vert(v)
                    if w in todo:
                        todo.discard(w)
                        edge.append(w)
            parts.append(group)
        parts.sort(key=lambda g: min(v.co.x for v in g) + max(v.co.x for v in g))
        letters = []
        for g in parts:
            keep = bm.copy()
            idx = {v.index for v in g}
            keep.verts.ensure_lookup_table()
            bmesh.ops.delete(keep, geom=[v for v in keep.verts if v.index not in idx], context="VERTS")
            for v in keep.verts:  # stood up; the grain is laid out from the mesh's own origin
                v.co = Vector((v.co.x + cut, (0.15 if back else 0) - v.co.z, v.co.y))
            bmesh.ops.recalc_face_normals(keep, faces=keep.faces)
            out = bpy.data.meshes.new("title_letter")
            keep.to_mesh(out)
            keep.free()
            out.materials.append(WALNUT if back else OAK)
            m = bpy.data.objects.new("title_letter", out)
            m.matrix_world = Matrix.Translation(Vector(at) - Vector((cut, 0, 0)))
            sc.collection.objects.link(m)
            letters.append(m)
        bm.free()
        made.append(letters)
    return [list(pair) for pair in zip(*made)]


def middle(o):
    ps = [o.matrix_world @ v.co for v in o.data.vertices]
    return Vector([(min(q[k] for q in ps) + max(q[k] for q in ps)) / 2 for k in range(3)])


def knock(pair, turn=0.0, swing=0.0, by=(0, 0, 0)):
    """The letter is moved about its middle: turn (degrees, clockwise as seen), swing (its left edge to us), and pushed."""
    m = middle(pair[0])
    for o in pair:
        o.matrix_world = Matrix.Translation(m + Vector(by)) @ Matrix.Rotation(math.radians(turn), 4, "Y") @ Matrix.Rotation(math.radians(swing), 4, "Z") @ Matrix.Translation(-m) @ o.matrix_world


def prism(edge, y0, y1, mat):
    """A flat outline (x, z) given depth: a cutter, or a splinter."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y0, z)) for x, z in edge])
    top = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in top["geom"] if isinstance(v, bmesh.types.BMVert)], vec=(0, y1 - y0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("title_cut")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new("title_cut", me)
    sc.collection.objects.link(o)
    return o


def carve(o, cutters):
    for c in cutters:
        b = o.modifiers.new("cut", "BOOLEAN")
        b.object, b.operation, b.solver, b.material_mode = c, "DIFFERENCE", "EXACT", "TRANSFER"
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    o.data = me


def crack(line, wide):
    """A jagged line (x, z), widest where it starts, cut into the front of a letter."""
    left, right = [], []
    for i, q in enumerate(line):
        a, b = Vector(line[max(0, i - 1)]), Vector(line[min(len(line) - 1, i + 1)])
        d = (b - a).normalized()
        w = wide * (1 - i / (len(line) - 1)) / 2 + 0.002
        left.append((q[0] - d.y * w, q[1] + d.x * w))
        right.append((q[0] + d.y * w, q[1] - d.x * w))
    return prism(left + right[::-1], -0.4, -0.035, DEEP)


def batter(pair, side, rnd):
    """Pelari came through past this letter: bites out of the edge on its side (side: +1 the letter's right), cracks running in from them."""
    o = pair[0]
    ps = [o.matrix_world @ v.co for v in o.data.vertices]
    x1 = max(q.x * side for q in ps) * side
    z0, z1 = min(q.z for q in ps), max(q.z for q in ps)
    h = z1 - z0
    bites, cracks = [], []
    for at, size in ((0.80, 0.068), (0.52, 0.05), (0.20, 0.06)):
        near = [q for q in ps if abs(q.z - (z0 + at * h)) < 0.05 * h]
        x = max(q.x * side for q in near) * side
        c = Vector((x + side * size * 0.25, z0 + at * h))
        bites.append(prism([(c.x + math.cos(g) * size * k, c.y + math.sin(g) * size * k) for g, k in ((math.tau * i / 11, 1.15 if i % 2 else 0.62 + rnd.random() * 0.3) for i in range(11))], -0.4, 0.4, RAW))
        line, q = [], Vector((x + side * 0.02, z0 + at * h))
        slope = rnd.uniform(-0.35, 0.35)
        for i in range(7):
            line.append((q.x, q.y))
            q = q + Vector((-side * rnd.uniform(0.035, 0.06), slope * 0.05 + (0.045 if i % 2 else -0.045) * rnd.uniform(0.6, 1.2)))
        cracks.append(crack(line, 0.034))
    carve(o, bites + cracks)
    carve(pair[1], bites)
    for c in bites + cracks:
        bpy.data.objects.remove(c)


def splinters(rnd, n, inner, outer, z, tall):
    """Chips and slivers of the letters on their way out."""
    out = []
    for i in range(n):
        side = 1 if i % 2 else -1
        long, thin = rnd.uniform(0.07, 0.21), rnd.uniform(0.025, 0.06)
        o = prism([(-long / 2, -thin * 0.2), (-long * 0.1, -thin / 2), (long / 2, 0), (long * 0.05, thin / 2), (-long * 0.4, thin * 0.35)], -thin * 0.4, thin * 0.4, RAW if i % 3 else OAK)
        x, up = rnd.uniform(inner, outer), rnd.uniform(-tall, tall)
        o.matrix_world = Matrix.Translation((side * x, rnd.uniform(-0.75, -0.25), z + up)) @ Matrix.Rotation(math.atan2(up, side * x) * -1 + rnd.uniform(-0.5, 0.5), 4, "Y") @ Matrix.Rotation(rnd.uniform(-0.8, 0.8), 4, "X")
        out.append(o)
    return out


def pelari(pose, at, size):
    o = bpy.data.objects.new("title_pelari", bpy.data.objects[f"folderbox__rr_rise_{pose}"].data)
    o.location, o.scale = at, (size,) * 3
    sc.collection.objects.link(o)
    return [o]


def light(at, power, size, colour):
    d = bpy.data.lights.new("title_l", "AREA")
    d.energy, d.size, d.color = power, size, colour
    o = bpy.data.objects.new("title_l", d)
    o.location, o.rotation_euler = at, (Vector((0, 0, 0.5)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)


light((-3.5, -6, 6), 760, 3, (1, 0.93, 0.82))
light((5, -6, 1), 170, 4, (0.85, 0.85, 1))
light((3, 4, 5), 500, 2, (1, 0.7, 0.35))
w = bpy.data.worlds.new("title_w")
w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = (0.75, 0.7, 0.72, 1), 0.55
sc.world = w
cam = bpy.data.objects.new("title_cam", bpy.data.cameras.new("title_cam"))
cam.data.type, cam.rotation_euler = "ORTHO", (math.pi / 2, 0, 0)
sc.collection.objects.link(cam)
sc.camera = cam
r = sc.render
r.engine, r.film_transparent = "CYCLES", True
r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
sc.view_settings.view_transform = "Standard"
sc.cycles.samples, sc.cycles.use_denoising = int(arg("--samples", "96")), True
try:
    pf = bpy.context.preferences.addons["cycles"].preferences
    pf.compute_device_type = "METAL"
    pf.get_devices()
    for d in pf.devices:
        d.use = True
    sc.cycles.device = "GPU"
except Exception as e:  # noqa: BLE001  (the CPU does it too)
    print("GPU not used:", e)



def thumb():
    a, b = word("ELLISON\u2019S", (0, 0, 0.50), 3.1), word("PORTFOLIO", (0, 0, -0.52), 17.3)
    knock(a[-1], turn=7, by=(0.03, 0, -0.01))  # the S gives a little under the weight
    return [o for pair in a + b for o in pair] + pelari("hang", (2.74, 0.0, 0.08), 0.95)


def readme():
    rnd = random.Random(7)
    a, b = word("ELLISON\u2019S", (-3.13, 0, 0), 3.1), word("PORTFOLIO", (3.22, 0, 0), 17.3)
    batter(a[-1], 1, rnd)
    batter(b[0], -1, rnd)
    knock(a[-1], turn=-12, swing=-11, by=(0.0, -0.05, 0.03))  # shoved over, away from Pelari
    knock(b[0], turn=11, swing=-10, by=(0.0, -0.05, 0.03))
    it = pelari("star", (0, -0.30, -0.52), 1.28)
    it[0].visible_shadow = False  # (it would lie on the P, and the name is to be read first)
    return [o for pair in a + b for o in pair] + it + splinters(rnd, 26, 0.62, 1.12, 0.35, 0.72)


SHOTS = {
    "thumb": (thumb, (0.42, 0.42), 6.5, (2400, 1260)),
    "readme": (readme, (0.04, 0.42), 12.6, (2400, 500)),
}
for name, (make, (x, z), wide, size) in SHOTS.items():
    if arg("--only", name) != name:
        continue
    things = make()
    cam.location, cam.data.ortho_scale = (x, -12, z), wide
    k = float(arg("--scale", "1"))
    (r.resolution_x, r.resolution_y), r.filepath = (int(q * k) for q in size), f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    for o in things:
        bpy.data.objects.remove(o)
    print("DONE", name, flush=True)
