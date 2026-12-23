"""The three sails of the Runonrise mark, as cloth, for the hero folder's opening cutscene only (Step 5, #80, object 16,
#100; DESIGN.md, "Runonrise hero folder: the sail cutscene").

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/build_sails.py

folderbox__rr_sail_1..3 (left to right), each cut to the supplied mark's own outline, row by row from its pixels, and
carrying those pixels as its colour; nothing is redrawn. 1 unit = the mark's height, the mark's middle on the origin,
facing -y. Shape key "wind": full of wind, its edges held. At rest the mark is always the supplied file, never these.
Kept in the collection RR_sails, not in any scene. Saves scene.blend. Safe to run again.
"""
import math

import bmesh
import bpy
import numpy as np

ROOT = "/Users/eldigardonaz/Portfolio-Forge"
ROWS, COLS = 56, 16
img = bpy.data.images.load(f"{ROOT}/assets/brand/runonrise-mark.png", check_existing=True)
W, H = img.size
a = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)[:, :, 3]  # rows from the bottom up


def spans(row):
    """The runs of cloth in one row of pixels, to a fraction of a pixel."""
    r, out, x = a[row], [], 0
    while x < W:
        if r[x] >= 0.5:
            x0 = x
            while x < W and r[x] >= 0.5:
                x += 1
            lo = x0 - (r[x0] - 0.5) / max(1e-3, r[x0] - r[x0 - 1]) if x0 else 0
            hi = x - 1 + (r[x - 1] - 0.5) / max(1e-3, r[x - 1] - (r[x] if x < W else 0))
            if hi - lo > 0.5:
                out.append((lo + 0.5, hi + 0.5))
        x += 1
    return out


# follow each sail upwards from the bottom row
sails = [{}, {}, {}]
base = next(y for y in range(H) if len(spans(y)) == 3 and min(b - a for a, b in spans(y)) > W * 0.1)
for i, s in enumerate(spans(base)):
    sails[i][base] = s
for step in (1, -1):
    for i in range(3):
        y, last = base, sails[i][base]
        while 0 <= y + step < H:
            y += step
            hit = [s for s in spans(y) if s[0] < last[1] and s[1] > last[0]]
            if not hit:
                break
            last = sails[i][y] = max(hit, key=lambda s: min(s[1], last[1]) - max(s[0], last[0]))

col = bpy.data.collections.get("RR_sails") or bpy.data.collections.new("RR_sails")
col.use_fake_user = True
for o in list(col.objects):
    bpy.data.meshes.remove(o.data, do_unlink=True)  # (the object goes with it, and its name is free again)

m = bpy.data.materials.get("MAT_rr_sail") or bpy.data.materials.new("MAT_rr_sail")
m.use_nodes = True
nt = m.node_tree
nt.nodes.clear()
tex, bs, out = nt.nodes.new("ShaderNodeTexImage"), nt.nodes.new("ShaderNodeBsdfPrincipled"), nt.nodes.new("ShaderNodeOutputMaterial")
tex.image, tex.extension = img, "EXTEND"
bs.inputs["Roughness"].default_value, bs.inputs["Emission Strength"].default_value = 0.55, 0.45
nt.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
nt.links.new(tex.outputs["Color"], bs.inputs["Emission Color"])
nt.links.new(bs.outputs[0], out.inputs[0])

for i, rows in enumerate(sails):
    ys = sorted(rows)
    lo, hi = ys[0], ys[-1]
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    grid, where = [], {}
    for r in range(ROWS + 1):
        t = r / ROWS
        y = lo + (hi - lo) * t
        k = min(int(y), hi - 1)
        f = y - k
        (l0, r0), (l1, r1) = rows[k], rows[k + 1]
        x0, x1 = l0 + (l1 - l0) * f, r0 + (r1 - r0) * f
        line = []
        for c in range(COLS + 1):
            s = c / COLS
            px, py = x0 + (x1 - x0) * s, y + 0.5
            v = bm.verts.new(((px - W / 2) / H, 0, (py - H / 2) / H))
            where[v] = (px, py, s, t, (x1 - x0) / H)
            line.append(v)
        grid.append(line)
    for r in range(ROWS):
        for c in range(COLS):
            f = bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
            f.smooth = True
            for lp in f.loops:
                px, py, *_ = where[lp.vert]
                # (half a pixel in from the edge, so no clear pixel is picked up)
                lp[uv].uv = (px / W, py / H)
    bm.verts.index_update()
    wind = [(-(math.sin(math.pi * s) ** 0.8) * math.sin(math.pi * min(1, t * 0.86 + 0.1)) * (0.10 + 0.32 * w)
             + 0.007 * math.sin(9 * t + 5 * s + i) * math.sin(math.pi * s)) for (_, _, s, t, w) in (where[v] for v in bm.verts)]
    me = bpy.data.meshes.new(f"folderbox__rr_sail_{i + 1}")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    o = bpy.data.objects.new(me.name, me)
    col.objects.link(o)
    o.shape_key_add(name="Basis")
    k = o.shape_key_add(name="wind")
    for v, d in enumerate(wind):
        k.data[v].co.y += d
    print(f"SAIL {i + 1}: rows {lo}..{hi}, {len(me.polygons)} faces, foot {tuple(round(x) for x in rows[lo])}", flush=True)
bpy.ops.wm.save_as_mainfile(filepath=f"{ROOT}/scene.blend")
print("sails built and saved")
