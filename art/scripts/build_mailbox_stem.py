"""A new stem for the envelope mailbox (owner request, Step 3, #41).

The cedar post, saddle and crossed feet came from the old cedar mailbox and didn't suit the soft,
rounded envelope. The new stem is made of the envelope's own colors and shapes:
- mailbox__foot: a soft round pebble in the envelope's linen, sitting on the rug;
- mailbox__foot_piping: a periwinkle piping ring around the foot, like the envelope's trim;
- mailbox__post: a slim round post in periwinkle, tapering slightly toward the top;
- mailbox__cap: a small rounded periwinkle cup that holds the envelope.

The old cedar pieces are archived (moved to ARCHIVE_mailbox_cedar, hidden), never deleted.
Coordinates are in the mailbox root's local space (root at the rug, z up), like
build_envelope_mailbox.py. The envelope's bottom sits at local z = Z0.

Run inside Blender:  exec(open(".../art/scripts/build_mailbox_stem.py").read())
"""
import math

import bmesh
import bpy

Z0 = 0.018 + 0.080 + 0.008  # the envelope's bottom, unchanged (build_envelope_mailbox.py)
root = bpy.data.objects["mailbox"]
col = bpy.data.collections["GLB_mailbox"]
M = bpy.data.materials
M_body, M_trim = M["MAT_envelope_linen"], M["MAT_envelope_trim"]

# ---------- archive the cedar stem (kept, hidden, never deleted)
arch = bpy.data.collections.get("ARCHIVE_mailbox_cedar")
if arch is None:
    arch = bpy.data.collections.new("ARCHIVE_mailbox_cedar")
    bpy.data.scenes["Room"].collection.children.link(arch)
    arch.hide_render = True
for name in ("mailbox__post", "mailbox__saddle", "mailbox__feet"):
    o = bpy.data.objects.get(name)
    if o and any(m.name.startswith("MAT_cedar") for m in o.data.materials if m):
        for c in list(o.users_collection):
            c.objects.unlink(o)
        arch.objects.link(o)
        o.name = "archive_cedar_stem_" + name.split("__")[1]
        o.hide_render = True
# Rebuilding: remove only the stem pieces this script owns.
for name in ("mailbox__post", "mailbox__cap", "mailbox__foot", "mailbox__foot_piping"):
    o = bpy.data.objects.get(name)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)


def obj(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    o.parent = root
    o.matrix_parent_inverse.identity()
    mod = o.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")  # harden normals on the bevels
    mod.keep_sharp = True
    return o


def cylinder(r1, r2, z0, z1, segs=40):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r1, radius2=r2, depth=z1 - z0)
    bmesh.ops.translate(bm, vec=(0, 0, (z0 + z1) / 2), verts=bm.verts)
    return bm


def bevel_rings(bm, z, offset, segments):
    """Bevels the cap ring at height z (the edges whose verts all sit at that z)."""
    edges = [e for e in bm.edges if all(abs(v.co.z - z) < 1e-6 for v in e.verts)]
    bmesh.ops.bevel(bm, geom=edges, offset=offset, segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)


# Foot: a soft pebble, rounded generously on top, lightly underneath.
FOOT_R, FOOT_H = 0.042, 0.016
bm = cylinder(FOOT_R, FOOT_R * 0.96, 0.0, FOOT_H, segs=64)
bevel_rings(bm, FOOT_H, 0.0075, 6)
bevel_rings(bm, 0.0, 0.0015, 3)
obj("mailbox__foot", bm, M_body)

# Piping ring around the foot, at the widest point, like the envelope's raised piping.
bm = bmesh.new()
ring_r, tube_r, ring_z = FOOT_R + 0.0006, 0.0034, 0.0062
segs, sides = 64, 12
rings = []
for i in range(segs):
    a = 2 * math.pi * i / segs
    ring = []
    for j in range(sides):
        b = 2 * math.pi * j / sides
        rr = ring_r + tube_r * math.cos(b)
        ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), ring_z + tube_r * math.sin(b))))
    rings.append(ring)
for i in range(segs):
    r0, r1 = rings[i], rings[(i + 1) % segs]
    for j in range(sides):
        bm.faces.new((r0[j], r1[j], r1[(j + 1) % sides], r0[(j + 1) % sides]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
obj("mailbox__foot_piping", bm, M_trim)

# Post: slim, round, tapering a touch toward the top; ends tucked into the foot and the cap.
POST_Z0, POST_Z1 = FOOT_H - 0.004, Z0 - 0.006
bm = cylinder(0.0090, 0.0074, POST_Z0, POST_Z1, segs=32)
bevel_rings(bm, POST_Z0, 0.0008, 2)
obj("mailbox__post", bm, M_trim)

# Cap: a small rounded cup, flat on top where the envelope sits, rounded underneath.
CAP_R, CAP_Z0 = 0.020, Z0 - 0.011
bm = cylinder(CAP_R * 0.62, CAP_R, CAP_Z0, Z0, segs=48)
bevel_rings(bm, CAP_Z0, 0.0045, 5)
bevel_rings(bm, Z0, 0.0012, 2)
obj("mailbox__cap", bm, M_trim)

print("mailbox stem built:", [o.name for o in root.children if o.name.split("__")[-1] in ("post", "cap", "foot", "foot_piping")])
