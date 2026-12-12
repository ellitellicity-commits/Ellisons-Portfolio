"""The welcome note's paper and the "Welcome note" tag, as Blender art (scene "NoteArt"; #46, #50).

Owner, 2026-12-11: the welcome note looked like "a plastered on button"; make it a Blender image.
The words stay real text (DESIGN.md: the name, role line and note are live HTML): these renders are
what they sit on, with no UI box.

- paper: a sheet of linen paper (room-linen, #F1E9DC), a little wavy, its bottom-right corner
  curling up, held to the wall by two strips of chambray washi tape over its top corners, with its
  own soft shadow. The page draws it with CSS border-image (nine slices: the corners, tape and curl
  included, stay whole; the edges and the middle stretch), so the card can be any size.
- tag: a kraft luggage tag with a reinforced hole and a twine loop: the "Welcome note" button that
  brings the note back when it is folded away.

Both on a transparent film with a shadow catcher, through top-down orthographic cameras.
Run inside Blender:  exec(open(".../art/scripts/build_note_art.py").read())
Rebuilds only the NoteArt scene. Render with art/scripts/render_note_art.py (headless).
"""
import math

import bmesh
import bpy
from mathutils import Vector, noise

SCENE = bpy.data.scenes.get("NoteArt") or bpy.data.scenes.new("NoteArt")
for o in list(SCENE.objects):
    bpy.data.objects.remove(o, do_unlink=True)

PAPER = 0.30                      # metres, square; the page stretches it with nine slices
TAG_AT = Vector((1.0, 0.0, 0.0))  # the tag is built off to one side, with its own camera


def lin(h):
    h = h.lstrip("#")
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


def mat(name, hexc, rough=0.8, alpha=1.0, bump=0.0, scale=600.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = lin(hexc)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Alpha"].default_value = alpha
    nt.links.new(b.outputs[0], out.inputs[0])
    if bump:  # paper fibres / kraft grain: fine noise in the normal only
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = scale
        tex.inputs["Detail"].default_value = 8.0
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.0002
        nt.links.new(tex.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    m.diffuse_color = lin(hexc)
    return m


M = {
    "paper": mat("MAT_note_paper", "#F1E9DC", 0.85, bump=0.03),           # room-linen
    "tape": mat("MAT_note_tape", "#8FB0C6", 0.55, alpha=0.82, bump=0.05, scale=220),  # room-chambray
    "kraft": mat("MAT_note_kraft", "#C49A6C", 0.9, bump=0.12, scale=300),
    "ring": mat("MAT_note_ring", "#A97F52", 0.8),
    "hole": mat("MAT_note_hole", "#2A1E14", 0.9),
    "twine": mat("MAT_note_twine", "#D9CBB3", 0.95, bump=0.2, scale=900),  # room-rug-oat
}


def obj(name, bm, material, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    SCENE.collection.objects.link(o)
    return o


# ---------------------------------------------------------------- the paper
def build_paper():
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=90, y_segments=90, size=PAPER / 2)
    h = PAPER / 2
    for v in bm.verts:
        x, y = v.co.x, v.co.y
        # a little wave, as paper that has been handled
        z = 0.0005 * noise.noise(Vector((x * 9.0, y * 9.0, 0.3)))
        # the bottom-right corner curls up (inside its corner slice, so it never stretches)
        d = max(0.0, 0.055 - math.hypot(h - x, h + y))
        z += 3.2 * d * d                    # about 1 cm at the tip
        v.co.z = 0.001 + z
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.0002)
    obj("note_paper", bm, M["paper"])
    # two strips of washi tape over the top corners, angled across them
    for sx in (-1, 1):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.x *= 0.078
            v.co.y *= 0.026
            v.co.z *= 0.0003
        o = obj(f"note_tape_{'l' if sx < 0 else 'r'}", bm, M["tape"], smooth=False)
        o.location = (sx * (h - 0.014), h - 0.014, 0.0028)
        o.rotation_euler = (0, 0, math.radians(-38 * sx))


# ---------------------------------------------------------------- the tag
def build_tag():
    w, t, cut = 0.110, 0.042, 0.013      # length, height, the clipped corners at the hole end
    x0, x1, y0, y1 = -w / 2, w / 2, -t / 2, t / 2
    bm = bmesh.new()
    outline = [(x0 + cut, y0), (x1, y0), (x1, y1), (x0 + cut, y1), (x0, y1 - cut), (x0, y0 + cut)]
    f = bm.faces.new([bm.verts.new((x, y, 0.0015)) for x, y in outline])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])  # card thickness: 0.4 mm
    bmesh.ops.translate(bm, vec=(0, 0, 0.0004), verts=[e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    tag = obj("note_tag", bm, M["kraft"], smooth=False)
    tag.location = TAG_AT
    hx = x0 + 0.012
    # the reinforcing ring and the hole through it
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, radius=0.0062, segments=40)
    ring = obj("note_tag_ring", bm, M["ring"])
    ring.location = TAG_AT + Vector((hx, 0, 0.00205))
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, radius=0.0031, segments=32)
    hole = obj("note_tag_hole", bm, M["hole"])
    hole.location = TAG_AT + Vector((hx, 0, 0.0021))
    # a twine loop through the hole, its ends tucked off to the left inside the frame
    cu = bpy.data.curves.get("note_twine") or bpy.data.curves.new("note_twine", "CURVE")
    cu.splines.clear()
    cu.dimensions = "3D"
    cu.bevel_depth = 0.0009
    cu.bevel_resolution = 3
    sp = cu.splines.new("BEZIER")
    pts = [(hx, 0.0, 0.0022), (hx - 0.010, 0.006, 0.0025), (hx - 0.022, 0.004, 0.0012),
           (hx - 0.024, -0.006, 0.0012), (hx - 0.012, -0.005, 0.0016), (hx, 0.0, 0.0022)]
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = Vector(p) + TAG_AT
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    tw = bpy.data.objects.new("note_twine", cu)
    cu.materials.clear()
    cu.materials.append(M["twine"])
    SCENE.collection.objects.link(tw)


# ---------------------------------------------------------------- light, shadow, cameras
def build_stage():
    for at in (Vector((0, 0, 0)), TAG_AT):
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.45)
        g = obj(f"note_shadow_catcher_{'tag' if at.length else 'paper'}", bm, M["paper"])
        g.location = at
        g.is_shadow_catcher = True
    # a sun, not a lamp: the sheet must be lit evenly, or the page's nine slices (stretched by
    # different amounts) show the light's falloff as seams. World 0.55 + sun 1.6 at 30 degrees
    # renders the paper's middle as room-linen itself (measured)
    ld = bpy.data.lights.get("note_sun") or bpy.data.lights.new("note_sun", "SUN")
    ld.energy, ld.angle = 1.6, math.radians(12)
    ld.color = (1.0, 0.97, 0.92)
    L = bpy.data.objects.new("note_sun", ld)
    L.rotation_euler = Vector((-0.30, 0.34, 0.80)).to_track_quat("Z", "Y").to_euler()  # its +Z toward the top-left: it shines down-right
    SCENE.collection.objects.link(L)
    for name, at, scale, size in (("CAM_note_paper", Vector((0, 0, 0)), PAPER + 0.06, (960, 960)),
                                  ("CAM_note_tag", TAG_AT, 0.140, (560, 240))):
        cd = bpy.data.cameras.get(name) or bpy.data.cameras.new(name)
        cd.type, cd.ortho_scale = "ORTHO", scale
        c = bpy.data.objects.new(name, cd)
        c.location = at + Vector((0, 0, 1.0))
        c["render_size"] = size
        SCENE.collection.objects.link(c)
    SCENE.camera = bpy.data.objects["CAM_note_paper"]
    if SCENE.world is None:
        SCENE.world = bpy.data.worlds.new("NOTE_world")
    SCENE.world.use_nodes = True
    bg = next(n for n in SCENE.world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (1, 1, 1, 1)
    bg.inputs["Strength"].default_value = 0.55
    try:
        SCENE.render.engine = "CYCLES"
    except TypeError:
        pass
    SCENE.render.film_transparent = True
    # Standard, not AgX: the paper must come out as the linen it is, for the text's contrast
    SCENE.view_settings.view_transform = "Standard"
    SCENE.cycles.samples, SCENE.cycles.use_denoising = 128, True


build_paper()
build_tag()
build_stage()
print("note art built:", ", ".join(sorted(o.name for o in SCENE.objects)))
