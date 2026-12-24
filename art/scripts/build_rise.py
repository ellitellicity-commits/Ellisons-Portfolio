"""Pelari, Runonrise's mascot, for the hero folder's opening (owner, 2026-12-23: "its OWN MASCOT, based on Runonrise's name, colour
schematics and idea"; #80, #100).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/build_rise.py [-- --sheet DIR]

A little runner, for "run on, rise": an indigo body, orange running shoes, and one gold sail for a crest, full of wind. It
is a character of its own, not a redraw of the mark: one sail, plain colours, never the mark's gradient or its three. One
object a pose, folderbox__rr_rise_<pose>, 1 unit = its height without the crest, its soles on the ground, running to +x.
Kept in the collection RR_rise, in no scene. Saves scene.blend (not with --sheet). Safe to run again.
"""
import math
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

ROOT = "/Users/eldigardonaz/Portfolio-Forge"
V = Vector
lin = lambda h: tuple((c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)))
MATS = [("body", "4A40DF", 0.32, 0.10), ("belly", "D9D4FF", 0.5, 0.06), ("sail", "F7C13A", 0.45, 0.45), ("shoe", "FE902E", 0.4, 0.12),
        ("sole", "FFF4DC", 0.6, 0.05), ("cheek", "F74B71", 0.6, 0.2), ("white", "FFFFFF", 0.25, 0.15), ("dark", "150F45", 0.2, 0.0), ("tongue", "F74B71", 0.5, 0.1)]
IDX = {n: i for i, (n, *_) in enumerate(MATS)}
mats = []
for n, h, rough, glow in MATS:
    m = bpy.data.materials.get(f"MAT_rise_{n}") or bpy.data.materials.new(f"MAT_rise_{n}")
    m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*lin(h), 1)
    b.inputs["Emission Color"].default_value = (*lin(h), 1)
    b.inputs["Roughness"].default_value, b.inputs["Emission Strength"].default_value = rough, glow
    b.inputs["Coat Weight"].default_value = 0.35 if n in ("body", "shoe", "white") else 0
    mats.append(m)
col = bpy.data.collections.get("RR_rise") or bpy.data.collections.new("RR_rise")
col.use_fake_user = True
for o in list(col.objects):
    bpy.data.meshes.remove(o.data, do_unlink=True)

MID, HALF, WIDE = 0.57, 0.42, 0.385


def skin(a, z, h=0.0):
    """The body's surface, a radians round from the front (+: its left), z up; h out from it. It faces -y."""
    k = max(-0.999, min(0.999, (z - MID) / HALF))
    r = WIDE * math.sqrt(1 - k * k) * (1 - 0.2 * k)
    e = 1e-3
    k2 = max(-0.999, min(0.999, (z + e - MID) / HALF))
    slope = (WIDE * math.sqrt(1 - k2 * k2) * (1 - 0.2 * k2) - r) / e
    n = V((math.sin(a), -math.cos(a), -slope)).normalized()
    return V((r * math.sin(a), -r * math.cos(a), z)) + n * h, n


def grid(bm, rows, mat, close=False):
    vs = [[bm.verts.new(p) for p in r] for r in rows]
    for a, b in zip(vs, vs[1:]):
        n = len(a)
        for j in range(n if close else n - 1):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j])).material_index = IDX[mat]


def ball(bm, at, size, mat, turn=Matrix(), n=28):
    m = Matrix.Translation(at) @ turn.to_4x4() @ Matrix.Diagonal((*size, 1))
    before = len(bm.faces)
    bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=n // 2, radius=1, matrix=m)
    bm.faces.ensure_lookup_table()
    for f in bm.faces[before:]:
        f.material_index = IDX[mat]


def tube(bm, a, b, c, r0, r1, mat, n=16, steps=14):
    """A limb from a, bending by b, to c."""
    pts = [(1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c for t in (i / steps for i in range(steps + 1))]
    side, rows = None, []
    for i, p in enumerate(pts):
        d = (pts[min(steps, i + 1)] - pts[max(0, i - 1)]).normalized()
        side = (side - d * side.dot(d)).normalized() if side else d.orthogonal().normalized()
        up, r = d.cross(side), r0 + (r1 - r0) * i / steps
        rows.append([p + (side * math.cos(g) + up * math.sin(g)) * r for g in (2 * math.pi * j / n for j in range(n))])
    grid(bm, rows, mat, True)
    ball(bm, c, (r1, r1, r1), mat, n=16)


def patch(bm, edge, h, mat, dome=0.0, rings=7):
    """Something flat on the skin: `edge` is its outline in (a, z)."""
    ca, cz = sum(a for a, _ in edge) / len(edge), sum(z for _, z in edge) / len(edge)
    rows = []
    for i in range(rings + 1):
        q = max(1e-3, i / rings)
        rows.append([skin(ca + (a - ca) * q, cz + (z - cz) * q, h + dome * (1 - q * q) - (h + 0.01 if i == rings else 0))[0] for a, z in edge])
    grid(bm, rows, mat, True)


oval = lambda a, z, wa, hz, n=32: [(a + wa * math.cos(2 * math.pi * j / n), z + hz * math.sin(2 * math.pi * j / n)) for j in range(n)]


def face(bm, eyes, mouth, look):
    for s in (-1, 1):
        a = 0.36 * s
        if eyes in ("open", "wide"):
            big = 1.17 if eyes == "wide" else 1
            p, n = skin(a, 0.70)
            turn = n.to_track_quat("Z", "Y").to_matrix()
            ball(bm, p, (0.088 * big, 0.118 * big, 0.034), "white", turn)
            q, n = skin(a + look[0], 0.695 + look[1], 0.022)
            turn = n.to_track_quat("Z", "Y").to_matrix()
            small = 0.78 if eyes == "wide" else 1
            ball(bm, q, (0.054 * small, 0.078 * small, 0.022), "dark", turn)
            q, _ = skin(a + look[0] + 0.05, 0.728 + look[1], 0.046)
            ball(bm, q, (0.019, 0.019, 0.010), "white", turn, 14)
        else:  # shut, for joy
            pts = [skin(a + 0.2 * (t - 0.5) * 2 * 0.9, 0.665 + 0.085 * (1 - (2 * t - 1) ** 2), 0.012)[0] for t in (i / 12 for i in range(13))]
            for u, w in zip(pts, pts[1:]):
                tube(bm, u, (u + w) / 2, w, 0.018, 0.018, "white", 10, 2)
        patch(bm, oval(0.80 * s, 0.565, 0.135, 0.042), 0.004, "cheek", 0.006)
    if mouth in ("hm", "oh"):
        patch(bm, oval(0.0 if mouth == "oh" else -0.09, 0.545, *((0.085, 0.05) if mouth == "oh" else (0.075, 0.017))), 0.006, "dark")
        return
    w, d = (0.23, 0.115) if mouth == "wide" else (0.17, 0.075)
    top = 0.575
    edge = [(-w + 2 * w * i / 12, top + 0.012 * (2 * i / 12 - 1) ** 2) for i in range(13)] + [(w * math.cos(g), top - d * math.sin(g)) for g in (math.pi * i / 16 for i in range(1, 16))]
    patch(bm, edge, 0.006, "dark")
    patch(bm, oval(0, top - d * 0.66, w * 0.46, d * 0.2), 0.011, "tongue", 0.004)


def crest(bm, sweep, wind):
    """One sail on its head: along the head from front to back, its tip up and behind, full of wind."""
    U, T, rows, back = 14, 20, [], []
    a, c, tip = V((0, -0.16, 0.945)), V((0, 0.27, 0.80)), V((0, 0.10 + 0.34 * sweep, 1.52 - 0.12 * sweep))
    for side, into in ((1, rows), (-1, back)):
        for i in range(T + 1):
            t, line = i / T, []
            lo = a.lerp(tip, t) + V((0, -0.07 * math.sin(math.pi * t), 0))  # the luff curves forward
            hi = c.lerp(tip, t) + V((0, 0.05 * math.sin(math.pi * t), 0))
            for j in range(U + 1):
                s = j / U
                full = wind * math.sin(math.pi * s) ** 0.8 * math.sin(math.pi * min(1, 0.12 + 0.88 * t)) + 0.012 * math.sin(7 * t + 4 * s)
                line.append(lo.lerp(hi, s) + V((full + side * 0.013 * (1 - 0.7 * t), 0, 0)))
            into.append(line)
    grid(bm, rows, "sail")
    grid(bm, back, "sail")
    for j in (0, U):  # the hems
        grid(bm, [[r[j] for r in rows], [r[j] for r in back]], "sail")
    for u, w in zip([r[0] for r in rows], [r[0] for r in rows][1:]):
        tube(bm, u, (u + w) / 2, w, 0.02, 0.02, "sole", 8, 1)


def shoe(bm, at, pitch, splay):
    m = Matrix.Translation(at) @ Euler((pitch, 0, splay)).to_matrix().to_4x4()
    r = m.to_3x3()
    ball(bm, m @ V((0, -0.05, 0.005)), (0.092, 0.165, 0.078), "shoe", r)
    ball(bm, m @ V((0, -0.05, -0.045)), (0.100, 0.176, 0.034), "sole", r)
    ball(bm, m @ V((0, 0.03, 0.06)), (0.066, 0.066, 0.05), "sole", r, 16)
    for y in (-0.10, -0.055):
        ball(bm, m @ V((0, y, 0.066 + (y + 0.055) * 0.25)), (0.05, 0.012, 0.014), "sole", r, 12)


# foot: forward, up, how far its toe points down; hand: out to the side, forward, up. Left, right.
L_R = dict
POSES = {
    "run_0": dict(foot=((0.33, 0.13, -0.45), (-0.34, 0.24, 1.15)), hand=((0.42, -0.24, 0.42), (0.36, 0.40, 0.60)), up=0.02, lean=0.24, yaw=48, sweep=0.95),
    "run_1": dict(foot=((0.02, 0.08, 0.05), (-0.16, 0.33, 1.25)), hand=((0.44, -0.04, 0.38), (0.42, 0.16, 0.44)), up=0.07, lean=0.20, yaw=48, sweep=0.8),
    "run_2": dict(foot=((-0.34, 0.24, 1.15), (0.33, 0.13, -0.45)), hand=((0.36, 0.40, 0.60), (0.42, -0.24, 0.42)), up=0.02, lean=0.24, yaw=48, sweep=0.95),
    "run_3": dict(foot=((-0.16, 0.33, 1.25), (0.02, 0.08, 0.05)), hand=((0.42, 0.16, 0.44), (0.44, -0.04, 0.38)), up=0.07, lean=0.20, yaw=48, sweep=0.8),
    "leap": dict(foot=((0.30, 0.26, -0.25), (-0.36, 0.14, 1.2)), hand=((0.46, 0.10, 0.92), (0.44, -0.30, 0.66)), up=0.10, lean=0.12, yaw=42, sweep=0.9, mouth="wide"),
    "cheer": dict(foot=((0.02, 0.15, 0.7), (-0.05, 0.22, 0.9)), hand=((0.50, 0.04, 1.06), (0.50, 0.04, 1.06)), up=0.12, lean=-0.06, yaw=12, sweep=0.25, mouth="wide", eyes="shut"),
    "wave_0": dict(foot=((0.02, 0.08, 0.0), (0.02, 0.08, 0.0)), hand=((0.50, 0.10, 0.98), (0.44, 0.06, 0.34)), up=0.0, lean=0.0, yaw=-14, sweep=0.35),
    "wave_1": dict(foot=((0.02, 0.08, 0.0), (0.02, 0.08, 0.0)), hand=((0.58, 0.10, 0.86), (0.44, 0.06, 0.34)), up=-0.01, lean=0.0, yaw=-14, sweep=0.45, eyes="shut"),
}
# sitting on the folder's top edge, the edge at z 0 and its front at y -0.12: legs over it, the hands beside him on it
SEAT, REST = -0.165, (0.43, 0.06, 0.215)
HANG = ((0.44, -0.19, 0.45), (0.44, -0.19, 0.45))
KICK = ((0.60, -0.10, 0.05), (0.38, -0.21, 0.75))
sit = lambda **k: {"foot": HANG, "hand": (REST, REST), "up": SEAT, "lean": 0.0, "yaw": -6, "sweep": 0.3, "seat": True, **k}
POSES |= {
    "sit_0": sit(),
    "sit_1": sit(foot=KICK, sweep=0.34),
    "sit_2": sit(foot=KICK[::-1], sweep=0.26),
    "sit_blink": sit(eyes="shut", lean=0.05),
    "sit_think_0": sit(hand=((0.21, 0.44, 0.47), REST), roll=0.10, look=(0.05, 0.035), mouth="hm", sweep=0.4),
    "sit_think_1": sit(hand=((0.21, 0.44, 0.47), REST), foot=KICK, roll=0.13, look=(-0.05, 0.03), mouth="hm", sweep=0.42),
    "sit_slip_0": sit(hand=((0.56, 0.10, 0.62), (0.52, 0.16, 0.52)), foot=KICK, roll=-0.20, eyes="wide", mouth="oh", sweep=0.6),
    "sit_slip_1": sit(hand=((0.52, 0.14, 0.98), (0.58, 0.10, 0.80)), foot=((0.62, -0.18, -0.2), (0.52, -0.30, 0.2)), up=SEAT - 0.07, lean=-0.16, roll=0.17, eyes="wide", mouth="oh", sweep=0.05),
    "sit_wave": sit(hand=((0.55, 0.10, 1.05), REST), roll=-0.05, foot=KICK, mouth="wide"),
    "sit_cheer": sit(hand=((0.50, 0.06, 1.12), (0.50, 0.06, 1.12)), foot=KICK[::-1], mouth="wide", eyes="shut", sweep=0.2),
}
# the title's (owner, 2026-12-24): hanging from a letter by its right hand and waving with its left; and a jump like an X
POSES |= {
    "hang": dict(foot=((0.20, 0.06, 0.15), (-0.14, 0.10, 0.85)), hand=((0.60, 0.10, 1.02), (0.36, 0.02, 1.30)), up=0.0, lean=0.0, roll=0.26, yaw=-8, sweep=0.35, mouth="wide", look=(-0.02, 0.0)),
    "star": dict(foot=((0.06, 0.13, 0.25), (0.06, 0.13, 0.25)), hand=((0.66, 0.06, 1.04), (0.66, 0.06, 1.04)), up=0.10, lean=-0.05, yaw=0, sweep=0.15, mouth="wide", apart=0.47, splay=0.55),
}
for name, p in POSES.items():
    bm = bmesh.new()
    rows = []
    for i in range(33):
        z = MID - HALF * math.cos(math.pi * i / 32) * 0.9985
        rows.append([skin(2 * math.pi * j / 48, z)[0] for j in range(48)])
    grid(bm, rows, "body", True)
    for r in (rows[0], rows[-1]):
        bm.faces.new([bm.verts.new(q) for q in r]).material_index = 0
    patch(bm, oval(0, 0.345, 0.62, 0.135), 0.004, "belly", 0.012)
    face(bm, p.get("eyes", "open"), p.get("mouth", "smile"), p.get("look", (0.03, 0.0)))
    crest(bm, p["sweep"], 0.13)
    lean = Matrix.Translation((0, 0, p["up"])) @ Matrix.Translation((0, 0, 0.2)) @ Matrix.Rotation(p.get("roll", 0), 4, "Y") @ Matrix.Rotation(p["lean"], 4, "X") @ Matrix.Translation((0, 0, -0.2))
    bm.transform(lean)
    for i, s in enumerate((1, -1)):
        fwd, z, pitch = p["foot"][i]
        hip, foot = lean @ V((0.15 * s, 0, 0.24)), V((p.get("apart", 0.17) * s, -fwd, z))
        ankle = foot + Euler((pitch, 0, 0)).to_matrix() @ V((0, 0.03, 0.06))
        knee = (hip + ankle) / 2 + V((0.02 * s, -0.10 if abs(fwd) > 0.1 or pitch > 0.5 else -0.02, 0.03))
        if p.get("seat"):  # over the edge, and down
            knee = V((0.17 * s, -fwd - 0.06, 0.14))
        tube(bm, hip, knee, ankle, 0.075, 0.055, "body")
        shoe(bm, foot, pitch, p.get("splay", 0.10) * s)
        out, hf, hz = p["hand"][i]
        sh, hand = lean @ V((0.31 * s, 0, 0.55)), V((out * s, -hf, hz + p["up"]))
        elbow = (sh + hand) / 2 + V((0.10 * s, 0.04, -0.07))
        tube(bm, sh, elbow, hand, 0.062, 0.05, "body")
        ball(bm, hand, (0.076, 0.076, 0.076), "body")
    bm.transform(Matrix.Rotation(math.radians(p["yaw"]), 4, "Z"))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(f"folderbox__rr_rise_{name}")
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    for m in mats:
        me.materials.append(m)
    col.objects.link(bpy.data.objects.new(me.name, me))
    print("POSE", name, len(me.polygons), flush=True)
if "--sheet" not in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=f"{ROOT}/scene.blend")
    print("mascot built and saved")
