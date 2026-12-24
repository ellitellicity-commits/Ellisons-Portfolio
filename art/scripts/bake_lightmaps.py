"""
Step 4 (#44), checkpoint 3: baked lighting (lightmaps) for the parts of the 3D room that stay put.

ASSETS.md, Baked lighting: Cycles, diffuse direct + indirect (light only, no surface colour) into a
second UV map, UV_lightmap. The 3D room multiplies each surface's colour by its lightmap, so the
room looks lit like the 2D renders without computing that light in the browser.

- Two lightmaps per mood: "shell" (walls, floor, ceiling, window, door, rug) and "props" (furniture
  and every fixed set piece: toy box, mailbox, bridge, folder box, shelf, desk things).
- Both moods, from build_lighting.py's own set_mood, so they match the 2D renders exactly:
  "lamplit" and "daylight". The 3D room blends between them on the theme switch (DESIGN.md, Room:
  "a lighting blend in 3D"). The mood's exposure is baked in (daylight +0.5 EV).
- The toy pile and the spilled toys are not in the bake: both move (Step 5, #80), and a baked shadow
  would stay on the rug as a dark smudge where a piece was. Each has its own soft contact shadow in
  the 3D room instead (src/room3d/shadows.ts). Until 2026-12-17 the pile was in it.
- Faces that keep their own material (glass, glowing shades) get no lightmap.

Output (gitignored): art/textures/bake/lightmap_<set>_<mood>.exr (linear, float), the same as an
8-bit PNG for the web ((light / scale) ** (1/4): see encode_png), and lightmaps.json (sizes, sets,
moods, scales, encoding). optimize-glb.ts makes the KTX2.

Sheen (--pass gloss, 2026-12-15): the lightmaps hold only the matte (diffuse) light, but in the 2D
renders the satin paint's sheen is 40 to 66% of the light on the walls (Cycles passes at the 2D
camera), so without it the 3D walls looked flat, dark and too blue. The sheen depends on where it is
seen from, so it is baked as seen from the 2D camera (CAM_house2d_desktop, bake view "active
camera"): glossy direct + indirect, with the glossy colour, into glossmap_<set>_<mood>.exr/.png on
the same UV_lightmap (never re-unwrapped: the exported GLBs keep their UVs). The 3D room adds it as
it is (no surface colour), so at the 2D camera the lightmapped room matches the 2D renders, and as
the camera dollies in the sheen stays put like a soft satin finish.

Run headless after bake_realtime.py:
  Blender -b scene.blend --scene Room --python art/scripts/bake_lightmaps.py -- [--samples 1024] [--only props] [--save]
  the sheen:  ... bake_lightmaps.py -- --pass gloss [--samples 1024] [--only props] [--moods daylight]
  the toy box's inside, lid open (patched into the maps):  ... -- --lid-open --objects "^toybox__(front|back|sides|floor|lid)$" --keep-up "^toybox__lid$" [--pass gloss] --samples 2048
  the curtains drawn (owner, 2026-12-22, #101):  ... -- --drawn [--pass gloss]
      a second set, drawnlight_* and drawnsheen_*: the same room with the linen pulled across the window. The 3D room
      goes from one to the other as they are drawn (src/room3d/look.ts, U.drawn)
  the ceiling light alone, every other light off (owner, 2026-12-23, #101; build_ceiling_light.py):  ... -- --ceiling [--pass gloss]
      ceilinglight_<set>_on, ceilingsheen_<set>_on. Light adds up, so the 3D room lays it over either mood, with the
      curtains open or drawn (U.lamp)
  how much light the things that are not in the maps get, by where they lie (places.json; after any of the above):  ... -- --places
  the maps' own UVs stay as they are (nothing but the light changed):  ... -- --keep-uv
  re-encode the PNGs from the EXRs only:  ... bake_lightmaps.py -- --encode-only [--pass gloss]
"""
import json
import os
import re
import sys
import time

import bpy
import numpy as np
from bpy_extras.mesh_utils import mesh_linked_uv_islands
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake_realtime as br  # noqa: E402  (functions only; its main does not run on import)

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


SAMPLES = int(arg("--samples", "1024"))
ONLY = set(filter(None, (arg("--only") or "").split(",")))
SAVE = "--save" in ARGS
PASS = arg("--pass", "light")  # light: diffuse lightmaps; gloss: the sheen from the 2D camera
assert PASS in ("light", "gloss"), PASS
DRAWN = "--drawn" in ARGS  # the curtains across the window
CEILING = "--ceiling" in ARGS  # the ceiling light, and nothing else
assert not (DRAWN and CEILING)
PREFIX = {"light": "ceilinglight", "gloss": "ceilingsheen"}[PASS] if CEILING else {"light": "drawnlight", "gloss": "drawnsheen"}[PASS] if DRAWN else {"light": "lightmap", "gloss": "glossmap"}[PASS]
KEEP_UV = "--keep-uv" in ARGS or DRAWN or CEILING
VIEW_CAMERA = "CAM_house2d_desktop"
# --objects REGEX: re-bake only these objects' texels into the existing lightmaps (their UV_lightmap
# must be unchanged), e.g. after a shading change; everything else in the scene still casts light.
OBJECTS = re.compile(arg("--objects")) if arg("--objects") else None
# --lid-open: the toy box's lid (and its stays) posed open, at the end of the toybox_open clip, for
# the bake. With --objects "^toybox__(front|back|sides|floor)$" it re-bakes the box's inside as the
# 2D renders show it when it opens: baked with the lid shut, the inside had no light at all and
# showed black in lamplit (owner 2026-12-16: "the same as daylight, just warmer and softer").
LID_OPEN = "--lid-open" in ARGS
# --keep-up <regex>: in a patch, the faces of these objects that point up at rest keep the saved bake.
# The lid's top is seen shut, its underside open: --lid-open --objects "...|lid)$" --keep-up "^toybox__lid$"
# re-bakes only the underside (shut, it faces the box's dark inside and baked near black).
KEEP_UP = re.compile(arg("--keep-up")) if arg("--keep-up") else None
# --hide REGEX: these cast no shadow and give no light in the bake (the toy engine: it drives away, and its
# shadow goes with it, src/room3d/train.ts):  --objects "^bridge$" --hide "^bridge__engine"
HIDE = re.compile(arg("--hide")) if arg("--hide") else None
REPO = os.path.dirname(bpy.data.filepath)
OUT = br.OUT

SETS = {
    "shell": dict(groups=["room-shell"], size=2048),
    "props": dict(groups=["furniture", "extras", "toybox", "folderbox", "mailbox", "bridge"], size=2048),
}
MOODS = ("on",) if CEILING else ("lamplit", "daylight")
ONLY_MOODS = set(filter(None, (arg("--moods") or "").split(",")))  # e.g. --moods daylight
LIGHT_COLLECTIONS = ("LIGHT_lamplit", "LIGHT_daylight", "LIGHT_blockers", "ROOM_outside")
OCCLUDERS = ("GLB_keepsakes",)  # Step 6 (#125): they stand still, and throw their shade. (The toy pile moves, #80: not baked in)

# set_mood and the mood tables from build_lighting.py (the same lighting the 2D renders use)
_src = open(os.path.join(REPO, "art", "scripts", "build_lighting.py")).read()
_src = _src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', "")
exec(_src)  # rebuilds the lighting (idempotent) and defines set_mood, EXPOSURE  # noqa: S102
EXPOSURE["on"] = 0.0  # noqa: F821  (the 3D room sets how bright it is in each mood)
FACE_STRENGTH = 60.0  # the ceiling light's white face


def only_ceiling_light(sc):
    """--ceiling: every other light off, the lamp's face on. Only for this run."""
    assert not SAVE
    for name in ("LIGHT_lamplit", "LIGHT_daylight"):
        for o in bpy.data.collections[name].objects:
            o.hide_render = True
    for n in sc.world.node_tree.nodes:
        if n.type == "BACKGROUND":
            n.inputs["Strength"].default_value = 0.0
    for m in bpy.data.materials:
        if m.node_tree and m.name != "MAT_ceiling_face":
            for n in m.node_tree.nodes:
                if n.type in ("EMISSION", "BSDF_PRINCIPLED"):
                    n.inputs["Strength" if n.type == "EMISSION" else "Emission Strength"].default_value = 0.0
    br.principled(bpy.data.materials["MAT_ceiling_face"]).inputs["Emission Strength"].default_value = FACE_STRENGTH
    log("CEILING: only the ceiling light is on")


def log(*a):
    print(*a, flush=True)


def set_objects(name):
    return [o for g in SETS[name]["groups"] for o in bpy.data.collections[f"RT_{g}"].all_objects
            if o.type == "MESH" and len(o.data.polygons) and br.atlas_faces(o.data)]


def build_scene():
    sc = bpy.data.scenes.get("RT_lightmap") or bpy.data.scenes.new("RT_lightmap")
    for c in list(sc.collection.children):
        sc.collection.children.unlink(c)
    room = bpy.data.scenes["Room"]
    sc.world = room.world
    sc.render.engine = "CYCLES"
    sc.cycles.device = "GPU"
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = False
    sc.render.bake.margin = 0
    for s in SETS.values():
        for g in s["groups"]:
            sc.collection.children.link(bpy.data.collections[f"RT_{g}"])
    for c in (*LIGHT_COLLECTIONS, *OCCLUDERS, *(["RT_lights"] if CEILING else [])):
        sc.collection.children.link(bpy.data.collections[c])
    if PASS == "gloss":
        cam = bpy.data.objects[VIEW_CAMERA]
        if cam.name not in sc.collection.objects:
            sc.collection.objects.link(cam)
        sc.camera = cam
        sc.render.bake.view_from = "ACTIVE_CAMERA"
    return sc

def pose_lid_open(sc):
    """--lid-open: each animated toy box part takes its toybox_open action at the clip's last frame
    (NLA off). Returns what to restore."""
    posed, end = [], 1
    for o in bpy.data.collections["RT_toybox"].all_objects:
        ad = o.animation_data
        if not ad:
            continue
        strips = [st for t in ad.nla_tracks for st in t.strips if st.name == "toybox_open" and st.action]
        if not strips:
            continue
        posed.append((o, ad.use_nla, ad.action, getattr(ad, "action_slot", None)))
        ad.action = strips[0].action
        # a slotted action (Blender 4.4+) moves nothing until its slot is assigned too: without this the
        # first --lid-open bake (2026-12-16) baked the box shut again
        if hasattr(ad, "action_slot"):
            ad.action_slot = strips[0].action_slot
        ad.use_nla = False
        end = max(end, int(strips[0].frame_end))
    # frame_set moves only the window's scene: the bake scene is shown while posed (main restores it)
    bpy.context.window_manager.windows[0].scene = sc
    sc.frame_set(end)
    lid = bpy.data.objects.get("toybox__lid__rt")
    turned = [round(a, 2) for a in lid.rotation_euler] if lid else []
    assert any(turned), "--lid-open: the lid did not move"
    log(f"LID OPEN: {len(posed)} parts at frame {end}, lid rotation {turned}")
    return posed


# Each panel hangs from the outer end of the rod: drawn, it is pulled out from there to the window's middle
# (src/room3d/window.ts does the same). y, m: where it hangs from, and where its inner edge goes.
CURTAINS = {"curtains__panel_front__rt": (1.94, 2.36, 2.75), "curtains__panel_back__rt": (3.44, 3.04, 2.65)}
# and how much is left of the soft light that fills the room from the viewer's side: with the day (or the dusk) shut
# out, the room goes shady, and in the evening the two lamps have it to themselves
SHADY = {"daylight": 0.34, "lamplit": 0.5}


def draw_curtains(sc):
    """--drawn: the panels across the window, and the linen lets a little of the day through (a thin cloth against
    the light glows). Only for this run."""
    sc.view_layers[0].update()  # (their places are only known after this)
    for name, (hang, inner, to) in CURTAINS.items():
        o = bpy.data.objects[name]
        f = (to - hang) / (inner - hang)
        o.matrix_world = Matrix.Translation((0, hang, 0)) @ Matrix.Diagonal((1, f, 1, 1)) @ Matrix.Translation((0, -hang, 0)) @ o.matrix_world
        for s in o.material_slots:
            m = s.material = s.material.copy()
            nt = m.node_tree
            p = br.principled(m)
            out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
            thin, mix = nt.nodes.new("ShaderNodeBsdfTranslucent"), nt.nodes.new("ShaderNodeMixShader")
            if p.inputs["Base Color"].is_linked:
                nt.links.new(p.inputs["Base Color"].links[0].from_socket, thin.inputs["Color"])
            mix.inputs["Fac"].default_value = 0.22
            nt.links.new(p.outputs[0], mix.inputs[1])
            nt.links.new(thin.outputs[0], mix.inputs[2])
            nt.links.new(mix.outputs[0], out.inputs["Surface"])
    log("DRAWN: the curtains are across the window")


# web encoding: t = (light / scale) ** (1 / POWER), 8-bit, no colour curve. The 3D room loads it as
# plain data (NoColorSpace) and decodes light = scale * t ** POWER in its lightmap shader. A power of 4
# keeps far more levels in the dark range than sRGB's ~2.2: daylight's sunlit floor is ~400x the
# room's middle brightness, and with sRGB the dusky half of the room got only a handful of levels.
# Scale = the 99.9th percentile, so only the hottest specks (inside the sconce shades) clip.
POWER = 4.0


_MASKS = {}


def island_mask(name, size):
    if (name, size) not in _MASKS:
        _MASKS[name, size] = br.island_mask(set_objects(name), size, layer="UV_lightmap")
    return _MASKS[name, size]


def island_labels(name, size):
    """Which UV island each texel's centre belongs to, 0 .. n, -1 between them, and which way its face looks (rows
    bottom-up)."""
    if (name, size, "labels") in _MASKS:
        return _MASKS[name, size, "labels"]
    lab, look, n = np.full((size, size), -1, np.int32), np.zeros((size, size, 3), np.float32), 0
    owner = []  # which object each island is of
    for i, o in enumerate(set_objects(name)):
        me = o.data
        me.uv_layers.active = me.uv_layers["UV_lightmap"]
        of = np.zeros(len(me.polygons), np.int32)
        for isle in mesh_linked_uv_islands(me):
            of[isle] = n
            owner.append(i)
            n += 1
        me.uv_layers.active = me.uv_layers["UV_atlas"]
        uv = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers["UV_lightmap"].data.foreach_get("uv", uv)
        uv = uv.reshape(-1, 2) * size
        me.calc_loop_triangles()
        atlas = set(br.atlas_faces(me))
        for t in me.loop_triangles:
            if t.polygon_index not in atlas:
                continue
            p = uv[list(t.loops)]
            x0, y0 = np.maximum(np.floor(p.min(0)).astype(int), 0)
            x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int), size - 1)
            (ax, ay), (bx, by), (cx, cy) = p
            d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if x1 < x0 or y1 < y0 or abs(d) < 1e-12:
                continue
            xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            l1, l2 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / d, ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / d
            on = (l1 >= -1e-4) & (l2 >= -1e-4) & (1 - l1 - l2 >= -1e-4)
            lab[y0:y1 + 1, x0:x1 + 1][on] = of[t.polygon_index]
            look[y0:y1 + 1, x0:x1 + 1][on] = t.normal
    _MASKS[name, size, "labels"] = lab, look
    _MASKS[name, size, "owner"] = np.array(owner), [o.name for o in set_objects(name)]
    return lab, look


AROUND = ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1))


def fix_rims(rgb, mask, lab, look):
    """Each island's outermost texel, relit from the texels just inside it (2026-12-16).
    A texel on an island's edge is half over the next face: on the floor that is the seam between two
    boards, and the bake gave it 56% of the light one texel in (94 to 99% from there on). At 55 to 71
    texels a metre that is a 1.5 cm dark line round every board, blurred to 3 cm on screen: the grid
    the 3D floor showed and the 2D renders don't have (they draw the seams at full resolution, and the
    floor's colour sheet still does). Only ever from its own island, and from a face that looks the same way
    (2026-12-22): a strip one texel high, like the front of the door's head, took its dark hidden top's light. Islands too thin to have an inside keep their
    texels. The padding outside the islands is regrown from the fixed edges. rgb (size, size, 3), rows bottom-up."""
    inner = lab >= 0
    for dy, dx in AROUND[:4]:
        inner &= np.roll(np.roll(lab, dy, 0), dx, 1) == lab
    acc, cnt = np.zeros_like(rgb), np.zeros(lab.shape, np.float32)
    for dy, dx in AROUND:
        own = np.roll(np.roll(inner, dy, 0), dx, 1) & (np.roll(np.roll(lab, dy, 0), dx, 1) == lab)
        own &= (np.roll(np.roll(look, dy, 0), dx, 1) * look).sum(2) > 0.7
        acc += np.roll(np.roll(rgb, dy, 0), dx, 1) * own[..., None]
        cnt += own
    rim = (lab >= 0) & ~inner & (cnt > 0)
    rgb = rgb.copy()
    rgb[rim] = acc[rim] / cnt[rim][:, None]
    return br.grow_rgb(rgb, mask & (lab >= 0), br.DILATE_PX), int(rim.sum())


BOARDS = re.compile(r"floor|rail|skirting|beadboard|wallpaper")


def calm_edges(rgb, lab, look, owner, names):
    """The narrow sides of boards (islands one texel wide) take light from outside the room, through the seams, many
    times what their object gets (2026-12-23). None is brighter than its object
    is in general."""
    inner = lab >= 0
    for dy, dx in AROUND[:4]:
        inner &= np.roll(np.roll(lab, dy, 0), dx, 1) == lab
    wide = np.zeros(len(owner), bool)
    wide[np.unique(lab[inner])] = True
    lum, out, n = rgb.mean(2), rgb.copy(), 0
    whose = np.where(lab >= 0, owner[np.clip(lab, 0, None)], -1)
    thin = (lab >= 0) & ~wide[np.clip(lab, 0, None)] & (look[..., 2] < 0.7)  # (a narrow board's top is no edge)
    for i, name in enumerate(names):
        if not BOARDS.search(name):
            continue
        m = whose == i
        if not (m & inner).any():
            continue
        cap = float(np.median(lum[m & inner]))
        over = m & thin & (lum > cap)
        out[over] *= (cap / lum[over])[:, None]
        # and one with no light at all is not empty space, which encode_png fills from the islands around it (that
        # was the brightest of the slivers: a seam that took the window frame's sunlight)
        out[m & thin & (lum < 0.03 * cap)] = 0.03 * cap
        n += int(over.sum())
    return out, n


def encode_png(img, name, mood, lit=None):
    size = img.size[0]
    d = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(d)
    d = d.reshape(-1, 4)
    bad = ~np.isfinite(d[:, :3]).all(axis=1)
    if bad.any():
        log(f"  {name} {mood}: {int(bad.sum())} texels with NaN or infinite values set to 0")
        d[bad, :3] = 0.0
    lab, look = island_labels(name, size)
    calm, calmed = calm_edges(d[:, :3].reshape(size, size, 3), lab, look, *_MASKS[name, size, "owner"])
    rgb, n = fix_rims(calm, island_mask(name, size), lab, look)
    log(f"  {name} {mood}: {calmed} texels of narrow board sides calmed")
    d[:, :3] = rgb.reshape(-1, 3)
    log(f"  {name} {mood}: {n} island edge texels relit from inside")
    if lit is None:
        lit = d[d[:, 3] > 0.5, :3]
    lit = lit[np.isfinite(lit).all(axis=1)]
    scale = float(np.percentile(lit, 99.9)) * 1.05
    # the empty texels between islands (17 to 38% of the map) filled from the islands (push-pull):
    # left black, the mipmaps blended them into the islands' edges as dark seams from a distance
    filled = d[:, :3].max(1) > 0
    d[:, :3] = br.fill_gaps(d[:, :3].reshape(size, size, 3), filled.reshape(size, size)).reshape(-1, 3)
    d[:, :3] = np.power(np.clip(d[:, :3] / scale, 0.0, 1.0), 1.0 / POWER)
    d[:, 3] = 1.0
    enc = bpy.data.images.new(f"LMPNG_{name}_{mood}", size, size, alpha=False, float_buffer=False)
    enc.colorspace_settings.name = "Non-Color"  # written as is
    enc.pixels.foreach_set(d.ravel())
    enc.filepath_raw = os.path.join(OUT, f"{PREFIX}_{name}_{mood}.png")
    enc.file_format = "PNG"
    enc.save()
    bpy.data.images.remove(enc)
    return scale


def write_exr(img, path):
    """Linear float EXR. Not img.save(): Blender writes a float image through the display's sRGB
    curve, so the file held sRGB-encoded light (52.3 stored as 5.43)."""
    import OpenImageIO as oiio
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = np.flipud(px.reshape(h, w, 4))  # Blender rows run bottom-up
    spec = oiio.ImageSpec(w, h, 4, oiio.HALF)
    spec.attribute("oiio:ColorSpace", "lin_rec709")
    out = oiio.ImageOutput.create(path)
    out.open(path, spec)
    out.write_image(np.ascontiguousarray(px))
    out.close()


def read_exr(path):
    """(rgb, size), linear. Files written by img.save() are sRGB-encoded; undo that exactly."""
    import OpenImageIO as oiio
    buf = oiio.ImageBuf(path)
    a = np.flipud(buf.get_pixels(oiio.FLOAT))[..., :3].reshape(-1, 3).astype(np.float32)
    if "srgb" in buf.spec().get_string_attribute("oiio:ColorSpace").lower():
        a = np.where(a <= 0.04045, a / 12.92, np.power((np.maximum(a, 0) + 0.055) / 1.055, 2.4))
    return a, buf.spec().width


def reencode():
    """--encode-only: rewrite the PNGs from the saved EXRs (no baking)."""
    path = os.path.join(OUT, f"{PREFIX}s.json")
    manifest = json.load(open(path))
    for key, m in manifest.items():
        rgb, size = read_exr(os.path.join(OUT, f"{PREFIX}_{key}.exr"))
        img = bpy.data.images.new(f"LM_{key}", size, size, alpha=True, float_buffer=True)
        img.colorspace_settings.name = "Linear Rec.709"
        img.pixels.foreach_set(np.concatenate([rgb, np.ones((len(rgb), 1), np.float32)], 1).ravel())
        m["scale"] = encode_png(img, m["set"], m["mood"], rgb[rgb.max(1) > 0])
        write_exr(img, os.path.join(OUT, f"{PREFIX}_{key}.exr"))  # rewritten linear
        m["encoding"] = f"pow{POWER:g}"
        bpy.data.images.remove(img)
        log(f"ENCODED {key}: scale {m['scale']:.3f}")
    json.dump(manifest, open(path, "w"), indent=2)


# The papers, the trophies, the folders and the toys are not in the maps: they are lit by a picture of the room with its
# curtains open and the ceiling light off. How their own spot changes from that is measured on what they stand on.
# (Papers kept at full daylight on a desk that had lost 92% of it looked lit from inside: owner, 2026-12-23.)
PLACES = {"rug": ("shell", r"^rug$", True), "desk": ("props", r"^desk__top$", True),
          "shelf": ("props", r"^trophy_shelf", True), "folder_box": ("props", r"^folder_box", False),
          "door": ("shell", r"^door__casing$", False),  # (the switch on the wall beside it)
          "wall": ("shell", r"^room_enclosure__beadboard_right$", False), "case": ("props", r"^bookcase__top$", True),
          "front": ("shell", r"^door$", "room")}  # (the side of the door that faces the room)


def measure_places():
    out = {}
    for place, (name, rx, up) in PLACES.items():
        objs = [o for o in set_objects(name) if re.search(rx, o.get("rt_source", o.name))]
        assert objs, place
        size = SETS[name]["size"]
        m = br.island_mask(objs, size, layer="UV_lightmap", faces={True: lambda o, p: p.normal.z > 0.7, "room": lambda o, p: p.normal.x > 0.9 and p.area > 0.1}.get(up)).ravel()

        def of(prefix, mood):
            return read_exr(os.path.join(OUT, f"{prefix}_{name}_{mood}.exr"))[0][m]
        out[place] = dict(drawn={k: round(float(of("drawnlight", k).mean() / of("lightmap", k).mean()), 4) for k in ("lamplit", "daylight")},
                          # (its lit part: what lies there also hides some of it)
                          lamp=[round(float(v), 4) for v in np.percentile(of("ceilinglight", "on"), 75, axis=0)])
        log(f"PLACE {place}: {out[place]}")
    json.dump(out, open(os.path.join(OUT, "places.json"), "w"), indent=2)


def as_one(sc, objs):
    """Copies of the objects, where they stand now, joined into one that is baked in their place: Cycles starts the
    whole scene again for every object it bakes (236 of them in props: half an hour a map). Same faces, same UVs,
    same materials, so the same light. Returns it and what puts everything back."""
    vl = sc.view_layers[0]
    vl.update()
    dg = vl.depsgraph
    copies = []
    for o in objs:
        c = bpy.data.objects.new(f"BAKE_{o.name}", o.data.copy())
        c.matrix_world = o.evaluated_get(dg).matrix_world.copy()
        for slot, own in zip(c.material_slots, o.material_slots):
            slot.material = own.material
        for uv in list(c.data.uv_layers):
            if uv.name not in ("UV_atlas", "UV_lightmap"):
                c.data.uv_layers.remove(uv)
        c.data.uv_layers["UV_atlas"].active_render = True
        sc.collection.objects.link(c)
        copies.append(c)
    was = [(o, o.hide_render) for o in objs]
    for o in objs:
        o.hide_render = True
    vl.update()
    for o in vl.objects:
        o.select_set(o in copies, view_layer=vl)
    vl.objects.active = copies[0]
    faces = sum(len(c.data.polygons) for c in copies)
    if len(copies) > 1:
        with bpy.context.temp_override(scene=sc, view_layer=vl, active_object=copies[0], object=copies[0],
                                       selected_objects=copies, selected_editable_objects=copies):
            bpy.ops.object.join()
    one = vl.objects.active
    assert len(one.data.polygons) == faces, "join lost faces"

    def undo():
        me = one.data
        bpy.data.objects.remove(one)
        bpy.data.meshes.remove(me)
        for o, h in was:
            o.hide_render = h
    return one, undo


def bake_set(sc, name, mood):
    objs = parts = set_objects(name)
    if OBJECTS:
        objs = parts = [o for o in objs if OBJECTS.search(o.get("rt_source", o.name))]
    one, undo = as_one(sc, parts)
    objs = [one]
    size = SETS[name]["size"]
    img = bpy.data.images.new(f"LM_{name}_{mood}", size, size, alpha=True, float_buffer=True)
    img.colorspace_settings.name = "Linear Rec.709"
    img.pixels.foreach_set(np.zeros(size * size * 4, dtype=np.float32))
    for o in objs:
        o.data.uv_layers.active = o.data.uv_layers["UV_lightmap"]
    # one image node per material, not per object (the group shares its sheet material)
    mats = {m for o in objs for m in o.data.materials if m}
    nodes = []
    for m in mats:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = br.DUMMY if br.keeps_own_material(m) else img
        m.node_tree.nodes.active = n
        nodes.append((m, n))
    vl = sc.view_layers[0]
    vl.update()
    for o in vl.objects:
        o.select_set(o in objs, view_layer=vl)
    vl.objects.active = objs[0]
    t0 = time.time()
    try:
        with bpy.context.temp_override(scene=sc, view_layer=vl, active_object=objs[0], object=objs[0],
                                       selected_objects=objs, selected_editable_objects=objs):
            if PASS == "gloss":  # the sheen as seen from the 2D camera, with its colour (brass is tinted)
                bpy.ops.object.bake(type="GLOSSY", pass_filter={"DIRECT", "INDIRECT", "COLOR"}, margin=0,
                                    use_clear=False, target="IMAGE_TEXTURES")
            else:
                bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=0,
                                    use_clear=False, target="IMAGE_TEXTURES")
    finally:
        for m, n in nodes:
            m.node_tree.nodes.remove(n)
        undo()
    # exposure baked in, alpha marks baked texels for the dilation, then saved as float EXR
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    bad = ~np.isfinite(px).all(axis=1)
    if bad.any():  # a few broken light paths (seen in the daylight sheen of the props)
        log(f"  {name} {mood}: {int(bad.sum())} texels with NaN or infinite values set to 0")
        px[bad, :3] = 0.0
    px[:, :3] *= 2.0 ** EXPOSURE[mood]  # noqa: F821
    if OBJECTS:  # patch: the new texels over the saved lightmap (already dilated around them)
        old_rgb, _ = read_exr(os.path.join(OUT, f"{PREFIX}_{name}_{mood}.exr"))
        new = px[:, 3] > 0.5
        ups = [o for o in parts if KEEP_UP and KEEP_UP.search(o.get("rt_source", o.name))]
        if ups:  # their faces that point up at rest (local +z) keep the saved bake
            up = br.island_mask(ups, size, layer="UV_lightmap", faces=lambda o, p: p.normal.z > 0.5).ravel()
            log(f"  {name} {mood}: {int((new & up).sum())} texels kept from the saved bake (--keep-up)")
            new &= ~up
        px[~new, :3] = old_rgb[~new]
        px[:, 3] = 1.0
        px[new, 3] = 1.0
    img.pixels.foreach_set(px.ravel())
    br.dilate(img, br.DILATE_PX)
    write_exr(img, os.path.join(OUT, f"{PREFIX}_{name}_{mood}.exr"))
    lit = px[(px[:, 3] > 0.5) & (px[:, :3].max(1) > 0), :3]
    stats = dict(p50=float(np.percentile(lit, 50)), p99=float(np.percentile(lit, 99)), max=float(lit.max()))
    stats["scale"] = encode_png(img, name, mood, lit)
    bpy.data.images.remove(img)
    log(f"{PREFIX.upper()} {name} {mood}: {len(parts)} objects, {size}px, {SAMPLES} samples, {time.time() - t0:.0f}s, {stats}")
    return stats


if __name__ == "__main__" and "--places" in ARGS:
    measure_places()
elif __name__ == "__main__" and "--encode-only" in ARGS:
    reencode()
elif __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    br.setup()
    names = [n for n in SETS if not ONLY or n in ONLY]
    if OBJECTS:  # a patch bakes only the sets that hold its objects (the toy box is all in props)
        names = [n for n in names if any(OBJECTS.search(o.get("rt_source", o.name)) for o in set_objects(n))]
    for name in ([] if OBJECTS or KEEP_UV or PASS == "gloss" else names):  # the sheen reuses the lightmaps' UVs
        br.unwrap(set_objects(name), SETS[name]["size"], layer="UV_lightmap")
        for o in set_objects(name):
            o.data.uv_layers.active = o.data.uv_layers["UV_atlas"]
        log(f"UV_lightmap {name}: unwrapped")
    sc = build_scene()
    if DRAWN:
        assert not SAVE
        draw_curtains(sc)
    posed = pose_lid_open(sc) if LID_OPEN else []
    if HIDE:
        hidden = [o for o in sc.objects if HIDE.search(o.get("rt_source", o.name))]
        assert hidden, "--hide: nothing matches"
        for o in hidden:
            o.hide_render = True  # (only for this run: --hide is never saved)
        assert not SAVE
        log("HIDDEN:", [o.name for o in hidden])
    manifest_path = os.path.join(OUT, f"{PREFIX}s.json")
    manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
    for mood in MOODS:
        if ONLY_MOODS and mood not in ONLY_MOODS:
            continue
        set_mood(sc, "daylight" if CEILING else mood)  # noqa: F821
        if CEILING:
            only_ceiling_light(sc)
        if DRAWN:
            bpy.data.objects[f"LIGHT_{mood}_fill"].data.energy *= SHADY[mood]
        for name in names:
            before = manifest.get(f"{name}_{mood}", {})
            samples = before.get("samples", SAMPLES) if OBJECTS else SAMPLES  # a patch keeps the map's own
            manifest[f"{name}_{mood}"] = dict(set=name, mood=mood, size=SETS[name]["size"],
                                             groups=SETS[name]["groups"], samples=samples, kind=PASS,
                                             exposure_ev=EXPOSURE[mood], encoding=f"pow{POWER:g}",  # noqa: F821
                                             **bake_set(sc, name, mood))
    set_mood(sc, "lamplit")  # noqa: F821  the file's resting mood
    if posed:
        bpy.context.window_manager.windows[0].scene = bpy.data.scenes["Room"]
    for o, use_nla, action, slot in posed:
        o.animation_data.action = action
        if action and slot is not None:
            o.animation_data.action_slot = slot
        o.animation_data.use_nla = use_nla
    json.dump(manifest, open(manifest_path, "w"), indent=2)
    bpy.data.scenes.remove(sc)
    br.teardown()
    if SAVE:
        bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
        log("SAVED", bpy.data.filepath)
