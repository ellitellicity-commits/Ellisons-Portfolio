"""Real surface detail on the room's materials (owner, 2026-12-12, #63: "the texturing has to fixed
as well"). Inputs are the CC0 Poly Haven maps fetched by scripts/fetch-textures.ts into
art/textures/polyhaven/<id>/ (credited on the credits page).

The room keeps its own colours (DESIGN.md's palette): a texture adds what a flat colour lacks, the
fine variation of the weave, grain or paint (its colour map's light and dark, around the material's
own colour), the variation in shine (its roughness map), and small relief (a bump from its detail).
Only the floor takes the texture's real wood, tinted to the room's oak.

The meshes have no UV maps and are all at true scale, so each texture is projected from all six
sides (box projection) in object space, at its real size in metres (Poly Haven's dimensions).

Run in Blender (re-running replaces the nodes it added, it never stacks them):
    exec(open("/Users/eldigardonaz/Portfolio-Forge/art/scripts/apply_textures.py").read())
"""
import os

import bpy
import numpy as np

ROOT = "/Users/eldigardonaz/Portfolio-Forge/art/textures/polyhaven"
TAG = "TEX63"

# material: (texture, tile size in metres, colour detail, roughness detail, bump strength, mode)
# mode "detail": the texture's light and dark around the material's own colour; "wood": the
# texture's real wood, tinted to the material's own wood colour, its grain strengthened (colour
# detail = how many times).
PLAN = {
    "MAT_chambray": ("denim_fabric_04", 0.27, 0.35, 0.45, 0.30, "detail"),
    "MAT_linen_sheet": ("rough_linen", 0.27, 0.30, 0.45, 0.30, "detail"),
    "MAT_linen_curtain": ("rough_linen", 0.27, 0.30, 0.40, 0.25, "detail"),
    "MAT_ticking": ("stretch_poplin", 0.29, 0.20, 0.40, 0.25, "detail"),
    "MAT_webbing": ("stretch_poplin", 0.29, 0.25, 0.40, 0.30, "detail"),
    "MAT_paint_navy": ("beige_wall_001", 3.0, 0.30, 0.50, 0.12, "detail"),
    "MAT_paint_navy_light": ("beige_wall_001", 3.0, 0.30, 0.50, 0.12, "detail"),
    "MAT_paint_linen": ("beige_wall_001", 3.0, 0.25, 0.50, 0.12, "detail"),
    "MAT_paint_cream": ("beige_wall_001", 3.0, 0.25, 0.50, 0.12, "detail"),
    "MAT_ceiling_linen": ("beige_wall_001", 3.0, 0.25, 0.40, 0.10, "detail"),
    "MAT_oak_floor": ("wood_floor", 2.6, 1.3, 0.60, 0.25, "wood"),  # boards widened toward the old floor's
    "MAT_rug_wool": ("poly_wool_herringbone", 0.27, 0.30, 0.35, 0.35, "detail"),
    "MAT_book_cloth_navy": ("book_pattern", 0.30, 0.25, 0.40, 0.30, "detail"),
    "MAT_book_cloth_oat": ("book_pattern", 0.30, 0.25, 0.40, 0.30, "detail"),
    "MAT_book_cloth_red": ("book_pattern", 0.30, 0.25, 0.40, 0.30, "detail"),
    "MAT_book_cloth_chambray": ("book_pattern", 0.30, 0.25, 0.40, 0.30, "detail"),
    "MAT_book_cloth_olive": ("book_pattern", 0.30, 0.25, 0.40, 0.30, "detail"),
    # the room's bold, toy-like grain stays; the real veneer's fine variation is laid over it
    "MAT_oak_lid": ("oak_veneer_02", 0.6, 1.2, 0.50, 0.20, "detail"),
    "MAT_walnut": ("american_walnut_veneer", 0.6, 1.2, 0.50, 0.20, "detail"),
    "MAT_bamboo": ("bamboo_veneer", 0.6, 1.0, 0.50, 0.20, "detail"),
}

# Cloth, seen from across the room: its weave is smaller than a pixel, so what reads is soft creases
# (a slow, gently distorted noise as relief) and sheen, the soft light along a fabric's edges.
# material: (crease strength, crease size in metres, sheen)
CLOTH = {
    "MAT_chambray": (0.55, 0.22, 0.45),
    "MAT_linen_sheet": (0.45, 0.18, 0.35),
    "MAT_linen_curtain": (0.20, 0.30, 0.35),
    "MAT_ticking": (0.30, 0.12, 0.30),
    "MAT_rug_wool": (0.10, 0.30, 0.50),
}

_stats = {}


def _image(tex, kind):
    path = os.path.join(ROOT, tex, f"{tex}_{kind}_2k.jpg")
    img = next((i for i in bpy.data.images if i.filepath and os.path.samefile(bpy.path.abspath(i.filepath), path)), None) if os.path.exists(path) else None
    if img is None:
        img = bpy.data.images.load(path)
    img.colorspace_settings.name = "sRGB" if kind == "diff" else "Non-Color"
    return img


def _means(img):
    """Mean of each channel (and of the luminance), read once per image."""
    if img.name not in _stats:
        px = np.empty(len(img.pixels), dtype=np.float32)
        img.pixels.foreach_get(px)
        px = px.reshape(-1, 4)[::7, :3]  # every 7th pixel is plenty for a mean
        if img.colorspace_settings.name == "sRGB":
            # the pixels come as stored (sRGB); the shader sees them linear, so average them linear
            px = np.where(px <= 0.04045, px / 12.92, ((px + 0.055) / 1.055) ** 2.4)
        lum = px @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
        _stats[img.name] = (px.mean(axis=0), float(lum.mean()))
    return _stats[img.name]


def _source(nt, socket):
    """What feeds a socket: (output socket or None, its own default value)."""
    link = next((l for l in nt.links if l.to_socket == socket), None)
    return (link.from_socket if link else None), (tuple(socket.default_value) if hasattr(socket.default_value, "__len__") else socket.default_value)


def strip(mat):
    """Undo an earlier run: put the original sources back and remove the nodes it added."""
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    for name in ("Base Color", "Roughness", "Normal"):
        keep = nt.nodes.get(f"{TAG}_orig_{name}")
        if keep is None:
            continue
        src = next((l.from_socket for l in nt.links if l.to_node == keep), None)
        for l in [l for l in nt.links if l.to_socket == bsdf.inputs[name]]:
            nt.links.remove(l)
        if keep.type == "REROUTE":
            if src is not None:
                nt.links.new(src, bsdf.inputs[name])
        else:  # an RGB or Value node holding the original value
            bsdf.inputs[name].default_value = keep.outputs[0].default_value
    sheen = nt.nodes.get(f"{TAG}_orig_sheen")
    if sheen is not None:
        bsdf.inputs["Sheen Weight"].default_value = sheen.outputs[0].default_value
    for n in [n for n in nt.nodes if n.name.startswith(TAG)]:
        nt.nodes.remove(n)


def _node(nt, kind, name, x, y):
    n = nt.nodes.new(kind)
    n.name = n.label = f"{TAG}_{name}"
    n.location = (x, y)
    return n


def apply(mat_name, tex, size, cs, rs, bs, mode):
    mat = bpy.data.materials.get(mat_name)
    if mat is None or not mat.use_nodes:
        print("skip", mat_name)
        return
    strip(mat)
    nt, L = mat.node_tree, mat.node_tree.links.new
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    x, y = bsdf.location.x - 1400, bsdf.location.y - 900

    # remember where each input came from (a reroute holds the link, or the value), for strip()
    orig = {}
    for i, name in enumerate(("Base Color", "Roughness", "Normal")):
        src, val = _source(nt, bsdf.inputs[name])
        if src is None and name == "Normal":
            orig[name] = None
            continue
        keep = _node(nt, "NodeReroute" if src is not None else ("ShaderNodeRGB" if name == "Base Color" else "ShaderNodeValue"), f"orig_{name}", x + 900, y - 160 * i)
        if src is not None:
            L(src, keep.inputs[0])
            orig[name] = keep.outputs[0]
        elif name == "Base Color":
            keep.outputs[0].default_value = val
            orig[name] = keep.outputs[0]
        else:
            keep.outputs[0].default_value = val
            orig[name] = keep.outputs[0]

    coord = _node(nt, "ShaderNodeTexCoord", "coord", x, y)
    mapping = _node(nt, "ShaderNodeMapping", "mapping", x + 180, y)
    mapping.inputs["Scale"].default_value = (1 / size, 1 / size, 1 / size)
    L(coord.outputs["Object"], mapping.inputs["Vector"])

    def tex_node(kind, dy):
        t = _node(nt, "ShaderNodeTexImage", kind, x + 380, y + dy)
        t.image = _image(tex, kind)
        t.projection = "BOX"
        t.projection_blend = 0.25
        L(mapping.outputs["Vector"], t.inputs["Vector"])
        return t

    diff, rough = tex_node("diff", 0), tex_node("rough", -300)
    mean_rgb, mean_lum = _means(diff.image)
    _, mean_rough = _means(rough.image)

    lum = _node(nt, "ShaderNodeRGBToBW", "lum", x + 680, y)
    L(diff.outputs["Color"], lum.inputs["Color"])

    # colour
    if mode == "wood":
        # the texture's own wood, tinted so its average matches the room's oak
        ramps = [n for n in nt.nodes if n.type == "VALTORGB" and not n.name.startswith(TAG)]
        if orig["Base Color"].node.type == "RGB":
            target = np.array(orig["Base Color"].default_value[:3])
        elif ramps:  # the old floor's oak came from a colour ramp: aim for the middle of its shades
            target = np.mean([e.color[:3] for r in ramps for e in r.color_ramp.elements], axis=0)
        else:
            target = np.array(mean_rgb)
        tint = _node(nt, "ShaderNodeVectorMath", "tint", x + 700, y + 200)
        tint.operation = "MULTIPLY"
        tint.inputs[1].default_value = tuple((target / np.maximum(mean_rgb, 1e-4)).tolist())
        L(diff.outputs["Color"], tint.inputs[0])
        # grain: veneers are subtle, so their own light and dark is strengthened k times (cs = k)
        ratio = _node(nt, "ShaderNodeMath", "ratio", x + 860, y)
        ratio.operation = "DIVIDE"
        ratio.inputs[1].default_value = max(mean_lum, 1e-4)
        L(lum.outputs["Val"], ratio.inputs[0])
        grain = _node(nt, "ShaderNodeMix", "color", x + 1060, y + 120)
        grain.data_type, grain.blend_type, grain.clamp_result = "RGBA", "MULTIPLY", False
        grain.inputs[0].default_value = max(cs - 1.0, 0.0)
        L(tint.outputs["Vector"], grain.inputs[6])
        L(ratio.outputs["Value"], grain.inputs[7])
        L(grain.outputs[2], bsdf.inputs["Base Color"])
    else:
        ratio = _node(nt, "ShaderNodeMath", "ratio", x + 860, y)
        ratio.operation = "DIVIDE"
        ratio.inputs[1].default_value = max(mean_lum, 1e-4)
        L(lum.outputs["Val"], ratio.inputs[0])
        mix = _node(nt, "ShaderNodeMix", "color", x + 1060, y + 120)
        mix.data_type, mix.blend_type, mix.clamp_result = "RGBA", "MULTIPLY", False
        mix.inputs[0].default_value = cs
        L(orig["Base Color"], mix.inputs[6])
        L(ratio.outputs["Value"], mix.inputs[7])
        L(mix.outputs[2], bsdf.inputs["Base Color"])

    # roughness: the material's own, varied by the map around its mean
    rr = _node(nt, "ShaderNodeMath", "rough_ratio", x + 680, y - 300)
    rr.operation = "DIVIDE"
    rr.inputs[1].default_value = max(mean_rough, 1e-4)
    L(rough.outputs["Color"], rr.inputs[0])
    rmix = _node(nt, "ShaderNodeMix", "rough", x + 860, y - 300)
    rmix.data_type, rmix.blend_type, rmix.clamp_result = "RGBA", "MULTIPLY", True
    rmix.inputs[0].default_value = rs
    L(orig["Roughness"], rmix.inputs[6])
    L(rr.outputs["Value"], rmix.inputs[7])
    rbw = _node(nt, "ShaderNodeRGBToBW", "rough_bw", x + 1060, y - 300)
    L(rmix.outputs[2], rbw.inputs["Color"])
    L(rbw.outputs["Val"], bsdf.inputs["Roughness"])

    # relief: a bump from the texture's detail, on top of any bump the material had
    bump = _node(nt, "ShaderNodeBump", "bump", x + 1060, y - 560)
    bump.inputs["Strength"].default_value = bs
    bump.inputs["Distance"].default_value = 0.002 if size < 1 else 0.004
    L(lum.outputs["Val"], bump.inputs["Height"])
    if orig["Normal"] is not None:
        L(orig["Normal"], bump.inputs["Normal"])
    L(bump.outputs["Normal"], bsdf.inputs["Normal"])

    if mat_name in CLOTH:
        crease, csize, sheen = CLOTH[mat_name]
        noise = _node(nt, "ShaderNodeTexNoise", "crease_noise", x + 680, y - 760)
        noise.inputs["Scale"].default_value = 1 / csize
        noise.inputs["Detail"].default_value = 4.0
        noise.inputs["Distortion"].default_value = 0.6
        L(coord.outputs["Object"], noise.inputs["Vector"])
        cb = _node(nt, "ShaderNodeBump", "crease", x + 860, y - 760)
        cb.inputs["Strength"].default_value = crease
        cb.inputs["Distance"].default_value = 0.02
        L(noise.outputs["Fac"], cb.inputs["Height"])
        if orig["Normal"] is not None:
            L(orig["Normal"], cb.inputs["Normal"])
        L(cb.outputs["Normal"], bump.inputs["Normal"])
        keep = _node(nt, "ShaderNodeValue", "orig_sheen", x + 900, y - 640)
        keep.outputs[0].default_value = bsdf.inputs["Sheen Weight"].default_value
        bsdf.inputs["Sheen Weight"].default_value = sheen
        bsdf.inputs["Sheen Roughness"].default_value = 0.5
    print("textured", mat_name, "with", tex)


def apply_all():
    for m, args in PLAN.items():
        apply(m, *args)
