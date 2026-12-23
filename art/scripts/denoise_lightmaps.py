"""
Step 4 (#44): denoise the baked lightmaps (DESIGN.md, Baked lighting: "denoised").

Cycles does not denoise a bake, so bake_lightmaps.py's EXRs carry the sampling noise: in the 3D room
it showed as coloured glitter on the walls and orange blotches on the floor, and the pow-4 web
encoding makes the bright specks stand out further. This runs Blender's compositor Denoise node
(Intel Open Image Denoise, HDR, accurate prefilter, high quality) over each lightmap.

- The first run keeps the bake as lightmap_<set>_<mood>.noisy.exr; every run denoises from that copy,
  so running it again never denoises twice. A new bake (bake_lightmaps.py) overwrites the EXR: delete
  the .noisy.exr first so the new bake becomes the source.
- The EXRs are already dilated around every UV island (bake_lightmaps.py), so the denoiser never
  pulls the empty black gaps into the islands' edges.
- No .blend is opened: run it with --factory-startup, then re-encode the PNGs with
  bake_lightmaps.py --encode-only, then npm run room3d.

Run headless:
  Blender -b --factory-startup --python art/scripts/denoise_lightmaps.py -- [--only shell_lamplit,gloss_shell_lamplit]
  (glossmap_*.exr, the sheen, are denoised the same way; their keys start with gloss_)
"""
import glob
import os
import shutil
import sys

import bpy
import numpy as np

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = set(filter(None, (ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else "").split(",")))
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
BAKE = os.path.join(REPO, "art", "textures", "bake")


def log(*a):
    print(*a, flush=True)


def read(path):
    import OpenImageIO as oiio
    buf = oiio.ImageBuf(path)
    return buf.get_pixels(oiio.FLOAT)[..., :3].astype(np.float32)


def sanitize(path):
    """Invalid values (NaN, infinity) from a few broken light paths, set to 0: one NaN texel spreads
    through the denoiser and the mean check (the daylight sheen of the props had them)."""
    import OpenImageIO as oiio
    buf = oiio.ImageBuf(path)
    px = buf.get_pixels(oiio.FLOAT)
    bad = ~np.isfinite(px)
    if not bad.any():
        return 0
    px[bad] = 0.0
    spec = oiio.ImageSpec(buf.spec())
    spec.set_format(oiio.HALF)
    del buf
    out = oiio.ImageOutput.create(path)
    out.open(path, spec)
    out.write_image(np.ascontiguousarray(px))
    out.close()
    return int(bad.any(axis=-1).sum())


def denoise(src, dst):
    sc = bpy.context.scene
    img = bpy.data.images.load(src, check_existing=False)
    img.colorspace_settings.name = "Linear Rec.709"
    w, h = img.size
    tree = bpy.data.node_groups.new("PF_denoise", "CompositorNodeTree")
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    n_img = tree.nodes.new("CompositorNodeImage")
    n_img.image = img
    n_dn = tree.nodes.new("CompositorNodeDenoise")
    n_dn.inputs["HDR"].default_value = True
    for name, want in (("Prefilter", "Accurate"), ("Quality", "High")):
        sock = n_dn.inputs[name]
        try:
            sock.default_value = want
        except TypeError:
            log(f"  {name}: kept {sock.default_value}")
    n_out = tree.nodes.new("NodeGroupOutput")
    tree.links.new(n_img.outputs["Image"], n_dn.inputs["Image"])
    tree.links.new(n_dn.outputs["Image"], n_out.inputs[0])
    sc.compositing_node_group = tree
    sc.render.use_compositing = True
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    st = sc.render.image_settings
    st.file_format = "OPEN_EXR"
    st.color_depth = "32"
    st.exr_codec = "ZIP"
    sc.render.filepath = dst
    for o in list(sc.objects):
        bpy.data.objects.remove(o)
    try:
        sc.render.engine = "BLENDER_WORKBENCH"
    except TypeError:
        pass
    bpy.ops.render.render(write_still=True)
    bpy.data.node_groups.remove(tree)
    bpy.data.images.remove(img)


# (drawnlight, drawnsheen: the room with its curtains drawn, bake_lightmaps.py --drawn)
KEYS = {"lightmap": "", "glossmap": "gloss_", "drawnlight": "drawn_", "drawnsheen": "drawngloss_",
        "ceilinglight": "ceiling_", "ceilingsheen": "ceilinggloss_"}  # (the ceiling light alone, --ceiling)


def main():
    for exr in sorted(f for p in KEYS for f in glob.glob(os.path.join(BAKE, f"{p}_*.exr"))):
        if exr.endswith(".noisy.exr"):
            continue
        key = os.path.basename(exr)[:-len(".exr")].split("_", 1)[1]
        key = KEYS[os.path.basename(exr).split("_")[0]] + key
        if ONLY and key not in ONLY:
            continue
        noisy = exr[:-len(".exr")] + ".noisy.exr"
        if not os.path.exists(noisy):
            shutil.copy2(exr, noisy)
        fixed = sanitize(noisy)
        if fixed:
            log(f"  {key}: {fixed} texels with NaN or infinite values set to 0")
        tmp = exr[:-len(".exr")] + ".denoised.exr"
        denoise(noisy, tmp)
        a, b = read(noisy), read(tmp)
        if a.shape != b.shape:
            raise SystemExit(f"{key}: size changed {a.shape} -> {b.shape}")
        # same light overall (a colour curve or exposure slipping in would move the mean)
        ratio = float(b.mean() / max(a.mean(), 1e-9))
        if not 0.95 < ratio < 1.05:
            raise SystemExit(f"{key}: mean light moved by x{ratio:.3f}; not replacing {exr}")
        os.replace(tmp, exr)
        log(f"DENOISED {key}: {a.shape[1]}x{a.shape[0]}, mean light x{ratio:.3f}")


main()
