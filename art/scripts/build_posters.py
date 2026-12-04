# Builds the two bedroom posters as original Blender illustrations (Scene "PosterArt") and renders
# them into the print textures. Owner request (#33): one funny poster with a goofy, over-excited
# grin (mood only; an original character, nothing from any show), one space poster (the owner
# loved space as a kid; an original astronaut over a moon). References are mood only, never copied.
import bpy, bmesh, math, random, os
from mathutils import Vector, Matrix, Euler

OUT = '/Users/eldigardonaz/Portfolio-Forge/art/textures/posters'
os.makedirs(OUT, exist_ok=True)

def lin(h):
    h = h.lstrip('#'); f = lambda c: c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2], 16)/255) for i in (0, 2, 4)) + (1,)

def mat(name, hexc, rough=0.5, emit=0.0, **kw):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = lin(hexc); p.inputs['Roughness'].default_value = rough
    if emit:
        p.inputs['Emission Color'].default_value = lin(hexc); p.inputs['Emission Strength'].default_value = emit
    for k, v in kw.items(): p.inputs[k].default_value = v
    m.diffuse_color = lin(hexc); return m

def gradient_mat(name, bottom, top, emit=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = emit
    tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color = lin(bottom); cr.color_ramp.elements[1].color = lin(top)
    nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs['Z'], cr.inputs['Fac'])
    nt.links.new(cr.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], out.inputs[0])
    return m

# ---------- scene
sc = bpy.data.scenes.get('PosterArt') or bpy.data.scenes.new('PosterArt')
for o in list(sc.objects): bpy.data.objects.remove(o, do_unlink=True)
for c in list(sc.collection.children):
    sc.collection.children.unlink(c)
    if c.users == 0: bpy.data.collections.remove(c)
try: sc.render.engine = 'CYCLES'
except TypeError: pass
sc.cycles.samples = 96; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'Standard'  # the room applies AgX once, at its own render
if sc.world is None: sc.world = bpy.data.worlds.new('POSTER_world')
sc.world.use_nodes = True
bg = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs['Color'].default_value = lin('#2A3344'); bg.inputs['Strength'].default_value = 0.4

def newcol(name):
    c = bpy.data.collections.get(name)
    if c:
        for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
    else: c = bpy.data.collections.new(name)
    if c.name not in sc.collection.children: sc.collection.children.link(c)
    return c

def put(col, name, bm, mats, smooth=True, parent=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m_ in (mats if isinstance(mats, list) else [mats]): me.materials.append(m_)
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    if parent: o.parent = parent
    return o

def sphere(r=1.0, u=48, v=24):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r); return bm
def xform(bm, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    M = Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts); return bm
def ell(col, name, mats, loc, scale, rot=(0, 0, 0), parent=None, u=48, v=24):
    return put(col, name, xform(sphere(1.0, u, v), loc, rot, scale), mats, parent=parent)
def capsule(col, name, mats, a, b, r, parent=None):
    a = Vector(a); b = Vector(b); d = b - a; L = d.length
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=r, radius2=r, depth=L)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    xform(bm, (a + b)/2, q.to_euler())
    for p in (a, b):
        s = sphere(r, 24, 12); xform(s, p); me = bpy.data.meshes.new('t'); s.to_mesh(me); s.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    return put(col, name, bm, mats, parent=parent)
def tube(col, name, mats, pts, r, parent=None, seg=12):
    bm = bmesh.new(); P = [Vector(p) for p in pts]; rings = []
    for i, p in enumerate(P):
        t = (P[min(i+1, len(P)-1)] - P[max(i-1, 0)]).normalized()
        a = t.cross(Vector((0, 1, 0))); a = a.normalized() if a.length > 1e-6 else Vector((1, 0, 0)); b2 = t.cross(a)
        rr = r*(0.55 + 0.45*math.sin(math.pi*i/(len(P)-1)))
        rings.append([bm.verts.new(p + a*rr*math.cos(2*math.pi*k/seg) + b2*rr*math.sin(2*math.pi*k/seg)) for k in range(seg)])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((r0[k], r0[(k+1) % seg], r1[(k+1) % seg], r1[k]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return put(col, name, bm, mats, parent=parent)
def plane(col, name, mats, w, h, loc):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    xform(bm, loc, (math.pi/2, 0, 0), (w, h, 1)); return put(col, name, bm, mats, smooth=False)
def camera(col, name, ortho_h, aspect):
    cd = bpy.data.cameras.new(name); cd.type = 'ORTHO'; cd.ortho_scale = ortho_h
    o = bpy.data.objects.new(name, cd); col.objects.link(o)
    o.location = (0, -30, 0); o.rotation_euler = (math.pi/2, 0, 0)
    return o
def sun(col, name, rot, energy, color='#FFF4E6'):
    ld = bpy.data.lights.new(name, 'SUN'); ld.energy = energy; ld.color = lin(color)[:3]; ld.angle = math.radians(8)
    o = bpy.data.objects.new(name, ld); col.objects.link(o); o.rotation_euler = rot; return o

# =====================================================================  SPACE POSTER
random.seed(4)
SP = newcol('POSTER_space'); AS = 0.686
camS = camera(SP, 'CAM_poster_space', 10.0, AS)
sky = plane(SP, 'space__sky', [gradient_mat('MAT_poster_space_sky', '#243A6E', '#0B1226', 1.0)], 8, 11, (0, 12, 0))
star = mat('MAT_poster_star', '#FFF8EC', emit=6.0); star_w = mat('MAT_poster_star_warm', '#FFE2A8', emit=5.0)
bm = bmesh.new(); bm2 = bmesh.new()
for i in range(340):
    x = random.uniform(-3.5, 3.5); z = random.uniform(-2.6, 5.2); r = random.choice([0.012]*6 + [0.02]*3 + [0.032, 0.045])
    s = xform(sphere(r, 8, 4), (x, 11, z)); me = bpy.data.meshes.new('t'); s.to_mesh(me); s.free()
    (bm2 if random.random() < 0.15 else bm).from_mesh(me); bpy.data.meshes.remove(me)
put(SP, 'space__stars', bm, [star]); put(SP, 'space__stars_warm', bm2, [star_w])
# moon: a big pale-blue sphere with real crater dents (boolean-free: pushed vertices)
moon_m = bpy.data.materials.get('MAT_poster_moon') or bpy.data.materials.new('MAT_poster_moon'); moon_m.use_nodes = True
nt = moon_m.node_tree; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Roughness'].default_value = 0.9
if not any(n.type == 'TEX_NOISE' for n in nt.nodes):
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.2; nz.inputs['Detail'].default_value = 6
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = lin('#8DA6C2'); cr.color_ramp.elements[1].color = lin('#DCE6F0')
    cr.color_ramp.elements[0].position = 0.38; cr.color_ramp.elements[1].position = 0.62
    nt.links.new(nz.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], p.inputs['Base Color'])
MC = Vector((0, 4, -11.6)); MR = 9.0
moon = put(SP, 'space__moon', xform(sphere(MR, 160, 80), MC), [moon_m])
# craters: shallow darker bowls laid on the moon's camera-facing surface (real geometry)
crater_m = mat('MAT_poster_crater', '#7F98B6', 0.95)
bm = bmesh.new()
for i in range(26):
    x = random.uniform(-3.6, 3.6); z = random.uniform(-5.2, -2.7)
    dy2 = MR**2 - x**2 - (z - MC.z)**2
    if dy2 <= 0: continue
    n = Vector((x, -math.sqrt(dy2), z - MC.z)).normalized()
    rr = random.uniform(0.16, 0.45)
    s_ = sphere(1.0, 24, 12); xform(s_, (0, 0, 0), (0, 0, 0), (rr, rr, rr*0.22))
    q = Vector((0, 0, 1)).rotation_difference(n)
    xform(s_, tuple(MC + n*(MR - 0.015)), q.to_euler())
    me = bpy.data.meshes.new('t'); s_.to_mesh(me); s_.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
put(SP, 'space__craters', bm, [crater_m])
# ringed planet, top left
planet_m = bpy.data.materials.get('MAT_poster_planet') or bpy.data.materials.new('MAT_poster_planet'); planet_m.use_nodes = True
nt = planet_m.node_tree; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Roughness'].default_value = 0.7
if not any(n.type == 'TEX_WAVE' for n in nt.nodes):
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Z'; wv.inputs['Scale'].default_value = 2.2; wv.inputs['Distortion'].default_value = 2
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = lin('#C9743E'); cr.color_ramp.elements[1].color = lin('#E7B567')
    nt.links.new(wv.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], p.inputs['Base Color'])
pl = ell(SP, 'space__planet', [planet_m], (-1.9, 6, 3.3), (0.72, 0.72, 0.72), (0.3, 0.2, 0.4))
bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=False, segments=64, radius=1.25)
inner = [bm.verts.new(v.co*0.72) for v in list(bm.verts)]
outer = [v for v in bm.verts if v not in inner]
for i in range(64): bm.faces.new((outer[i], outer[(i+1) % 64], inner[(i+1) % 64], inner[i]))
xform(bm, (-1.9, 6, 3.3), (math.radians(72), math.radians(-18), 0.4))
put(SP, 'space__planet_ring', bm, [mat('MAT_poster_ring', '#F1DDB0', 0.6)], smooth=False)
# astronaut: original toy-like figure, waving mid-bounce
suit = mat('MAT_poster_suit', '#EEF0EE', 0.65); grey = mat('MAT_poster_suit_grey', '#9AA3AD', 0.55)
visor = mat('MAT_poster_visor', '#16203A', 0.08, **{'Coat Weight': 1.0}); gold = mat('MAT_poster_visor_rim', '#D9A43A', 0.3, **{'Metallic': 0.8})
red = mat('MAT_poster_red', '#B8463A', 0.4); mus = mat('MAT_poster_mustard', '#D9A43A', 0.4); cha = mat('MAT_poster_chambray', '#6E93AE', 0.4)
ast = bpy.data.objects.new('space__astronaut', None); SP.objects.link(ast)
ell(SP, 'space__astro_body', [suit], (0, 0, 0), (0.62, 0.48, 0.78), parent=ast)
ell(SP, 'space__astro_helmet', [suit], (0, -0.05, 1.05), (0.56, 0.54, 0.54), parent=ast)
ell(SP, 'space__astro_visor', [visor], (0.02, -0.40, 1.07), (0.40, 0.25, 0.32), parent=ast)
ell(SP, 'space__astro_visor_glint', [mat('MAT_poster_glint', '#FFFFFF', 0.2, emit=2.0)], (-0.14, -0.63, 1.20), (0.07, 0.02, 0.035), (0, 0.5, 0.5), parent=ast)
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.12, segments=4, affect='EDGES'); xform(bm, (0, 0.5, 0.15), (0, 0, 0), (0.8, 0.35, 1.0))
put(SP, 'space__astro_pack', bm, [suit], parent=ast)
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.05, segments=3, affect='EDGES'); xform(bm, (0.0, -0.47, 0.18), (0, 0, 0), (0.42, 0.08, 0.26))
put(SP, 'space__astro_panel', bm, [grey], parent=ast)
for x, m_ in ((-0.12, red), (0.0, mus), (0.12, cha)): ell(SP, 'space__astro_button', [m_], (x, -0.53, 0.2), (0.045, 0.03, 0.045), parent=ast)
capsule(SP, 'space__astro_arm_wave', [suit], (0.5, -0.02, 0.45), (1.05, -0.1, 1.25), 0.2, parent=ast)
ell(SP, 'space__astro_glove_wave', [grey], (1.12, -0.12, 1.42), (0.2, 0.17, 0.24), parent=ast)
capsule(SP, 'space__astro_arm_out', [suit], (-0.52, -0.02, 0.4), (-1.05, -0.12, -0.05), 0.2, parent=ast)
ell(SP, 'space__astro_glove_out', [grey], (-1.2, -0.14, -0.15), (0.2, 0.17, 0.22), parent=ast)
capsule(SP, 'space__astro_leg_front', [suit], (0.22, 0, -0.55), (0.55, -0.15, -1.3), 0.23, parent=ast)
ell(SP, 'space__astro_boot_front', [grey], (0.62, -0.22, -1.5), (0.28, 0.22, 0.18), parent=ast)
capsule(SP, 'space__astro_leg_back', [suit], (-0.22, 0, -0.55), (-0.6, 0.1, -1.05), 0.23, parent=ast)
ell(SP, 'space__astro_boot_back', [grey], (-0.75, 0.12, -1.2), (0.28, 0.22, 0.18), (0, 0.6, 0), parent=ast)
ast.location = (0.45, 0, -0.9); ast.rotation_euler = (0, math.radians(-10), 0); ast.scale = (0.95, 0.95, 0.95)
sun(SP, 'space__sun', (math.radians(55), math.radians(-35), math.radians(-25)), 3.5)
sun(SP, 'space__fill', (math.radians(70), math.radians(40), math.radians(30)), 0.8, '#B8CCF0')

# =====================================================================  FUNNY POSTER
random.seed(9)
FN = newcol('POSTER_funny'); AF = 0.65
camF = camera(FN, 'CAM_poster_funny', 10.0, AF)
plane(FN, 'funny__sky', [gradient_mat('MAT_poster_winter_sky', '#EAF2F8', '#9EC3E2', 1.0)], 8, 11, (0, 14, 0))
snow = mat('MAT_poster_snow', '#F4F7FA', 0.8)
ell(FN, 'funny__hill', [mat('MAT_poster_snow_far', '#DDE8F2', 0.9)], (-1, 12, -4.2), (7, 1, 3.2))
ell(FN, 'funny__ground', [snow], (0, 6, -9.2), (9, 6, 5.6))
# a bare tree, back left (recursive branches)
bark = mat('MAT_poster_bark', '#5A3E2B', 0.8)
def branch(p, d, L, r, depth):
    q = p + d*L
    capsule(FN, 'funny__tree_branch', [bark], p, q, r)
    if depth == 0: return
    for k in range(random.choice([2, 2, 3])):
        nd = (d + Vector((random.uniform(-0.8, 0.8), 0, random.uniform(-0.1, 0.5)))).normalized()
        branch(q, nd, L*random.uniform(0.6, 0.75), r*0.62, depth-1)
branch(Vector((-2.4, 10, -3.0)), Vector((0.1, 0, 1)), 3.0, 0.16, 4)
# wooden picket fence across the middle
oak = mat('MAT_poster_fence', '#A87A4E', 0.7); oak2 = mat('MAT_poster_fence_dark', '#8A6440', 0.7)
x = -3.6
while x < 3.6:
    h = random.uniform(2.6, 3.0); w = 0.42
    bm = bmesh.new()
    pts = [(-w/2, 0), (w/2, 0), (w/2, h - 0.25), (0, h), (-w/2, h - 0.25)]
    a = [bm.verts.new((px, -0.06, pz)) for px, pz in pts]; b = [bm.verts.new((px, 0.06, pz)) for px, pz in pts]
    bm.faces.new(a[::-1]); bm.faces.new(b)
    for i in range(5): j = (i+1) % 5; bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.03, segments=2, affect='EDGES', clamp_overlap=True)
    xform(bm, (x, 5.0, -3.6), (0, random.uniform(-0.04, 0.04), 0))
    put(FN, 'funny__fence_plank', bm, [oak if random.random() < 0.6 else oak2], smooth=False)
    x += w + 0.07
for zz in (-2.8, -1.4):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.03, segments=2, affect='EDGES'); xform(bm, (0, 5.15, zz), (0, 0, 0), (7.6, 0.1, 0.22))
    put(FN, 'funny__fence_rail', bm, [oak2], smooth=False)
# a snowman peeking over the fence, unimpressed (the gag)
ell(FN, 'funny__snowman_body', [snow], (-1.7, 6.0, -1.6), (0.95, 0.9, 0.9))
ell(FN, 'funny__snowman_head', [snow], (-1.7, 6.0, -0.25), (0.62, 0.6, 0.6))
coal = mat('MAT_poster_coal', '#22252A', 0.6)
for xo in (-0.2, 0.2): ell(FN, 'funny__snowman_eye', [coal], (-1.7 + xo, 5.42, -0.12), (0.07, 0.05, 0.03))
for k in range(5): ell(FN, 'funny__snowman_mouth', [coal], (-1.92 + 0.11*k, 5.43, -0.45), (0.045, 0.04, 0.045))
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.09, radius2=0.0, depth=0.55); xform(bm, (-1.65, 5.15, -0.28), (math.radians(80), 0, math.radians(-8)))
put(FN, 'funny__snowman_nose', bm, [mat('MAT_poster_carrot', '#E07B39', 0.5)])
# the kid: a round head in a knit beanie, huge eyes, giant open grin, mittens reaching out
skin = mat('MAT_poster_skin', '#D9A77E', 0.55, **{'Subsurface Weight': 0.1})
white = mat('MAT_poster_eye_white', '#FFFFFF', 0.25); black = mat('MAT_poster_pupil', '#15171A', 0.2)
mouth_m = mat('MAT_poster_mouth', '#5B1E22', 0.5); tongue = mat('MAT_poster_tongue', '#E07A80', 0.4)
beanie = mat('MAT_poster_beanie', '#D9A43A', 0.85); coat = mat('MAT_poster_coat', '#6E93AE', 0.7)
scarf_a = mat('MAT_poster_scarf', '#B8463A', 0.85); scarf_b = mat('MAT_poster_scarf_b', '#F1E9DC', 0.85)
kid = bpy.data.objects.new('funny__kid', None); FN.objects.link(kid)
head = bpy.data.objects.new('funny__kid_headpivot', None); FN.objects.link(head); head.parent = kid
R = 1.55
ell(FN, 'funny__kid_head', [skin], (0, 0, 0), (R, R, R), parent=head)
def on_head(az, el, off=0.0):
    return Vector((math.sin(az)*math.cos(el), -math.cos(az)*math.cos(el), math.sin(el)))*(R + off)
def head_patch(name, mats, poly_ae, off):
    """a flat patch drawn in (azimuth, elevation) and laid onto the head surface"""
    bm = bmesh.new()
    cu = sum(a for a, e in poly_ae)/len(poly_ae); ce = sum(e for a, e in poly_ae)/len(poly_ae)
    rings = []
    for f in (1.0, 0.66, 0.33):
        rings.append([bm.verts.new(on_head(cu + (a-cu)*f, ce + (e-ce)*f, off)) for a, e in poly_ae])
    c = bm.verts.new(on_head(cu, ce, off))
    n = len(poly_ae)
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((r0[i], r0[(i+1) % n], r1[(i+1) % n], r1[i]))
    for i in range(n): bm.faces.new((rings[-1][i], rings[-1][(i+1) % n], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    # give it a little thickness so it is real geometry, not a decal
    ext = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    for v in [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]: v.co = v.co.normalized()*(v.co.length - 0.04)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return put(FN, name, bm, mats, parent=head)
# mouth: a wide D, open, with top teeth and a tongue
W_ = 0.62; top_el = -0.22
upper = [(a, top_el + 0.10*(a/W_)**2) for a in [W_*(-1 + 2*i/24) for i in range(25)]]
lower = [(a, top_el - 0.58*math.sqrt(max(0, 1 - (a/W_)**2))) for a in [W_*(1 - 2*i/24) for i in range(1, 24)]]
head_patch('funny__kid_mouth', [mouth_m], upper + lower, 0.012)
teeth = [(a, top_el + 0.10*(a/W_)**2 - 0.005) for a in [0.5*(-1 + 2*i/16) for i in range(17)]] + [(a, top_el - 0.10) for a in [0.5*(1 - 2*i/16) for i in range(17)]]
head_patch('funny__kid_teeth', [mat('MAT_poster_teeth', '#FFFDF7', 0.3, emit=0.15)], teeth, 0.035)
tongue_poly = [(0.30*math.cos(t), top_el - 0.47 + 0.11*math.sin(t)) for t in [2*math.pi*i/24 for i in range(24)]]
head_patch('funny__kid_tongue', [tongue], tongue_poly, 0.03)
# eyes: big whites with tiny pupils (the excited stare)
for s in (-1, 1):
    p = on_head(s*0.40, 0.12, -0.12)
    ell(FN, 'funny__kid_eye', [white], tuple(p), (0.40, 0.26, 0.44), (0, 0, s*0.40), parent=head)
    pp = on_head(s*0.35, 0.10, 0.13)
    ell(FN, 'funny__kid_pupil', [black], tuple(pp), (0.075, 0.05, 0.085), (0, 0, s*0.36), parent=head)
    brow = [tuple(on_head(s*(0.18 + 0.42*t), 0.50 + 0.10*math.sin(math.pi*t) - 0.04*t, 0.03)) for t in [i/10 for i in range(11)]]
    tube(FN, 'funny__kid_brow', [black], brow, 0.06, parent=head)
    ell(FN, 'funny__kid_cheek', [mat('MAT_poster_cheek', '#E89A8F', 0.6)], tuple(on_head(s*0.82, -0.16, -0.05)), (0.26, 0.12, 0.16), (0, 0, s*0.82), parent=head)
    ell(FN, 'funny__kid_ear', [skin], tuple(on_head(s*1.5, 0.02, -0.15)), (0.22, 0.3, 0.34), parent=head)
ell(FN, 'funny__kid_nose', [skin], tuple(on_head(0.0, 0.06, 0.02)), (0.16, 0.14, 0.13), parent=head)
# beanie: knit cap with a folded brim and a pompom
cap = sphere(1.0, 48, 24)
bmesh.ops.delete(cap, geom=[v for v in cap.verts if v.co.z < 0.55], context='VERTS')
xform(cap, (0, 0, 0), (0, 0, 0), (R*1.06, R*1.03, R*1.08))
put(FN, 'funny__kid_beanie', cap, [beanie], parent=head)
ell(FN, 'funny__kid_beanie_brim', [beanie], (0, 0, R*0.66), (R*0.92, R*0.92, 0.26), parent=head)
ell(FN, 'funny__kid_pompom', [beanie], (0, 0, R*1.18), (0.42, 0.42, 0.38), parent=head)
# coat, scarf, arms and mittens
ell(FN, 'funny__kid_coat', [coat], (0.55, 0.6, -2.85), (1.9, 1.3, 1.6), parent=kid)
for k, zz in enumerate((-1.30, -1.58)):
    ell(FN, 'funny__kid_scarf', [scarf_a if k == 0 else scarf_b], (0.2, 0.3, zz), (1.15 - 0.05*k, 1.0, 0.2), (0.22, 0, 0), parent=kid)
capsule(FN, 'funny__kid_scarf_tail', [scarf_a], (-0.4, -0.2, -1.6), (-0.55, -0.35, -2.7), 0.2, parent=kid)
mitt = mat('MAT_poster_mitten', '#B8463A', 0.85)
for a, b, m_ in (((-0.9, -0.1, -2.2), (-2.35, -0.6, -1.55), mitt), ((-0.5, -0.3, -2.9), (-2.05, -0.9, -3.0), mitt)):
    capsule(FN, 'funny__kid_arm', [coat], a, b, 0.32, parent=kid)
    ell(FN, 'funny__kid_mitten', [m_], (b[0] - 0.25, b[1] - 0.05, b[2] + 0.05), (0.34, 0.24, 0.3), parent=kid)
    ell(FN, 'funny__kid_thumb', [m_], (b[0] - 0.12, b[1] - 0.1, b[2] + 0.34), (0.11, 0.1, 0.17), (0, -0.5, 0), parent=kid)
head.location = (0, 0, 0); head.rotation_euler = (math.radians(-6), math.radians(14), math.radians(-12))
kid.location = (1.15, 0, 0.55)
sun(FN, 'funny__sun', (math.radians(50), math.radians(-30), math.radians(-30)), 3.2)
sun(FN, 'funny__fill', (math.radians(70), math.radians(35), math.radians(20)), 0.9, '#CFE0F2')

# ---------- render both
def render(col_show, cam, aspect, path):
    for c in (SP, FN):
        c.hide_render = (c != col_show)
    sc.camera = cam
    sc.render.resolution_y = 1200; sc.render.resolution_x = int(1200*aspect); sc.render.resolution_percentage = 100
    sc.render.filepath = path; sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True, scene=sc.name)
render(SP, camS, AS, OUT + '/poster_space.png')
render(FN, camF, AF, OUT + '/poster_funny.png')
print('posters rendered')
