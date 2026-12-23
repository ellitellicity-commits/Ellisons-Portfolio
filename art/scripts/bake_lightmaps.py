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
  re-encode the PNGs from the EXRs only:  ... bake_lightmaps.py -- --encode-only [--pass gloss]
"""
import json
import os
import re
import sys
import time

import bpy
import numpy as np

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
PREFIX = {"light": "lightmap", "gloss": "glossmap"}[PASS]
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
MOODS = ("lamplit", "daylight")
ONLY_MOODS = set(filter(None, (arg("--moods") or "").split(",")))  # e.g. --moods daylight
LIGHT_COLLECTIONS = ("LIGHT_lamplit", "LIGHT_daylight", "LIGHT_blockers", "ROOM_outside")
OCCLUDERS = ()  # the toy pile moves now (#80): not baked in

# set_mood and the mood tables from build_lighting.py (the same lighting the 2D renders use)
_src = open(os.path.join(REPO, "art", "scripts", "build_lighting.py")).read()
_src = _src.replace('set_mood(H2D, "lamplit")\nprint("lighting built; mood = lamplit")', "")
exec(_src)  # rebuilds the lighting (idempotent) and defines set_mood, EXPOSURE  # noqa: S102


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
    for c in (*LIGHT_COLLECTIONS, *OCCLUDERS):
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


def fix_rims(rgb, mask):
    """Each island's outermost texel, relit from the texels just inside it (2026-12-16).
    A texel on an island's edge is half over the next face: on the floor that is the seam between two
    boards, and the bake gave it 56% of the light one texel in (94 to 99% from there on). At 55 to 71
    texels a metre that is a 1.5 cm dark line round every board, blurred to 3 cm on screen: the grid
    the 3D floor showed and the 2D renders don't have (they draw the seams at full resolution, and the
    floor's colour sheet still does). Islands too thin to have an inside keep their texels. The
    padding outside the islands is regrown from the fixed edges. rgb (size, size, 3), rows bottom-up."""
    inner = mask.copy()
    inner[1:] &= mask[:-1]
    inner[:-1] &= mask[1:]
    inner[:, 1:] &= mask[:, :-1]
    inner[:, :-1] &= mask[:, 1:]
    near = inner.copy()
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
        near |= np.roll(np.roll(inner, dy, 0), dx, 1)
    keep = inner | (mask & ~near)  # the rim texels next to an inside are regrown
    return br.grow_rgb(rgb, keep, br.DILATE_PX), int((mask & ~keep).sum())


def encode_png(img, name, mood, lit=None):
    size = img.size[0]
    d = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(d)
    d = d.reshape(-1, 4)
    bad = ~np.isfinite(d[:, :3]).all(axis=1)
    if bad.any():
        log(f"  {name} {mood}: {int(bad.sum())} texels with NaN or infinite values set to 0")
        d[bad, :3] = 0.0
    rgb, n = fix_rims(d[:, :3].reshape(size, size, 3), island_mask(name, size))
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


def bake_set(sc, name, mood):
    objs = set_objects(name)
    if OBJECTS:
        objs = [o for o in objs if OBJECTS.search(o.get("rt_source", o.name))]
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
        for o in objs:
            o.data.uv_layers.active = o.data.uv_layers["UV_atlas"]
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
        ups = [o for o in objs if KEEP_UP and KEEP_UP.search(o.get("rt_source", o.name))]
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
    log(f"{PREFIX.upper()} {name} {mood}: {len(objs)} objects, {size}px, {SAMPLES} samples, {time.time() - t0:.0f}s, {stats}")
    return stats


if __name__ == "__main__" and "--encode-only" in ARGS:
    reencode()
elif __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    br.setup()
    names = [n for n in SETS if not ONLY or n in ONLY]
    if OBJECTS:  # a patch bakes only the sets that hold its objects (the toy box is all in props)
        names = [n for n in names if any(OBJECTS.search(o.get("rt_source", o.name)) for o in set_objects(n))]
    for name in ([] if OBJECTS or PASS == "gloss" else names):  # the sheen reuses the lightmaps' UVs
        br.unwrap(set_objects(name), SETS[name]["size"], layer="UV_lightmap")
        for o in set_objects(name):
            o.data.uv_layers.active = o.data.uv_layers["UV_atlas"]
        log(f"UV_lightmap {name}: unwrapped")
    sc = build_scene()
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
        set_mood(sc, mood)  # noqa: F821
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
