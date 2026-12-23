"""The mailbox's face, so it can look and talk (#100; owner, 2026-12-22: "It has facial expressions too").

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/build_mailbox_face.py

At rest it keeps the owner's own envelope icon's face: two button eyes, the stitched smile, felt cheeks
(build_envelope_mailbox.py). These are the parts its other faces are made of, on the same front, in the same
materials, each its own object and hidden in the saved scene; render_mailbox_frames.py and the 3D room show them.
Which parts make which face: FACES in render_mailbox_frames.py. Saves scene.blend. Safe to run again: it rebuilds only its own objects.
"""
import math

import bpy

SRC = open("/Users/eldigardonaz/Portfolio-Forge/art/scripts/build_envelope_mailbox.py").read()
D = bpy.data.objects
root, col = D["mailbox"], bpy.data.collections["GLB_mailbox"]
# the envelope's own helpers (icon space, tubes, domes), without rebuilding it
env = {}


def borrow(start, end):
    a = SRC.index(start)
    exec(SRC[a:SRC.index(end, a)], env)


borrow("import bpy, bmesh, math", "# ---------- archive")
borrow("# ---------- icon space", "zc = Z0")
env["col"] = col
borrow("def bez2", "inset = 3.2")
borrow("def dome", "bm = bmesh.new()\nfor u, v in ((46")
bmesh, tube, dome, merge, obj, bez2, mat, k, D_ = (env[n] for n in ("bmesh", "tube", "dome", "merge", "obj", "bez2", "mat", "k", "D"))
zc, yF = env["Z0"] + env["H"] / 2, -D_ / 2
TRIM, THREAD, PINK, LINEN = (bpy.data.materials[n] for n in ("MAT_envelope_trim", "MAT_thread_trim", "MAT_felt_pink", "MAT_envelope_linen"))
INSIDE = mat("MAT_mailbox_mouth", "#232B4A", 0.7)
at = lambda u, v, y=0.0: ((u - 64) * k, yF - y, (66 - v) * k + zc)  # icon (u, v) on the front face, y in front of it
EYES = (46, 82)


def part(name, bm, mats):
    old = D.get(f"mailbox__{name}")
    if old:
        bpy.data.objects.remove(old, do_unlink=True)
    o = obj(f"mailbox__{name}", bm, mats, root)
    o.name = f"mailbox__{name}"
    o.hide_render = o.hide_viewport = True
    return o


def line(name, strokes, r, m, y=0.0008):
    bm = bmesh.new()
    for pts in strokes:
        t = bmesh.new()
        tube(t, [at(u, v, y) for u, v in pts], r * k)
        for end in (pts[0], pts[-1]):  # round ends, as a stitched thread has
            b = bmesh.new()
            bmesh.ops.create_uvsphere(b, u_segments=12, v_segments=8, radius=r * k)
            bmesh.ops.translate(b, vec=at(*end, y), verts=b.verts)
            merge(t, b)
        merge(bm, t)
    return part(name, bm, [m])


def mouth(name, edge, tongue=None):
    """An open mouth: a dark plate with a stitched rim, and a felt tongue (centre u, v, half width, half height)."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new(at(u, v, 0.0004)) for u, v in edge])
    f.normal_update()
    if f.normal.y > 0:
        f.normal_flip()
    t = bmesh.new()
    tube(t, [at(u, v, 0.0006) for u, v in edge], 1.15 * k, closed=True)
    for f in t.faces:
        f.material_index = 1
    merge(bm, t)
    if tongue:
        u, v, a, b = tongue
        t = dome(0, 0, 1.0, 0.0009, 0)
        for w in t.verts:
            w.co.x *= a * k
            w.co.z *= b * k
        x, y, z = at(u, v, 0.0004)
        bmesh.ops.translate(t, vec=(x, y, z), verts=t.verts)
        for f in t.faces:
            f.material_index = 2
        merge(bm, t)
    return part(name, bm, [INSIDE, TRIM, PINK])


ring = lambda u, v, a, b, n=28: [(u + a * math.cos(2 * math.pi * i / n), v + b * math.sin(2 * math.pi * i / n)) for i in range(n)]
# eyebrows (left and right apart, so they can tilt), a light in each eye, and the eyes shut two ways
for side, u in zip("lr", EYES):
    s = -1 if side == "l" else 1
    c = u + 2.2 * s  # (a little outward: clear of the flap's point)
    line(f"brow_{side}", [bez2((c - 5, 72.6 - 0.8 * s), (c, 69.8), (c + 5, 72.6 + 0.8 * s))], 1.2, TRIM)
bm = bmesh.new()
for u in EYES:
    x, y, z = at(u - 1.5, 81.3, 0.0027)
    merge(bm, dome(x, z, 1.25 * k, 0.0008, y))
part("shine", bm, [LINEN])
line("eyes_shut", [bez2((u - 4.6, 82.6), (u, 86.4), (u + 4.6, 82.6)) for u in EYES], 1.35, TRIM)
line("eyes_happy", [bez2((u - 4.8, 85), (u, 77.2), (u + 4.8, 85)) for u in EYES], 1.45, TRIM)
# mouths
mouth("mouth_small", ring(64, 88.4, 4.6, 3.5))
mouth("mouth_open", ring(64, 88.6, 6.2, 5.4), (64, 91.6, 3.7, 1.8))
grin = bez2((53.6, 84.4), (64, 87.6), (74.4, 84.4), n=12) + bez2((74.4, 84.4), (73.4, 96.4), (64, 96.4), n=10)[1:] + bez2((64, 96.4), (54.6, 96.4), (53.6, 84.4), n=10)[1:-1]
mouth("mouth_grin", grin, (64, 93.6, 5.0, 2.1))
line("mouth_worried", [bez2((57.4, 91.4), (60.4, 86.2), (64, 88.8), n=8) + bez2((64, 88.8), (67.6, 91.4), (70.6, 88.6), n=8)[1:]], 1.5, THREAD)

if __name__ == "__main__":
    bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")
    print("mailbox face built and saved:", sorted(o.name for o in root.children if o.hide_render))
