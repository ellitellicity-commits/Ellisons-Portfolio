import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler
random.seed(19)
sc = bpy.context.scene

def lin(h):
    h = h.lstrip('#'); f = lambda c: c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2], 16)/255) for i in (0, 2, 4)) + (1,)

def mat(name, hexc, rough=0.35, **kw):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = lin(hexc); p.inputs['Roughness'].default_value = rough
    for k, v in kw.items(): p.inputs[k].default_value = v
    m.diffuse_color = lin(hexc); return m

M_edge = mat('MAT_sticker_edge', '#FFFFFF', 0.35)
FILL = {'lang': mat('MAT_sticker_lang', '#D9CBB3', 0.35),     # --sticker-lang  = room-rug-oat
        'tool': mat('MAT_sticker_tool', '#8FB0C6', 0.35),     # --sticker-tool  = room-chambray
        'ml':   mat('MAT_sticker_ml',   '#C9A45C', 0.35)}     # --sticker-ml    = room-brass
M_ink = mat('MAT_sticker_ink', '#131C26', 0.4)                # --on-sticker    = room-paneling-deep

def getcol(name, parent=None):
    c = bpy.data.collections.get(name)
    if not c:
        c = bpy.data.collections.new(name); (parent or sc.collection).children.link(c)
    return c

SK = [  # id, label, category, glyph (content/site.ts, skills)
 ('python','Python','lang','brace'),('java','Java','lang','brace'),('javascript','JavaScript','lang','brace'),
 ('risc-v','RISC-V Assembly','lang','brace'),('mysql','MySQL','lang','cylinder'),('flask','Flask','tool','gear'),
 ('react','React','tool','gear'),('recharts','Recharts','tool','gear'),('scikit-learn','scikit-learn','tool','gear'),
 ('pytorch','PyTorch','tool','gear'),('pytorch-geometric','PyTorch Geometric','tool','gear'),('groq-api','Groq API','tool','gear'),
 ('git','Git','tool','gear'),('github','GitHub','tool','gear'),('cuda','CUDA','tool','gear'),
 ('gat','Graph Attention Networks','ml','graph'),('graph-mamba','Graph-Mamba','ml','graph'),
 ('tcr-epitope','TCR-Epitope Binding Prediction','ml','graph'),('cs224w','Stanford CS224W','ml','graph')]

def lines_of(label):
    if len(label) <= 12 or ' ' not in label: return [label]
    words = label.split(' '); best = None
    for i in range(1, len(words)):
        a, b = ' '.join(words[:i]), ' '.join(words[i:])
        if best is None or max(len(a), len(b)) < max(len(best[0]), len(best[1])): best = (a, b)
    return list(best)

def outline_rrect(w, h, r, n=8):
    pts = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n+1):
            a = math.radians(a0 + 90*i/n); pts.append((cx + r*math.cos(a), cy + r*math.sin(a)))
    return pts

def outline_circle(d, n=64):
    return [(d/2*math.cos(2*math.pi*i/n), d/2*math.sin(2*math.pi*i/n)) for i in range(n)]

def slab(bm, pts, z0, z1, mi):
    vb = [bm.verts.new((x, y, z0)) for x, y in pts]; vt = [bm.verts.new((x, y, z1)) for x, y in pts]
    fb = bm.faces.new(vb[::-1]); ft = bm.faces.new(vt); fb.material_index = mi; ft.material_index = mi
    for i in range(len(pts)):
        j = (i+1) % len(pts); f = bm.faces.new((vb[i], vb[j], vt[j], vt[i])); f.material_index = mi
    return ft

def stroke(bm, poly, wdt, z0, z1, mi, closed=False):
    """a polyline drawn as a raised ribbon of width wdt"""
    P = [Vector((x, y, 0)) for x, y in poly]
    if closed: P = P + [P[0]]
    for a, b in zip(P, P[1:]):
        d = (b - a); L = d.length
        if L < 1e-7: continue
        n = Vector((-d.y, d.x, 0)).normalized() * wdt/2
        q = [a+n, b+n, b-n, a-n]
        slab(bm, [(v.x, v.y) for v in q], z0, z1, mi)
    for v in P:   # round joints
        slab(bm, [(v.x + wdt/2*math.cos(2*math.pi*i/10), v.y + wdt/2*math.sin(2*math.pi*i/10)) for i in range(10)], z0, z1, mi)

def glyph(bm, kind, cx, cy, s, z0, z1):
    sw = s*0.13
    if kind == 'brace':
        # an original curly brace: two S-curves meeting at a centre nib
        def bez(p0, p1, p2, p3, n=10):
            return [tuple((1-t)**3*a + 3*(1-t)**2*t*b + 3*(1-t)*t**2*c + t**3*d for a, b, c, d in zip(p0, p1, p2, p3)) for t in [i/n for i in range(n+1)]]
        hs = 0.5*s
        upper = bez((0.16*s, hs), (-0.06*s, hs), (0.02*s, 0.06*s), (-0.18*s, 0.0))
        lower = bez((-0.18*s, 0.0), (0.02*s, -0.06*s), (-0.06*s, -hs), (0.16*s, -hs))
        pts = [(cx + x, cy + y) for x, y in upper + lower[1:]]
        stroke(bm, pts, sw, z0, z1, 2)
    elif kind == 'cylinder':
        rx, ry, hh = 0.36*s, 0.13*s, 0.62*s
        top = [(cx + rx*math.cos(a), cy + hh/2 + ry*math.sin(a)) for a in [2*math.pi*i/24 for i in range(24)]]
        stroke(bm, top, sw, z0, z1, 2, closed=True)
        bot = [(cx + rx*math.cos(a), cy - hh/2 + ry*math.sin(a)) for a in [math.pi + math.pi*i/12 for i in range(13)]]
        stroke(bm, bot, sw, z0, z1, 2)
        stroke(bm, [(cx - rx, cy + hh/2), (cx - rx, cy - hh/2)], sw, z0, z1, 2)
        stroke(bm, [(cx + rx, cy + hh/2), (cx + rx, cy - hh/2)], sw, z0, z1, 2)
    elif kind == 'gear':
        R, r_, teeth = 0.46*s, 0.34*s, 8
        pts = []
        for i in range(teeth*4):
            a = 2*math.pi*i/(teeth*4); rr = R if (i % 4) in (0, 1) else r_
            pts.append((cx + rr*math.cos(a + math.pi/teeth/2), cy + rr*math.sin(a + math.pi/teeth/2)))
        # filled gear with a hole: outer slab minus nothing (hole drawn as a fill-colored disc on top)
        slab(bm, pts, z0, z1, 2)
        slab(bm, outline_circle(0.32*s, 24) and [(cx + x, cy + y) for x, y in outline_circle(0.30*s, 24)], z1, z1 + 0.00005, 1)
    elif kind == 'graph':
        nodes = [(cx - 0.34*s, cy - 0.28*s), (cx + 0.36*s, cy - 0.12*s), (cx - 0.04*s, cy + 0.38*s)]
        for a, b in ((0, 1), (1, 2), (2, 0)): stroke(bm, [nodes[a], nodes[b]], sw*0.8, z0, z1, 2)
        for x, y in nodes: slab(bm, [(x + 0.14*s*math.cos(2*math.pi*i/16), y + 0.14*s*math.sin(2*math.pi*i/16)) for i in range(16)], z0, z1 + 0.00003, 2)

def build_sticker(sid, label, cat, gl):
    lines = lines_of(label)
    one_word_short = (' ' not in label) and len(label) <= 5
    T0, T1, TE = 0.0, 0.00025, 0.00035   # vinyl, print surface, raised die-cut edge
    bm = bmesh.new()
    if one_word_short:
        d = 0.040; outer = outline_circle(d); inner = outline_circle(d - 0.0044)
        gsize, gx, gy = 0.011, 0.0, 0.0075
        size = (d, d)
    else:
        L = max(len(l) for l in lines); w = 0.030 + 0.0042*L; h = 0.026 if len(lines) == 1 else 0.034
        outer = outline_rrect(w, h, 0.006); inner = outline_rrect(w - 0.0044, h - 0.0044, 0.0042)
        gsize, gx, gy = 0.012, -w/2 + 0.0115, 0.0
        size = (w, h)
    # white die-cut base (raised edge), category fill inset slightly lower
    slab(bm, outer, T0, TE, 0)
    slab(bm, inner, TE - 0.0001, T1 + 0.00012, 1)
    glyph(bm, gl, gx, gy, gsize, T1 + 0.00012, T1 + 0.00030)
    me = bpy.data.meshes.new('sticker_' + sid); bm.to_mesh(me); bm.free()
    for m_ in (M_edge, FILL[cat], M_ink): me.materials.append(m_)
    o = bpy.data.objects.new('sticker_' + sid, me)
    o['label'] = label; o['label_lines'] = ' / '.join(lines); o['category'] = cat; o['glyph'] = gl
    o['label_pending'] = 'Nunito 800 label waits for the font (#34)'
    bev = o.modifiers.new('Soft edge', 'BEVEL'); bev.width = 0.0001; bev.segments = 2; bev.limit_method = 'ANGLE'
    return o, size

# Nunito at 800 (DESIGN.md, stickers): a static instance of the variable font, made with fontTools
# (python3 -m fontTools.varLib.instancer 'Nunito[wght].ttf' wght=800), since Blender reads a variable font at its default weight only
NUNITO = bpy.data.fonts.load('/Users/eldigardonaz/Portfolio-Forge/art/fonts/Nunito-ExtraBold-instance.ttf', check_existing=True)

def add_label(o, label, size):
    """The sticker's name in Nunito, heavy, in ink (#34; owner 2026-12-12: the stickers looked empty).
    Right of the glyph on a rectangle, under it on a circle. The file is Nunito's variable font,
    at 800 (the static instance above)."""
    lines = lines_of(label)
    w, h = size
    circle = (' ' not in label) and len(label) <= 5
    T = 0.00025 + 0.00012
    cu = bpy.data.curves.new(o.name + '__label', 'FONT')
    cu.body = '\n'.join(lines); cu.font = NUNITO
    cu.size = 0.0064 if circle else 0.0068
    cu.space_line = 0.92; cu.extrude = 0.00002
    cu.align_y = 'CENTER'
    if circle:
        cu.align_x = 'CENTER'; at = (0.0, -0.0062)
    else:
        cu.align_x = 'LEFT'; at = (-w/2 + 0.0205, -0.0004)
    cu.materials.append(M_ink)
    t = bpy.data.objects.new(o.name + '__label', cu)
    o.users_collection[0].objects.link(t)
    t.parent = o; t.matrix_parent_inverse.identity()
    t.location = (at[0], at[1], T)
    # fit inside the fill, leaving the die-cut edge clear
    bpy.context.view_layer.update()
    tw = t.dimensions.x
    room = (w - 0.006) if circle else (w/2 - 0.0035 - at[0])
    if tw > room:
        k = room / tw; t.scale = (k, k, 1.0)
    return t

# ---------- library of all 19 stickers (for the atlas)
lib = getcol('STICKER_library')
for o in list(lib.objects): bpy.data.objects.remove(o, do_unlink=True)
built = {}
x = 14.0
for sid, label, cat, gl in SK:
    o, size = build_sticker(sid, label, cat, gl); lib.objects.link(o)
    o.location = (x + size[0]/2, 0, 0); x += size[0] + 0.01
    built[sid] = (o, size)
lib.hide_render = True

# ---------- laptop lid: the eight "Coursework and extras" stickers + the taped linen label
lid = bpy.data.objects['desk_laptop__lid']
col = lid.users_collection[0]
for o in [o for o in lid.children if o.name.startswith(('desk_laptop__sticker', 'desk_laptop__label'))]:
    for c in list(o.children): bpy.data.objects.remove(c, do_unlink=True)
    bpy.data.objects.remove(o, do_unlink=True)
zs = [v.co.z for v in lid.data.vertices]; ztop = max(zs)
xs = [v.co.x for v in lid.data.vertices]; ys = [v.co.y for v in lid.data.vertices]
cx0, cy0 = (min(xs)+max(xs))/2, (min(ys)+max(ys))/2
layout = [  # sid, x, y (lid-local, from the lid centre), rotation deg; overlaps only at edges
 ('pytorch',           -0.098,  0.070,  -3), ('cuda',      -0.010, 0.068,  2), ('recharts', 0.090, 0.070, -2),
 ('pytorch-geometric', -0.086,  0.012,   2), ('mysql',      0.016, 0.010, -4), ('risc-v',   0.098, 0.006,  3),
 ('gat',               -0.080, -0.060,  -2), ('cs224w',     0.034,-0.058,  3)]
LAPTOP_SCALE = 1.22
lifted = 'recharts'
for sid, lx, ly, rot in layout:
    src, size = built[sid]
    o = bpy.data.objects.new('desk_laptop__sticker_' + sid, src.data); col.objects.link(o)
    for k in ('label', 'label_lines', 'category', 'glyph', 'label_pending'): o[k] = src[k]
    bev = o.modifiers.new('Soft edge', 'BEVEL'); bev.width = 0.0001; bev.segments = 2; bev.limit_method = 'ANGLE'
    o.parent = lid; o.matrix_parent_inverse.identity()
    o.location = (cx0 + lx, cy0 + ly, ztop + 0.00005 + 0.00008*layout.index((sid, lx, ly, rot)))
    o.rotation_euler = (0, 0, math.radians(rot)); o.scale = (LAPTOP_SCALE, LAPTOP_SCALE, 1.0)
    add_label(o, src['label'], size)
    o['label_pending'] = ''

    if sid == lifted:   # one corner peeling up slightly: its own copy of the mesh, bent
        me = src.data.copy(); me.name = 'desk_laptop__sticker_' + sid; o.data = me
        w, h = size
        for v in me.vertices:   # lower-right corner curls up along a diagonal
            d = (v.co.x/(w/2) - v.co.y/(h/2)) - 1.45
            if d > 0: v.co.z += 0.006*d*d
# taped linen label card, text in Kalam (like the paper-stack tabs), lower right
card_me = bpy.data.meshes.new('desk_laptop__label')
bm = bmesh.new(); slab(bm, outline_rrect(0.074, 0.026, 0.0015), 0, 0.0004, 0); bm.to_mesh(card_me); bm.free()
linen = bpy.data.materials.get('MAT_linen_card'); card_me.materials.append(linen)
card = bpy.data.objects.new('desk_laptop__label', card_me); col.objects.link(card)
card.parent = lid; card.matrix_parent_inverse.identity()
card.location = (cx0 + 0.104, cy0 - 0.086, ztop + 0.0009); card.rotation_euler = (0, 0, math.radians(-2.5))
tape = mat('MAT_tape_matte', '#EFEADF', 0.6, **{'Alpha': 0.78})
for tx in (-0.034, 0.034):
    tm = bpy.data.meshes.new('desk_laptop__label_tape'); bm = bmesh.new()
    slab(bm, [(-0.006, -0.008), (0.006, -0.0085), (0.0062, 0.008), (-0.0058, 0.0083)], 0, 0.00015, 0)
    bm.to_mesh(tm); bm.free(); tm.materials.append(tape)
    t = bpy.data.objects.new('desk_laptop__label_tape', tm); col.objects.link(t)
    t.parent = card; t.matrix_parent_inverse.identity(); t.location = (tx, 0.002, 0.0004); t.rotation_euler = (0, 0, math.radians(random.uniform(-12, 12)))
font = bpy.data.fonts.get('Kalam Regular') or bpy.data.fonts.load('/Users/eldigardonaz/Portfolio-Forge/art/fonts/Kalam-Regular.ttf', check_existing=True)
cu = bpy.data.curves.new('desk_laptop__label_text', 'FONT'); cu.body = 'Coursework and extras'; cu.font = font
cu.size = 0.0072; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = 0.00004
tobj = bpy.data.objects.new('desk_laptop__label_text', cu); col.objects.link(tobj)
cu.materials.append(bpy.data.materials['MAT_ink'])
tobj.parent = card; tobj.matrix_parent_inverse.identity(); tobj.location = (0, -0.0005, 0.00045)
bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
print('stickers', len(built), 'on laptop', len(layout))
