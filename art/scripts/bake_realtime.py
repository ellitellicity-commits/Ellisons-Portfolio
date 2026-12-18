"""
Step 4 (#44), checkpoint 2: texture atlases for the realtime copies (scene Room3D, built by
build_realtime.py).

The room's materials are procedural (box-projected CC0 textures around each material's own colour,
apply_textures.py) and the meshes had no UVs, so nothing could be exported as-is. Per RT_<group>:

1. UV_atlas: every atlas face of the group's objects unwrapped (smart project) and packed into one
   sheet. Faces whose material stays its own (glass, tape, acrylic, smoked plastic, bulbs, glowing
   shade linings) are left out of the sheet and keep their material. Objects showing a brand mark
   (the Runonrise emblem, the LinkedIn [in] mark) get their own sheet ("brand"), compressed
   losslessly later, so the marks' colours are never quantised.
2. Bakes, object by object, from the full-detail original (selected to active) plus the text
   objects printed on it, so engravings, printed headings and sticker labels come along:
   colour, roughness and metalness (each Principled input routed through an emission shader) and a
   tangent-space normal map. Object by object, never the group at once: stacked sheets and prints
   would otherwise pick up the one lying on top.
3. Ambient occlusion for the toys that move (they get no lightmap), into the ORM map's red channel.
4. Each sheet's gaps are filled outward from the islands (dilation), so mipmaps don't bleed.

Output (gitignored, art/textures/bake/): <group>_<sheet>_{color,normal,orm}.png, ORM = occlusion,
roughness, metalness. Each object's sheet faces then get the sheet's material, MAT_rt_<group>_<sheet>
(Principled reading the three maps on UV_atlas, occlusion through the glTF Material Output group),
which the glTF exporter writes as is.

Diffuse colour (--diffuse-colour, 2026-12-15): the lightmapped groups' colour sheets are re-baked as
Cycles' own diffuse colour (the Diffuse Color pass, seen from the 2D camera), on the sheets' existing
UV_atlas (nothing is re-unwrapped; only <sheet>_color.png changes). That is the colour the 2D renders
multiply by the light: fabric sheen (duvet, sheets, curtains, rug, books, felt) lightens it, and the
glossy coat on paint and wood takes 3 to 11% off it. Baked from Base Color instead, the 3D room's
fabrics came out too dark and its paint and wood too bright. Metal texels keep their Base Color (the
3D room needs it for their reflections); brand sheets are left as they are.

Run headless (saves only with --save):
  Blender -b scene.blend --scene Room --python art/scripts/bake_realtime.py -- [--only toy-blocks] [--sheets floor] [--save]
  the lightmapped groups' diffuse colour:  ... bake_realtime.py -- --diffuse-colour [--only furniture]
  the toys' too:  ... bake_realtime.py -- --diffuse-colour --toys --only toy-blocks,toy-flasks,toy-controller,toy-prints
"""
import os
import re
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


ONLY = set(filter(None, (arg("--only") or "").split(",")))
SAVE = "--save" in ARGS
# --sheets floor: re-bake only these sheets of the chosen groups (the others keep their PNGs).
ONLY_SHEETS = set(filter(None, (arg("--sheets") or "").split(",")))
DIFFCOL = "--diffuse-colour" in ARGS
DIFFCOL_SAMPLES = 32
VIEW_CAMERA = "CAM_house2d_desktop"
ROOT = os.path.dirname(bpy.data.filepath)
OUT = os.path.join(ROOT, "art", "textures", "bake")

# Sheet size per group (main sheet), cage extrusion (how far outside the low-poly surface the bake
# rays start, metres) and whether the group's objects move freely (AO instead of a lightmap).
# Sheet sizes: owner 2026-12-15, the room's look first (texture detail audit: about 2 mm of surface
# per pixel for what sits 3 to 4.5 m from the camera, 1 mm or finer for what sits near it).
# sheets: extra sheets routed by object name (the floor and rug get their own: they are the biggest
# surfaces near the camera).
GROUPS = {
    "room-shell":     dict(size=4096, cage=0.010, ao=False,
                           sheets={"floor": (re.compile(r"^(room_shell__floor|room_enclosure__floor_fwd|rug)"), 4096)}),
    "furniture":      dict(size=4096, cage=0.020, ao=False),
    "extras":         dict(size=2048, cage=0.006, ao=False),
    "toybox":         dict(size=2048, cage=0.008, ao=False),
    "folderbox":      dict(size=2048, cage=0.006, ao=False),
    "mailbox":        dict(size=512,  cage=0.008, ao=False),
    "bridge":         dict(size=2048, cage=0.008, ao=False),
    # The toys are seen up close (a click dollies the camera to them): 2048 sheets. The knitted flasks
    # and the rounded controller unwrap with a wider angle (83 degrees): at 66 the knit's bumps cut
    # them into hundreds of crumbs a few pixels wide, and filtering bled the crumbs into glitter.
    "toy-blocks":     dict(size=2048, cage=0.006, ao=True),
    "toy-flasks":     dict(size=2048, cage=0.010, ao=True, angle=1.45),
    "toy-controller": dict(size=2048, cage=0.006, ao=True, angle=1.45),
    "toy-prints":     dict(size=1024, cage=0.003, ao=True),
}
BRAND_SIZE = 512
# Share of the sheet, relative to surface area: small parts read up close get more pixels, surfaces
# the fixed camera never faces get fewer (first match wins).
UV_WEIGHT = [
    (r"__tab$|__tab_label$|nameplate|__sticker_|__engraving__plate|__label$|_board$|__plate$|__medallion", 3.0),
    (r"^(room_shell__floor|room_enclosure__floor_fwd|rug)", 1.0),  # the floor sheet's own
    (r"^room_enclosure__.*_fwd|ceiling", 0.3),
    (r"^toybox__front$", 4.0),  # "Ellison's Toys": crisp at the camera (owner 2026-12-15)
    (r"__floor$|__bottom$|__feet$", 0.5),
]
DECAL = re.compile(r"(__inlay_pitch_|^papers_\w+?__print_|__tab_text$|_heading$|__inlay_lines$)")
BRAND_IMAGES = ("runonrise", "linkedin")
PAD_PX = 4          # gap kept between islands on each side, in pixels of the sheet
DILATE_PX = 8       # how far colour is pushed out of the islands into the gaps
AO_SAMPLES = 512   # 128 left the toys' contact shading grainy


def log(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------- materials

def principled(mat):
    if not mat or not mat.node_tree:
        return None
    return next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)


def keeps_own_material(mat):
    """Glass, tape, acrylic, smoked plastic and glowing parts stay out of the sheet."""
    if not mat or not mat.node_tree:
        return False
    nodes = mat.node_tree.nodes
    if any(n.type == "EMISSION" for n in nodes) and not principled(mat):
        return True
    p = principled(mat)
    if not p:
        return False
    if p.inputs["Alpha"].is_linked or p.inputs["Alpha"].default_value < 1:
        return True
    if p.inputs["Transmission Weight"].default_value > 0:
        return True
    em = p.inputs["Emission Strength"]
    col = p.inputs["Emission Color"]
    if (em.is_linked or em.default_value > 0) and (col.is_linked or any(col.default_value[:3])):
        return True
    return False


def is_brand(mat):
    return bool(mat and mat.node_tree and any(
        n.type == "TEX_IMAGE" and n.image and any(b in n.image.name.lower() for b in BRAND_IMAGES)
        for n in mat.node_tree.nodes))


# 3D-only finish changes, applied while baking (the source materials and the 2D renders are untouched).
# Owner 2026-12-15: the toy box's "Ellison's Toys" letters get some shine in the 3D room.
BAKE_TWEAKS = {
    "MAT_paint_oak_letters": {"Roughness": 0.22},
}


def source_materials(o):
    """Materials a source shows when rendered: its own, plus those a boolean cutter carries into it
    (carved letters take the cutter's paint: the toy box name, the nameplate's Index)."""
    mats = set(m for m in getattr(o.data, "materials", []) if m)
    for md in getattr(o, "modifiers", []):
        if md.type == "BOOLEAN" and md.show_render:
            cutters = [md.object] if md.operand_type == "OBJECT" and md.object else \
                list(md.collection.all_objects) if md.operand_type == "COLLECTION" and md.collection else []
            for c in cutters:
                mats |= set(m for m in getattr(c.data, "materials", []) if m)
    return mats


class EmissionSwap:
    """Route one Principled input of every material in `mats` into an emission shader."""

    def __init__(self, mats, socket):
        self.saved = []
        for m in mats:
            if not m or not m.node_tree:
                continue
            nt = m.node_tree
            out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output), None)
            if not out:
                continue
            old = out.inputs["Surface"].links[0].from_socket if out.inputs["Surface"].is_linked else None
            em = nt.nodes.new("ShaderNodeEmission")
            em.inputs["Strength"].default_value = 1.0
            p = principled(m)
            src = None
            tweak = BAKE_TWEAKS.get(m.name, {})
            if p and socket in tweak:
                v = tweak[socket]
                em.inputs["Color"].default_value = tuple(v) if hasattr(v, "__len__") else (v, v, v, 1.0)
            elif p:
                inp = p.inputs[socket]
                if inp.is_linked:
                    src = inp.links[0].from_socket
                else:
                    v = inp.default_value
                    em.inputs["Color"].default_value = tuple(v) if hasattr(v, "__len__") else (v, v, v, 1.0)
            else:  # a pure emission shader (the bulbs): colour = its colour, matte, not metal
                e = next((n for n in nt.nodes if n.type == "EMISSION" and n != em), None)
                if socket == "Base Color" and e:
                    if e.inputs["Color"].is_linked:
                        src = e.inputs["Color"].links[0].from_socket
                    else:
                        em.inputs["Color"].default_value = e.inputs["Color"].default_value
                else:
                    v = 1.0 if socket == "Roughness" else 0.0
                    em.inputs["Color"].default_value = (v, v, v, 1.0)
            if src is not None:
                nt.links.new(src, em.inputs["Color"])
            nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
            self.saved.append((nt, out, old, em))

    def restore(self):
        for nt, out, old, em in self.saved:
            nt.nodes.remove(em)
            if old is not None:
                nt.links.new(old, out.inputs["Surface"])


# ---------------------------------------------------------------- UVs

def atlas_faces(me):
    """Face indices that go on the sheet (their material does not stay its own)."""
    keep = {i for i, m in enumerate(me.materials) if keeps_own_material(m)}
    return [p.index for p in me.polygons if p.material_index not in keep]


def uv_weight(name):
    for pattern, w in UV_WEIGHT:
        if re.search(pattern, name):
            return w
    return 1.0


def unwrap(objs, size, layer="UV_atlas", angle=1.15):
    """Smart-project the atlas faces of `objs` together and pack them into one sheet."""
    view_layer = BAKE.view_layers[0]
    for o in objs:
        me = o.data
        uv = me.uv_layers.get(layer) or me.uv_layers.new(name=layer)
        me.uv_layers.active = uv  # bake target; image nodes keep reading the render-active map
        BAKE.collection.objects.link(o)
    view_layer.update()
    for o in view_layer.objects:
        o.select_set(o in objs, view_layer=view_layer)
    view_layer.objects.active = objs[0]
    with bpy.context.temp_override(scene=BAKE, view_layer=view_layer, active_object=objs[0], object=objs[0],
                                   selected_objects=objs, selected_editable_objects=objs,
                                   objects_in_mode=objs, edit_object=objs[0]):
        BAKE.tool_settings.use_uv_select_sync = True  # UV selection = the selected (atlas) faces
        bpy.ops.object.mode_set(mode="EDIT")
        missing = [o.name for o in objs if not o.data.is_editmode]
        assert not missing, f"not in edit mode: {missing[:5]}"
        for o in objs:
            bm = bmesh.from_edit_mesh(o.data)
            sel = set(atlas_faces(o.data))
            uvl = bm.loops.layers.uv[layer]
            for f in bm.faces:
                f.select = f.index in sel
                if not f.select:
                    # faces that keep their own material never read the sheet; a new layer copies
                    # their old UVs (the sconce shades' covered the whole square), and the packer
                    # then squeezed the furniture into a strip along two edges. Collapse them.
                    for loop in f.loops:
                        loop[uvl].uv = (0.0, 0.0)
            bmesh.update_edit_mesh(o.data)
        bpy.ops.uv.smart_project(angle_limit=angle, island_margin=0.0, area_weight=0.0,
                                 correct_aspect=True, scale_to_bounds=False)
        bpy.ops.uv.average_islands_scale()
        bpy.ops.object.mode_set(mode="OBJECT")
        for o in objs:
            w = uv_weight(o.get("rt_source", o.name))
            if w != 1.0:
                uvl = o.data.uv_layers[layer]
                co = np.empty(len(uvl.uv) * 2, dtype=np.float32)
                uvl.uv.foreach_get("vector", co)
                uvl.uv.foreach_set("vector", co * (w ** 0.5))  # weight is per area: scale sides by its root
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=2 * PAD_PX / size)
        bpy.ops.object.mode_set(mode="OBJECT")
    for o in objs:
        BAKE.collection.objects.unlink(o)


# ---------------------------------------------------------------- baking

def new_image(name, size, alpha, non_color):
    img = bpy.data.images.get(name)
    if img:
        bpy.data.images.remove(img)
    img = bpy.data.images.new(name, size, size, alpha=alpha, float_buffer=False)
    img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    px = np.zeros(size * size * 4, dtype=np.float32)  # alpha 0 = not baked yet (for the dilation)
    img.pixels.foreach_set(px)
    return img


class TargetImage:
    """Give the target's materials an active image node to bake into (removed afterwards).
    Faces that keep their own material bake into a throwaway image, never onto the sheet."""

    def __init__(self, obj, img):
        self.nodes = []
        for m in {m for m in obj.data.materials if m}:
            n = m.node_tree.nodes.new("ShaderNodeTexImage")
            n.image = DUMMY if keeps_own_material(m) else img
            m.node_tree.nodes.active = n
            self.nodes.append((m, n))
        if not any(n.image == img for _, n in self.nodes):
            # with no material to carry the image node, Cycles bakes nothing and the sheet stays black
            self.restore()
            raise RuntimeError(f"{obj.name}: no material to bake its sheet into")

    def restore(self):
        for m, n in self.nodes:
            m.node_tree.nodes.remove(n)


def font_mesh(f):
    """A text object as a temporary mesh (the bake only reads meshes), same place, parent and materials."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(f.evaluated_get(dg), depsgraph=dg)
    m = bpy.data.objects.new(f"BAKEFONT_{f.name}", me)
    m.matrix_world = f.matrix_world.copy()
    m["font_parent"] = f.parent.name if f.parent else ""
    return m


def world(o):
    """World matrix from the parent chain. Room3D is not the active scene in a headless run, so its
    objects' stored matrix_world is never updated (parented parts read as sitting at the origin)."""
    return world(o.parent) @ o.matrix_parent_inverse @ o.matrix_basis if o.parent else o.matrix_basis.copy()


def assign_extras(targets, extras):
    """Each text or decal goes to the realtime part whose surface lies closest under it."""
    from mathutils.bvhtree import BVHTree
    out = {t.name: [] for t in targets}
    trees = {t.name: BVHTree.FromPolygons([world(t) @ v.co for v in t.data.vertices],
                                          [list(p.vertices) for p in t.data.polygons]) for t in targets}
    for e in extras:
        c = e.matrix_world @ (sum((Vector(v) for v in e.bound_box), Vector()) / 8)
        best, bd = None, 1e9
        for t in targets:
            loc, nrm, _, d = trees[t.name].find_nearest(c)
            if loc is None:
                continue
            if d < bd:
                best, bd = t, d
        if best is not None and bd < 0.02:
            out[best.name].append(e)
    return out


def bake_pass(target, sources, img, kind, cage):
    """kind: 'Base Color' | 'Roughness' | 'Metallic' (emission swap), 'NORMAL' or 'DIFFCOL' (Cycles'
    diffuse colour as seen from the 2D camera)."""
    for o in [target, *sources] + ([bpy.data.objects[VIEW_CAMERA]] if kind == "DIFFCOL" else []):
        if o.name not in BAKE.collection.objects:
            BAKE.collection.objects.link(o)
    vl = BAKE.view_layers[0]
    ti = TargetImage(target, img)
    swap = EmissionSwap({m for s in sources for m in source_materials(s)}, kind) \
        if kind not in ("NORMAL", "DIFFCOL") else None
    try:
        vl.update()
        for o in vl.objects:
            o.select_set(o in sources or o == target, view_layer=vl)
        vl.objects.active = target
        sel = [*sources, target]
        with bpy.context.temp_override(scene=BAKE, view_layer=vl, active_object=target, object=target,
                                       selected_objects=sel, selected_editable_objects=sel):
            if kind == "DIFFCOL":
                BAKE.camera = bpy.data.objects[VIEW_CAMERA]
                BAKE.render.bake.view_from = "ACTIVE_CAMERA"
                BAKE.cycles.samples = DIFFCOL_SAMPLES
                bpy.ops.object.bake(
                    type="DIFFUSE", pass_filter={"COLOR"}, use_selected_to_active=True,
                    cage_extrusion=cage, max_ray_distance=cage * 3, margin=0, use_clear=False,
                    target="IMAGE_TEXTURES")
            else:
                BAKE.render.bake.view_from = "ABOVE_SURFACE"
                BAKE.cycles.samples = 1
                bpy.ops.object.bake(
                    type="EMIT" if swap else "NORMAL", use_selected_to_active=True,
                    cage_extrusion=cage, max_ray_distance=cage * 3, margin=0, use_clear=False,
                    normal_space="TANGENT", target="IMAGE_TEXTURES")
    finally:
        if swap:
            swap.restore()
        ti.restore()
        for o in list(BAKE.collection.objects):
            BAKE.collection.objects.unlink(o)


def bake_ao(objs, img):
    """Ambient occlusion of the group's own low-poly copies (each toy shades itself).
    Baked with a plain material: the copies already wear the sheet of the bake before, and its normal
    map, read through the new UVs, stamped the old layout's outlines into the occlusion (panels and
    lines all over the blocks; owner, 2026-12-17: "you can still see the overlapping parts")."""
    plain = bpy.data.materials.new("BAKE_ao_plain")
    plain.use_nodes = True
    worn = {}
    for o in objs:
        BAKE.collection.objects.link(o)
        worn[o.name] = list(o.data.materials)
        for i, m in enumerate(worn[o.name]):
            if m and not keeps_own_material(m):
                o.data.materials[i] = plain
    vl = BAKE.view_layers[0]
    BAKE.cycles.samples = AO_SAMPLES
    try:
        for t in objs:
            if not atlas_faces(t.data):
                continue
            ti = TargetImage(t, img)
            vl.update()
            for o in vl.objects:
                o.select_set(o == t, view_layer=vl)
            vl.objects.active = t
            with bpy.context.temp_override(scene=BAKE, view_layer=vl, active_object=t, object=t,
                                           selected_objects=[t], selected_editable_objects=[t]):
                bpy.ops.object.bake(type="AO", margin=0, use_clear=False, target="IMAGE_TEXTURES")
            ti.restore()
    finally:
        BAKE.cycles.samples = 1
        for o in objs:
            for i, m in enumerate(worn[o.name]):
                o.data.materials[i] = m
        bpy.data.materials.remove(plain)
        for o in list(BAKE.collection.objects):
            BAKE.collection.objects.unlink(o)


def rebake_ao(name):
    """--ao-only: the toys' occlusion again, on their saved UVs, into the ORM sheets' red channel. The
    prints get none: they are one stack in the hand and a fan on the rug, so each would carry the dark
    outline of the others where they no longer lie."""
    sheets = {}
    for o in bpy.data.collections[f"RT_{name}"].all_objects:
        if o.type == "MESH" and o.get("pf_sheet") and atlas_faces(o.data):
            o.data.uv_layers.active = o.data.uv_layers["UV_atlas"]
            sheets.setdefault(o["pf_sheet"], []).append(o)
    for base, objs in sheets.items():
        path = os.path.join(OUT, f"{base}_orm.png")
        orm = bpy.data.images.load(path, check_existing=False)
        orm.colorspace_settings.name = "Non-Color"
        size = orm.size[0]
        px = channel(orm).copy()
        if name == "toy-prints":
            px[:, 0] = 1.0
        else:
            ao = new_image(f"BAKE_{base}_ao", size, True, True)
            bake_ao(objs, ao)
            dilate(ao, DILATE_PX)
            px[:, 0] = channel(ao)[:, 0]
            bpy.data.images.remove(ao)
        out = new_image(f"BAKE_{base}_orm", size, False, True)
        px[:, 3] = 1.0
        out.pixels.foreach_set(px.ravel())
        save(out, path)
        bpy.data.images.remove(out)
        bpy.data.images.remove(orm)
        log(f"AO {base}: {len(objs)} objects, {size}px")


def island_mask(objs, size, layer="UV_atlas", faces=None):
    """The texels whose centres fall inside the objects' atlas faces on this UV layer, (size, size) bool,
    rows bottom-up like Blender's pixels (fill_sheet_gaps.py; bake_lightmaps.py's rim fix). faces: an
    optional test, faces(obj, polygon) -> bool, for only some of each object's faces."""
    mask = np.zeros((size, size), dtype=bool)
    for o in objs:
        me = o.data
        uvl = me.uv_layers.get(layer)
        if not uvl:
            continue
        uv = np.empty(len(me.loops) * 2, dtype=np.float32)
        uvl.data.foreach_get("uv", uv)
        uv = uv.reshape(-1, 2) * size
        me.calc_loop_triangles()
        atlas = set(atlas_faces(me))
        for t in me.loop_triangles:
            if t.polygon_index not in atlas:
                continue
            if faces and not faces(o, me.polygons[t.polygon_index]):
                continue
            p = uv[list(t.loops)]
            x0, y0 = np.floor(p.min(0)).astype(int)
            x1, y1 = np.ceil(p.max(0)).astype(int)
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, size - 1), min(y1, size - 1)
            if x1 < x0 or y1 < y0:
                continue
            xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            (ax, ay), (bx, by), (cx, cy) = p
            d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if abs(d) < 1e-12:
                continue
            l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / d
            l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / d
            e = 1.0 / max(abs(d), 1.0)  # a little slack so thin slivers still mark their texels
            inside = (l1 >= -e) & (l2 >= -e) & (1 - l1 - l2 >= -e)
            mask[y0:y1 + 1, x0:x1 + 1] |= inside
    return mask  # rows bottom-up, like Blender's pixels


def fill_gaps(rgb, filled):
    """Push-pull: every empty texel takes the average of the nearest islands, at every mip level.
    Left black, the gaps were blended into the islands' edges by the mipmaps, and the floor showed a
    grid of black seams from a few metres away (2026-12-15). rgb (h, w, c) float, filled (h, w) bool;
    filled texels are returned unchanged."""
    c = rgb * filled[..., None]
    wt = filled.astype(np.float32)
    levels = []
    while True:
        levels.append((c, wt))
        h, w = wt.shape
        if h < 2 or w < 2 or h % 2 or w % 2:
            break
        c = c.reshape(h // 2, 2, w // 2, 2, -1).sum((1, 3))
        wt = wt.reshape(h // 2, 2, w // 2, 2).sum((1, 3))
    c, wt = levels[-1]
    out = np.where(wt[..., None] > 0, c / np.maximum(wt, 1e-9)[..., None], c.mean((0, 1)) if wt.sum() == 0 else (c.sum((0, 1)) / wt.sum()))
    for c, wt in reversed(levels[:-1]):
        up = np.repeat(np.repeat(out, 2, 0), 2, 1)
        out = np.where(wt[..., None] > 0, c / np.maximum(wt, 1e-9)[..., None], up)
    return np.where(filled[..., None], rgb, out).astype(rgb.dtype)


def grow_rgb(rgb, filled, px_count):
    """Push the filled texels outward px_count texels (each new texel the average of its filled
    neighbours), then fill the rest with push-pull (fill_gaps). rgb (h, w, c), filled (h, w) bool."""
    rgb = rgb.copy()
    filled = filled.copy()
    for _ in range(px_count):
        if filled.all():
            break
        acc = np.zeros_like(rgb)
        cnt = np.zeros(filled.shape, dtype=np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            sf = np.roll(np.roll(filled, dy, 0), dx, 1)
            sr = np.roll(np.roll(rgb, dy, 0), dx, 1)
            acc += sr * sf[..., None]
            cnt += sf
        grow = (~filled) & (cnt > 0)
        rgb[grow] = acc[grow] / cnt[grow][:, None]
        filled = filled | grow
    if not filled.all():
        rgb = fill_gaps(rgb, filled)
    return rgb


def dilate(img, px_count):
    """Push the baked pixels outward into the empty gaps (px_count texels of their own colour), fill
    the rest with push-pull (fill_gaps), then make every pixel opaque."""
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)
    a[..., :3] = grow_rgb(a[..., :3], a[..., 3] > 0.5, px_count)
    a[..., 3] = 1.0
    img.pixels.foreach_set(a.ravel())


def save(img, path):
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()


def channel(img):
    a = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(-1, 4)


# ---------------------------------------------------------------- the sheet's material

def gltf_output_group():
    """The node group the glTF exporter reads occlusion from."""
    g = bpy.data.node_groups.get("glTF Material Output")
    if g:
        return g
    g = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
    g.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    g.nodes.new("NodeGroupInput")
    return g


def sheet_material(base, ao):
    name = f"MAT_rt_{base}"
    old = bpy.data.materials.get(name)
    if old:
        bpy.data.materials.remove(old)
    m = bpy.data.materials.new(name)
    nt = m.node_tree if m.node_tree else (setattr(m, "use_nodes", True) or m.node_tree)
    nodes, links = nt.nodes, nt.links
    p = principled(m)
    uv = nodes.new("ShaderNodeUVMap")
    uv.uv_map = "UV_atlas"

    def tex(key, non_color):
        path = os.path.join(OUT, f"{base}_{key}.png")
        img = bpy.data.images.get(f"{base}_{key}.png")
        if img:
            img.reload()
        else:
            img = bpy.data.images.load(path)
        img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
        n = nodes.new("ShaderNodeTexImage")
        n.image = img
        links.new(uv.outputs["UV"], n.inputs["Vector"])
        return n

    col = tex("color", False)
    links.new(col.outputs["Color"], p.inputs["Base Color"])
    orm = tex("orm", True)
    sep = nodes.new("ShaderNodeSeparateColor")
    links.new(orm.outputs["Color"], sep.inputs["Color"])
    links.new(sep.outputs["Green"], p.inputs["Roughness"])
    links.new(sep.outputs["Blue"], p.inputs["Metallic"])
    nrm = tex("normal", True)
    nm = nodes.new("ShaderNodeNormalMap")
    nm.uv_map = "UV_atlas"
    links.new(nrm.outputs["Color"], nm.inputs["Color"])
    links.new(nm.outputs["Normal"], p.inputs["Normal"])
    if ao:
        g = nodes.new("ShaderNodeGroup")
        g.node_tree = gltf_output_group()
        links.new(sep.outputs["Red"], g.inputs["Occlusion"])
    return m


def assign_sheet(o, mat):
    """Sheet faces take the sheet material; kept materials stay; one slot per material."""
    me = o.data
    old = list(me.materials)
    new = []
    for m in old:
        k = m if (m and keeps_own_material(m)) else mat
        if k not in new:
            new.append(k)
    remap = [new.index(m if (m and keeps_own_material(m)) else mat) for m in old] or [0]
    idx = np.empty(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get("material_index", idx)
    idx = np.array(remap, dtype=np.int32)[np.clip(idx, 0, len(remap) - 1)]
    me.materials.clear()
    for m in new:
        me.materials.append(m)
    me.polygons.foreach_set("material_index", idx)


# ---------------------------------------------------------------- per group

def bake_diffcol_sheet(base, objs, extras, cage):
    """--diffuse-colour: one sheet's colour, re-baked as Cycles' diffuse colour on its existing UVs."""
    old_path = os.path.join(OUT, f"{base}_color.png")
    old = bpy.data.images.load(old_path, check_existing=False)
    size = old.size[0]
    img = new_image(f"BAKE_{base}_diffcol", size, True, False)
    t0 = time.time()
    for i, o in enumerate(objs):
        bake_pass(o, [bpy.data.objects[o["rt_source"]], *extras[o.name]], img, "DIFFCOL", cage)
        if (i + 1) % 10 == 0:
            log(f"  {base} diffuse colour: {i + 1}/{len(objs)} objects, {time.time() - t0:.0f}s")
    dilate(img, DILATE_PX)
    new, prev = channel(img), channel(old)
    orm = bpy.data.images.load(os.path.join(OUT, f"{base}_orm.png"), check_existing=False)
    orm.colorspace_settings.name = "Non-Color"
    metal = channel(orm)[:, 2] > 0.5
    new[metal, :3] = prev[metal, :3]  # metals keep their Base Color (no diffuse colour to bake)
    ratio = float(new[~metal, :3].mean() / max(prev[~metal, :3].mean(), 1e-6))
    img.pixels.foreach_set(new.ravel())
    save(img, old_path)
    for im in (img, old, orm):
        bpy.data.images.remove(im)
    log(f"DIFFCOL {base}: {len(objs)} objects, {size}px, {time.time() - t0:.0f}s, mean colour x{ratio:.3f} vs Base Color")


def bake_group(name):
    cfg = GROUPS[name]
    if DIFFCOL and cfg["ao"] and "--toys" not in ARGS:
        # the toys move, so there is no single view to bake from. With --toys they are baked anyway
        # (2026-12-16): their colour hardly depends on the view, and from Base Color the blocks came
        # out orange and dark beside the 2D renders' pale wood
        return
    col = bpy.data.collections[f"RT_{name}"]
    # pf_no_sheet: built straight in Room3D, flat colours, no source to bake from (the sign's name)
    meshes = [o for o in col.all_objects if o.type == "MESH" and len(o.data.polygons) and atlas_faces(o.data)
              and not o.get("pf_no_sheet")]
    src_cols = [bpy.data.collections[f"GLB_{name}"]] + ([bpy.data.collections["ROOM_enclosure"]] if name == "room-shell" else [])
    fonts = [font_mesh(o) for c in src_cols for o in c.all_objects if o.type == "FONT" and not o.hide_render]
    decals = [o for c in src_cols for o in c.all_objects
              if o.type == "MESH" and not o.hide_render and DECAL.search(o.name)]
    extras = assign_extras(meshes, fonts + decals)
    extra_sheets = cfg.get("sheets", {})
    sheets = {"main": [], "brand": [], **{k: [] for k in extra_sheets}}
    for o in meshes:
        src = o.get("rt_source", o.name)
        # after a bake the brand materials are already MAT_rt_<group>_brand, so a later pass
        # (--diffuse-colour) knows the object by the sheet it was given; without this the [in] flag
        # was baked into the main sheet with the brand sheet's UVs, over the track (#76)
        if any(is_brand(m) for m in o.data.materials) or str(o.get("pf_sheet", "")).endswith("_brand"):
            sheets["brand"].append(o)
        else:
            sheets[next((k for k, (rx, _) in extra_sheets.items() if rx.search(src)), "main")].append(o)
    t0 = time.time()
    done = []
    for sheet, objs in sheets.items():
        if not objs or (ONLY_SHEETS and sheet not in ONLY_SHEETS):
            continue
        if DIFFCOL:
            if sheet != "brand":  # brand marks keep their exact colours
                bake_diffcol_sheet(f"{name}_{sheet}", objs, extras, cfg["cage"])
            continue
        size = BRAND_SIZE if sheet == "brand" else extra_sheets[sheet][1] if sheet in extra_sheets else cfg["size"]
        unwrap(objs, size, angle=cfg.get("angle", 1.15))
        for o in objs:
            o["pf_sheet"] = f"{name}_{sheet}"
        base = f"{name}_{sheet}"
        imgs = {
            "color": new_image(f"BAKE_{base}_color", size, True, False),
            "rough": new_image(f"BAKE_{base}_rough", size, True, True),
            "metal": new_image(f"BAKE_{base}_metal", size, True, True),
            "normal": new_image(f"BAKE_{base}_normal", size, True, True),
        }
        for i, o in enumerate(objs):
            srcs = [bpy.data.objects[o["rt_source"]], *extras[o.name]]
            for key, kind in (("color", "Base Color"), ("rough", "Roughness"), ("metal", "Metallic"), ("normal", "NORMAL")):
                bake_pass(o, srcs, imgs[key], kind, cfg["cage"])
            if (i + 1) % 10 == 0:
                log(f"  {base}: {i + 1}/{len(objs)} objects, {time.time() - t0:.0f}s")
        ao = None
        if cfg["ao"]:
            ao = new_image(f"BAKE_{base}_ao", size, True, True)
            bake_ao(objs, ao)
            dilate(ao, DILATE_PX)
        for key in ("color", "rough", "metal", "normal"):
            dilate(imgs[key], DILATE_PX)
        # ORM: occlusion (1 where no AO), roughness, metalness
        size2 = size * size
        orm = new_image(f"BAKE_{base}_orm", size, False, True)
        r = channel(ao)[:, 0] if ao else np.ones(size2, dtype=np.float32)
        px = np.stack([r, channel(imgs["rough"])[:, 0], channel(imgs["metal"])[:, 0], np.ones(size2, dtype=np.float32)], 1)
        orm.pixels.foreach_set(px.ravel())
        save(imgs["color"], os.path.join(OUT, f"{base}_color.png"))
        save(imgs["normal"], os.path.join(OUT, f"{base}_normal.png"))
        save(orm, os.path.join(OUT, f"{base}_orm.png"))
        for img in [*imgs.values(), ao, orm]:
            if img:
                bpy.data.images.remove(img)
        done.append((base, bool(ao), objs))
        log(f"BAKED {base}: {len(objs)} objects, {size}px, {time.time() - t0:.0f}s")
    # Only now the new sheet materials: sheet_material() replaces MAT_rt_<base>, and objects moving to
    # another sheet may still use the old one. Replaced mid-group, it left the floor sheet's objects
    # with empty slots, and their sheet baked black.
    for base, ao, objs in done:
        mat = sheet_material(base, ao)
        for o in objs:
            assign_sheet(o, mat)
    for f in fonts:
        me = f.data
        bpy.data.objects.remove(f)
        bpy.data.meshes.remove(me)


# ---------------------------------------------------------------- main

def setup():
    """Scratch scene and throwaway image the bake functions use (also called by bake_lightmaps.py)."""
    global BAKE, DUMMY
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    BAKE = bpy.data.scenes.get("RT_bake") or bpy.data.scenes.new("RT_bake")
    BAKE.render.engine = "CYCLES"
    BAKE.cycles.device = "GPU"
    BAKE.cycles.samples = 1
    BAKE.render.bake.margin = 0
    DUMMY = bpy.data.images.get("BAKE_dummy") or bpy.data.images.new("BAKE_dummy", 16, 16)


def teardown():
    bpy.data.scenes.remove(BAKE)
    bpy.data.images.remove(DUMMY)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    setup()
    for name in GROUPS:
        if ONLY and name not in ONLY:
            continue
        if "--ao-only" in ARGS:
            if GROUPS[name]["ao"]:
                rebake_ao(name)
            continue
        bake_group(name)
    teardown()
    if SAVE:
        bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
        log("SAVED", bpy.data.filepath)
