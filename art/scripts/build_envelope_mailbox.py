# Builds the envelope mailbox in scene.blend (Room scene), run from Blender's Python.
# The shape follows the owner's own icon, public/brand/envelope-mail.svg (viewBox 128 x 128):
# rounded body (rect 12,28 104x76 rx 18), V flap (M18 38 L56 66 Q64 72 72 66 L110 38),
# button eyes (46,83) and (82,83), a smile (M57 85 Q64 93 71 85), cheeks (32,90) and (96,90).
# Colors are the icon's, softened toward the room (owner decision, #33): linen body, a softer
# periwinkle trim (kept apart from the LinkedIn blue on the bridge), pastel pink felt cheeks.
import bpy, bmesh, math
from mathutils import Vector, Matrix, Euler

sc = bpy.context.scene
FRONT_YAW = math.radians(20)
LOC = (0.76, 0.30, 0.012)

def lin(h):
    h = h.lstrip('#'); f = lambda c: c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2], 16)/255) for i in (0, 2, 4)) + (1,)

def mat(name, hexc, rough, **kw):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = lin(hexc); p.inputs['Roughness'].default_value = rough
    for k, v in kw.items(): p.inputs[k].default_value = v
    m.diffuse_color = lin(hexc); return m

M_body = mat('MAT_envelope_linen', '#F1E9DC', 0.45, **{'Coat Weight': 0.1})
M_trim = mat('MAT_envelope_trim', '#4A69C2', 0.35, **{'Coat Weight': 0.25, 'Coat Roughness': 0.15})
M_inside = mat('MAT_envelope_inside', '#9C8F7C', 0.8)
M_cheek = mat('MAT_felt_pink', '#F2B6BF', 0.9, **{'Sheen Weight': 0.4, 'Sheen Roughness': 0.5})
M_thread = mat('MAT_thread_trim', '#4A69C2', 0.6)
M = bpy.data.materials

# ---------- archive the cedar mailbox (kept, hidden, never deleted)
arch = bpy.data.collections.get('ARCHIVE_mailbox_cedar')
if not arch:
    arch = bpy.data.collections.new('ARCHIVE_mailbox_cedar'); sc.collection.children.link(arch)
col = bpy.data.collections['GLB_mailbox']
old_root = bpy.data.objects.get('mailbox')
if old_root and old_root.get('style') != 'envelope':
    for o in [old_root] + list(old_root.children_recursive):
        for c in list(o.users_collection): c.objects.unlink(o)
        arch.objects.link(o); o.name = 'archive_cedar_' + o.name
for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
for c in list(bpy.data.collections):
    if c.name == 'CUT_mailbox':
        for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(c)
lc = bpy.context.view_layer.layer_collection.children.get('ARCHIVE_mailbox_cedar')
if lc: lc.exclude = True
arch.hide_render = True

# ---------- icon space -> mailbox space (x right, z up, front face at y = -D/2)
W = 0.150; k = W/104.0
H = 76*k; D = 0.070
Z0 = 0.018 + 0.080 + 0.008          # feet + post + saddle
def P(u, v):                          # icon (u, v) -> (x, z)
    return ((u - 64)*k, Z0 + (66 - v)*k + H/2 - 0*k)

def rrect(w, h, r, n=10):
    pts = []
    for cx, cz, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n+1):
            a = math.radians(a0 + 90*i/n); pts.append((cx + r*math.cos(a), cz + r*math.sin(a)))
    return pts

def prism_y(bm, pts2, y0, y1, mi=0):
    """polygon in (x, z) extruded along y from y0 to y1"""
    a = [bm.verts.new((x, y0, z)) for x, z in pts2]; b = [bm.verts.new((x, y1, z)) for x, z in pts2]
    f0 = bm.faces.new(a); f1 = bm.faces.new(b[::-1]); f0.material_index = mi; f1.material_index = mi
    for i in range(len(pts2)):
        j = (i+1) % len(pts2); f = bm.faces.new((a[i], b[i], b[j], a[j])); f.material_index = mi
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return a, b

def tube(bm, pts3, r, closed=False, seg=12):
    P3 = [Vector(p) for p in pts3]
    if closed: P3 = P3 + [P3[0], P3[1]]
    rings = []
    for i, p in enumerate(P3):
        a = P3[max(0, i-1)]; b = P3[min(len(P3)-1, i+1)]; t = (b - a).normalized()
        up = Vector((0, -1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
        n1 = t.cross(up).normalized(); n2 = t.cross(n1).normalized()
        rings.append([bm.verts.new(p + n1*r*math.cos(2*math.pi*j/seg) + n2*r*math.sin(2*math.pi*j/seg)) for j in range(seg)])
    if closed: rings = rings[1:-1]
    rng = range(len(rings)) if closed else range(len(rings)-1)
    for i in rng:
        r0 = rings[i]; r1 = rings[(i+1) % len(rings)]
        for j in range(seg): bm.faces.new((r0[j], r0[(j+1) % seg], r1[(j+1) % seg], r1[j]))
    if not closed:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

def obj(name, bm, mats, parent=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m_ in mats: me.materials.append(m_)
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    if parent: o.parent = parent; o.matrix_parent_inverse.identity()
    return o

zc = Z0 + H/2
# ---------- body: the icon's rounded rectangle, a chunky padded box
bm = bmesh.new()
outline = [(x, z + zc) for x, z in rrect(W, H, 18*k)]
prism_y(bm, outline, -D/2, D/2)
cap_edges = [e for e in bm.edges if all(abs(abs(v.co.y) - D/2) < 1e-6 for v in e.verts)]
bmesh.ops.bevel(bm, geom=cap_edges, offset=0.010, segments=6, profile=0.5, affect='EDGES', clamp_overlap=True)
root = obj('mailbox', bm, [M_body, M_inside])
root['style'] = 'envelope'

# ---------- flap outline (icon coordinates): top edge, corners, and the V with its rounded point
def bez2(p0, p1, p2, n=8):
    return [((1-t)**2*p0[0] + 2*(1-t)*t*p1[0] + t*t*p2[0], (1-t)**2*p0[1] + 2*(1-t)*t*p1[1] + t*t*p2[1]) for t in [i/n for i in range(n+1)]]
inset = 3.2  # stay inside the perimeter piping (icon units)
V = [(18+inset*0.6, 38+inset*0.2), (56, 66-inset*0.9)] + bez2((56, 66-inset*0.9), (64, 72-inset*1.1), (72, 66-inset*0.9))[1:] + [(110-inset*0.6, 38+inset*0.2)]
top_r = 18 - inset
# order: V from left to right, then up the right corner, across the top, down the left corner
flap_icon = V + [(116-inset-top_r + top_r*math.cos(math.radians(d)), 28+inset+top_r - top_r*math.sin(math.radians(d))) for d in range(30, 91, 10)] \
              + [(12+inset+top_r - top_r*math.cos(math.radians(d)), 28+inset+top_r - top_r*math.sin(math.radians(d))) for d in range(90, 29, -10)]
flap2 = [((u-64)*k, (66-v)*k + zc) for u, v in flap_icon]
yF = -D/2
# hinge along the top front edge
hz = max(z for _, z in flap2)
hinge = Vector((0, yF - 0.003, hz - 0.004))

# ---------- pocket under the flap: a real opening into the box (dark inside)
cutc = bpy.data.collections.new('CUT_mailbox'); bpy.data.collections['CUT_blocks'].children.link(cutc)
bm = bmesh.new()
pk = [((u-64)*k*0.82, ((66-v)*k)*0.82 + zc + 0.002) for u, v in flap_icon]
prism_y(bm, pk, yF - 0.01, yF + 0.040, mi=0)
me = bpy.data.meshes.new('CUT_mailbox_pocket'); bm.to_mesh(me); bm.free(); me.materials.append(M_inside)
cu = bpy.data.objects.new('CUT_mailbox_pocket', me); cutc.objects.link(cu); cu.parent = root; cu.hide_viewport = True; cu.hide_render = True
bo = root.modifiers.new('Pocket', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.operand_type = 'COLLECTION'; bo.collection = cutc; bo.solver = 'EXACT'
bo.material_mode = 'TRANSFER'

# ---------- flap: a padded plate with the V piping on its edge; origin on the hinge (open = -110 deg about X)
bm = bmesh.new()
prism_y(bm, flap2, yF - 0.0065, yF - 0.0005)
bmesh.ops.bevel(bm, geom=[e for e in bm.edges if all(abs(v.co.y - (yF - 0.0065)) < 1e-6 for v in e.verts)], offset=0.0022, segments=3, profile=0.5, affect='EDGES', clamp_overlap=True)
bmesh.ops.translate(bm, vec=-hinge, verts=bm.verts)
flap = obj('mailbox__flap', bm, [M_body], root); flap.location = hinge
bm = bmesh.new()
vline = [((u-64)*k, yF - 0.0068, (66-v)*k + zc) for u, v in [(18, 38), (56, 66)] + bez2((56, 66), (64, 72), (72, 66))[1:] + [(110, 38)]]
tube(bm, [Vector(p) - hinge for p in vline], 3.0*k)
pip = obj('mailbox__flap_piping', bm, [M_trim], flap)

# ---------- perimeter piping around the front face (the icon's outer stroke)
bm = bmesh.new()
per = [(x*0.985, yF - 0.0010, z*0.975 + zc) for x, z in rrect(W - 6*k, H - 6*k, 15*k, n=10)]
tube(bm, per, 3.0*k, closed=True)
obj('mailbox__piping', bm, [M_trim], root)

# ---------- face: button eyes, stitched smile, felt cheeks (all real geometry on the front)
def dome(cx, cz, r, h, y, segs=32):
    t = bmesh.new()
    rings = [(r*(1 - (i/6)**2)**0.5 if i < 6 else 0.0, h*(i/6)) for i in range(7)]
    prof = [(r, 0)] + [(r*math.cos(a), h*math.sin(a)) for a in [math.pi/2*i/6 for i in range(1, 7)]]
    last = None; first_ring = None
    for rr, hh in prof:
        if rr < 1e-7:
            v = t.verts.new((0, 0, 0)); ring = [v]
        else:
            ring = [t.verts.new((rr*math.cos(2*math.pi*j/segs), rr*math.sin(2*math.pi*j/segs), 0)) for j in range(segs)]
        for v in ring: v.co.z = hh
        if last is not None:
            for j in range(segs):
                j2 = (j+1) % segs
                if len(ring) == 1: t.faces.new((last[j], last[j2], ring[0]))
                else: t.faces.new((last[j], last[j2], ring[j2], ring[j]))
        else: first_ring = ring
        last = ring
    t.faces.new(first_ring[::-1])
    bmesh.ops.recalc_face_normals(t, faces=t.faces[:])
    Mx = Matrix.Translation((cx, y, cz)) @ Euler((math.pi/2, 0, 0)).to_matrix().to_4x4()
    bmesh.ops.transform(t, matrix=Mx, verts=t.verts)
    return t
def merge(dst, src):
    me = bpy.data.meshes.new('t'); src.to_mesh(me); src.free(); dst.from_mesh(me); bpy.data.meshes.remove(me)
bm = bmesh.new()
for u, v in ((46, 83), (82, 83)):
    x, z = (u-64)*k, (66-v)*k + zc; merge(bm, dome(x, z, 4.6*k, 0.0035, yF))
obj('mailbox__eyes', bm, [M_trim], root)
bm = bmesh.new()
tube(bm, [((u-64)*k, yF - 0.0006, (66-v)*k + zc) for u, v in bez2((57, 85), (64, 93), (71, 85), n=12)], 2.1*k)
obj('mailbox__smile', bm, [M_thread], root)
bm = bmesh.new()
for u, v in ((32, 90), (96, 90)):
    x, z = (u-64)*k, (66-v)*k + zc
    t = dome(0, 0, 1.0, 0.0012, 0)
    for vv in t.verts: vv.co.x *= 7*k; vv.co.z *= 4.5*k
    bmesh.ops.translate(t, vec=(x, yF, z), verts=t.verts); merge(bm, t)
obj('mailbox__cheeks', bm, [M_cheek], root)

# ---------- post, saddle and crossed feet (cedar, as before)
def box(bm, c, s, bev):
    t = bmesh.new(); bmesh.ops.create_cube(t, size=1); bmesh.ops.scale(t, vec=s, verts=t.verts)
    bmesh.ops.bevel(t, geom=t.edges[:], offset=bev, segments=3, profile=0.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.translate(t, vec=c, verts=t.verts); merge(bm, t)
bm = bmesh.new(); box(bm, Vector((0, 0, 0.018 + 0.040)), (0.030, 0.030, 0.082), 0.0015)
obj('mailbox__post', bm, [M['MAT_cedar_vertical']], root)
bm = bmesh.new(); box(bm, Vector((0, 0, Z0 - 0.004)), (0.070, 0.050, 0.008), 0.0015)
obj('mailbox__saddle', bm, [M['MAT_cedar']], root)
bm = bmesh.new(); box(bm, Vector((0, 0, 0.009)), (0.15, 0.026, 0.018), 0.002); box(bm, Vector((0, 0, 0.009)), (0.026, 0.15, 0.0179), 0.002)
obj('mailbox__feet', bm, [M['MAT_cedar']], root)

# ---------- red felt flag on a brass pivot, right side; origin on the pivot (up = -90 deg about X)
piv = Vector((W/2 + 0.004, 0.012, zc - 0.012))
bm = bmesh.new()
box(bm, Vector((piv.x + 0.012, piv.y - 0.040, piv.z)), (0.004, 0.090, 0.011), 0.0012)
box(bm, Vector((piv.x + 0.012, piv.y - 0.076, piv.z + 0.006)), (0.0045, 0.032, 0.028), 0.0015)
bmesh.ops.translate(bm, vec=-piv, verts=bm.verts)
fl = obj('mailbox__flag', bm, [M['MAT_felt_red']], root); fl.location = piv
bm = bmesh.new()
for cx, r, h in ((-0.0010, 0.0075, 0.0022), (0.0055, 0.0032, 0.011), (0.0152, 0.0038, 0.0016)):
    t = bmesh.new(); bmesh.ops.create_cone(t, cap_ends=True, segments=32, radius1=r, radius2=r, depth=h)
    bmesh.ops.transform(t, matrix=Matrix.Translation((cx, 0, 0)) @ Euler((0, math.pi/2, 0)).to_matrix().to_4x4(), verts=t.verts); merge(bm, t)
bmesh.ops.translate(bm, vec=(0, 0, 0), verts=bm.verts)
pv = obj('mailbox__pivot', bm, [M['MAT_brass']], root); pv.location = piv

# ---------- the letter waiting in the pocket, and the sealed envelope (hidden until sent)
bm = bmesh.new(); box(bm, Vector((0, yF + 0.020, zc + 0.012)), (0.085, 0.003, 0.050), 0.0005)
lt = obj('mailbox__letter', bm, [M['MAT_paper']], root)
bm = bmesh.new(); box(bm, Vector((0, yF + 0.024, zc + 0.008)), (0.088, 0.004, 0.056), 0.0007)
ev = obj('mailbox__envelope', bm, [M['MAT_paper']], root); ev.hide_render = True; ev.hide_viewport = True

root.location = LOC; root.rotation_euler = (0, 0, FRONT_YAW)
bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
print('envelope mailbox built', [o.name for o in col.objects])
