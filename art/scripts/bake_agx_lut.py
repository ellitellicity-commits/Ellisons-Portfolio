# Bake Blender's own AgX view (Linear Rec.709 scene -> sRGB display) into a 3D lookup table for the
# 3D room's last pass (src/room3d/look.ts), so the room's colours match the 2D renders (Step 4, #44;
# Step 5, #80). three.js's AgXToneMapping is a different, rougher curve.
#
# Domain: log2 of the linear colour, -12.47393 .. +12.5260688 (Blender's AgX log2 range), N^3 points,
# red fastest. Output: RGB, little-endian uint16 (0..65535 = 0..1 display), no header.
# N = 49 is within 0.0027 of Blender (under one 8-bit level); 65 was 0.0014 at 3x the size.
#
# Run (Blender's Python has PyOpenColorIO):
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python art/scripts/bake_agx_lut.py
import os
import numpy as np
import PyOpenColorIO as OCIO
import bpy

N = 49
LO, HI = -12.47393, 12.5260688117
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(REPO, "public", "art", "room3d", f"agx_lut{N}.u16")

config = os.path.join(bpy.utils.resource_path("LOCAL"), "datafiles", "colormanagement", "config.ocio")
cfg = OCIO.Config.CreateFromFile(config)
proc = cfg.getProcessor("Linear Rec.709", "sRGB", "AgX", OCIO.TRANSFORM_DIR_FORWARD).getDefaultCPUProcessor()

t = np.linspace(0, 1, N, dtype=np.float32)
b, g, r = np.meshgrid(t, t, t, indexing="ij")  # red fastest
lin = (2.0 ** (np.stack([r, g, b], -1) * (HI - LO) + LO)).astype(np.float32).reshape(-1, 3)
buf = np.ascontiguousarray(lin.copy())
proc.applyRGB(buf)
out = np.clip(buf, 0, 1)
np.round(out * 65535).astype("<u2").tofile(OUT)

# self-check against OCIO directly, with the same trilinear lookup the shader does
L = out.reshape(N, N, N, 3)


def look(c):
    p = np.clip((np.log2(np.maximum(c, 1e-10)) - LO) / (HI - LO), 0, 1) * (N - 1)
    i = np.minimum(np.floor(p).astype(int), N - 2)
    f = p - i
    o = 0
    for dr in (0, 1):
        for dg in (0, 1):
            for db in (0, 1):
                w = (f[0] if dr else 1 - f[0]) * (f[1] if dg else 1 - f[1]) * (f[2] if db else 1 - f[2])
                o = o + w * L[i[2] + db, i[1] + dg, i[0] + dr]
    return o


worst = 0
for c in [(0.18,) * 3, (0.02, 0.03, 0.08), (0.6, 0.3, 0.1), (0.005, 0.004, 0.003), (0.05, 0.12, 0.4), (4, 3, 2), (0.9, 0.85, 0.8)]:
    ref = np.array(proc.applyRGB(list(map(float, c))))
    worst = max(worst, np.abs(look(np.array(c)) - ref).max())
print(f"AgX LUT {N}^3 -> {OUT}: worst {worst:.4f}, {out.size * 2} bytes")
