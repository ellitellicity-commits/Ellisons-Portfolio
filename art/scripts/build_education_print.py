"""The Education papers on the desk, printed (owner, 2026-12-12, #50): "the papers are VERY empty!
For Education, list all the Education with the appropriate school logos."

The top sheet of papers_education gets a printed page: a heading and one entry per school
(content/site.ts, education, word for word), each with an emblem beside it. The emblems are our
own, never the universities' logos (owner, 2026-12-12: "don't use them, but it should be close"):
York's is a red shield carrying the lion's head from the York plaque on the trophy shelf; Algoma's
a green shield carrying the Thunderbird from the Algoma medal (both our own shapes, #33).

Every text line is real text again in the panel and the plain view; this print is the art.
Run inside Blender:  exec(open(".../art/scripts/build_education_print.py").read())
Idempotent: removes its own objects (papers_education__print*) first.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
SHEETS = bpy.data.objects["papers_education__sheets"]
ROOT = bpy.data.objects["papers_education"]
COL = SHEETS.users_collection[0]

for o in [o for o in ROOT.children_recursive if o.name.startswith("papers_education__print")]:
    bpy.data.objects.remove(o, do_unlink=True)
for d in (bpy.data.meshes, bpy.data.curves):
    for x in [x for x in d if x.name.startswith("papers_education__print") and x.users == 0]:
        d.remove(x)


def lin(h):
    h = h.lstrip("#")
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


def flat(name, hexc, rough=0.7):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = lin(hexc)
    b.inputs["Roughness"].default_value = rough
    m.diffuse_color = lin(hexc)
    return m


INK = bpy.data.materials["MAT_ink"]
M = {
    "york": flat("MAT_print_york_red", "#B8232F"),     # close to a school red, not York's own
    "algoma": flat("MAT_print_algoma_green", "#2F5D3A"),
    "cream": flat("MAT_print_cream", "#F4EDE0"),
    "gold": flat("MAT_print_gold", "#C9A45C"),          # room-brass
    "rule": flat("MAT_print_rule", "#C9BBA5"),
}
# static instances of Nunito (fontTools instancer; Blender reads a variable font at one weight only)
NUNITO_XB = bpy.data.fonts.load(f"{REPO}/art/fonts/Nunito-ExtraBold-instance.ttf", check_existing=True)
NUNITO = bpy.data.fonts.load(f"{REPO}/art/fonts/Nunito-SemiBold-instance.ttf", check_existing=True)
BAGEL = bpy.data.fonts.get("Bagel Fat One Regular") or bpy.data.fonts.load(f"{REPO}/art/fonts/BagelFatOne-Regular.ttf", check_existing=True)

# the sheet's top face, from above
dg = bpy.context.evaluated_depsgraph_get()
se = SHEETS.evaluated_get(dg)
ws = [SHEETS.matrix_world @ Vector(c) for c in SHEETS.bound_box]
X0, X1 = min(v.x for v in ws), max(v.x for v in ws)
Y0, Y1 = min(v.y for v in ws), max(v.y for v in ws)


def top_z(x, y):
    inv = SHEETS.matrix_world.inverted()
    o = inv @ Vector((x, y, 2.0))
    d = (inv.to_3x3() @ Vector((0, 0, -1))).normalized()
    ok, loc, _n, _i = se.ray_cast(o, d)
    return (SHEETS.matrix_world @ loc).z if ok else max(v.z for v in ws)


def parent(o):
    """parent to the papers, keeping o.location as a world position (its matrix is not evaluated yet)"""
    COL.objects.link(o)
    o.parent = ROOT
    o.matrix_parent_inverse = ROOT.matrix_world.inverted()
    return o


def text(name, body, x, y, size, font=NUNITO, width=None, bold=0.0, mat=INK, align="LEFT"):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body, cu.font, cu.size = body, font, size
    cu.align_x, cu.align_y = align, "TOP"
    cu.offset = bold
    cu.space_line = 1.05
    if width:
        cu.text_boxes[0].width = width
    cu.materials.append(mat)
    o = bpy.data.objects.new(name, cu)
    o.location = (x, y, top_z(x, y) + 0.00012)
    return parent(o)


def shield(name, cx, cy, w, h, mat, lift=0.00008):
    """a heater shield: flat top, straight sides, curving to a point"""
    # straight sides down to a little under the middle, then a curve to the point (a quadratic)
    side = (w / 2, -0.05 * h)
    curve = [((1 - t) ** 2 * side[0] + 2 * (1 - t) * t * (w / 2) + t * t * 0.0,
              (1 - t) ** 2 * side[1] + 2 * (1 - t) * t * (-0.38 * h) + t * t * (-h / 2)) for t in [i / 14 for i in range(15)]]
    right = [(w / 2, h / 2)] + curve            # top-right corner down to the point
    pts = [(-w / 2, h / 2)] + right + [(-x, y) for x, y in reversed(curve[:-1])]
    bm = bmesh.new()
    z = top_z(cx, cy) + lift
    bm.faces.new([bm.verts.new((cx + x, cy + y, z)) for x, y in pts])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    return parent(bpy.data.objects.new(name, me))


def emblem(name, sources, cx, cy, width, mats):
    """our trophy emblem, laid flat on the page as print (a thin relief), `width` across"""
    ref = bpy.data.objects[sources[0]]
    allv = [o.matrix_world @ v.co for s in sources for o in [bpy.data.objects[s]] for v in o.data.vertices]
    c = sum(allv, Vector()) / len(allv)
    tilt = ref.parent.matrix_world.to_quaternion().to_matrix().to_4x4()
    span = max(v.x for v in allv) - min(v.x for v in allv)
    k = width / span
    z = top_z(cx, cy) + 0.00016
    to_page = (Matrix.Translation((cx, cy, z)) @ Matrix.Diagonal((k, k, k * 0.08, 1))
               @ Matrix.Rotation(math.radians(-90), 4, "X") @ tilt.inverted() @ Matrix.Translation(-c))
    for s, mat in zip(sources, mats):
        src = bpy.data.objects[s]
        me = src.data.copy()
        me.name = f"{name}_{s.split('__')[-1]}"
        me.transform(to_page @ src.matrix_world)
        me.materials.clear()
        me.materials.append(mat)
        parent(bpy.data.objects.new(me.name, me))


W = X1 - X0
L = X0 + 0.030 * W / 0.235      # left margin
text("papers_education__print_heading", "Education", (X0 + X1) / 2, Y1 - 0.034, 0.020, font=BAGEL, align="CENTER")
# a thin rule under the heading
bm = bmesh.new()
zr = top_z((X0 + X1) / 2, Y1 - 0.062) + 0.0001
for a, b in (((X0 + 0.02, Y1 - 0.0625), (X1 - 0.02, Y1 - 0.0625)),):
    v = [bm.verts.new((a[0], a[1] - 0.0004, zr)), bm.verts.new((b[0], b[1] - 0.0004, zr)),
         bm.verts.new((b[0], b[1] + 0.0004, zr)), bm.verts.new((a[0], a[1] + 0.0004, zr))]
    bm.faces.new(v)
me = bpy.data.meshes.new("papers_education__print_rule")
bm.to_mesh(me)
bm.free()
me.materials.append(M["rule"])
parent(bpy.data.objects.new("papers_education__print_rule", me))

TX = X0 + 0.082                  # text column, right of the emblems
TW = X1 - 0.016 - TX
ENTRIES = [  # content/site.ts, education (school split into name and campus/faculty)
    ("york", "York University", "Lassonde School of Engineering",
     ["Bachelor of Science, Computer Science Honours.", "Expected Graduation: Spring/Fall 2029."],
     ["trophy_3_plaque__lion_mane", "trophy_3_plaque__lion_face", "trophy_3_plaque__lion_muzzle", "trophy_3_plaque__lion_details"],
     [M["cream"], M["cream"], M["cream"], M["york"]]),
    ("algoma", "Algoma University", "Brampton Campus",
     ["Bachelor of Computer Science Honours, 2024 to 2026.", "Cumulative GPA: 3.70 / 4.00."],
     ["trophy_4_medal__thunderbird", "trophy_4_medal__thunderbird_details"],
     [M["gold"], M["algoma"]]),
]
y = Y1 - 0.086
for key, school, part, lines, src, mats in ENTRIES:
    shield(f"papers_education__print_{key}_shield", L + 0.021, y - 0.030, 0.040, 0.050, M[key])
    emblem(f"papers_education__print_{key}_emblem", src, L + 0.021, y - 0.025, 0.029, mats)
    text(f"papers_education__print_{key}_school", school, TX, y, 0.0122, font=NUNITO_XB)
    text(f"papers_education__print_{key}_part", part, TX, y - 0.0160, 0.0090)
    text(f"papers_education__print_{key}_lines", "\n".join(lines), TX, y - 0.0315, 0.0082, width=TW)
    y -= 0.112

bpy.ops.wm.save_as_mainfile(filepath=f"{REPO}/scene.blend")
print("education print:", sorted(o.name for o in ROOT.children_recursive if "__print" in o.name))
