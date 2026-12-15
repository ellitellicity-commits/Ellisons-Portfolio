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
- The toy pile is in the bake as an occluder (its contact shadows land on the rug); the spilled toys
  are not (they start in the box, and they move: AO only, bake_realtime.py).
- Faces that keep their own material (glass, glowing shades) get no lightmap.

Output (gitignored): art/textures/bake/lightmap_<set>_<mood>.exr (linear, float), the same as an
8-bit PNG for the web (light / scale, sRGB-encoded; scale in lightmaps.json, the 3D room's
lightMapIntensity), and lightmaps.json (sizes, sets, moods, scales). optimize-glb.ts makes the KTX2.

Run headless after bake_realtime.py:
  Blender -b scene.blend --scene Room --python art/scripts/bake_lightmaps.py -- [--samples 1024] [--only props] [--save]
"""
import json
import os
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
REPO = os.path.dirname(bpy.data.filepath)
OUT = br.OUT

SETS = {
    "shell": dict(groups=["room-shell"], size=2048),
    "props": dict(groups=["furniture", "extras", "toybox", "folderbox", "mailbox", "bridge"], size=2048),
}
MOODS = ("lamplit", "daylight")
LIGHT_COLLECTIONS = ("LIGHT_lamplit", "LIGHT_daylight", "LIGHT_blockers", "ROOM_outside")
OCCLUDERS = ("GLB_pile",)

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
    return sc


def bake_set(sc, name, mood):
    objs = set_objects(name)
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
    px[:, :3] *= 2.0 ** EXPOSURE[mood]  # noqa: F821
    img.pixels.foreach_set(px.ravel())
    br.dilate(img, br.DILATE_PX)
    path = os.path.join(OUT, f"lightmap_{name}_{mood}.exr")
    img.filepath_raw = path
    img.file_format = "OPEN_EXR"
    img.save()
    lit = px[px[:, 3] > 0.5, :3]
    stats = dict(p50=float(np.percentile(lit, 50)), p99=float(np.percentile(lit, 99)), max=float(lit.max()))
    # web encoding: light / scale, sRGB-encoded 8-bit. The 3D room loads it as an sRGB texture and
    # sets lightMapIntensity = scale. Scale = the 99.9th percentile, so only the hottest specks
    # (inside the sconce shades) clip.
    scale = float(np.percentile(lit, 99.9)) * 1.05
    d = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(d)
    d = d.reshape(-1, 4)
    x = np.clip(d[:, :3] / scale, 0.0, 1.0)
    d[:, :3] = np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)
    d[:, 3] = 1.0
    enc = bpy.data.images.new(f"LMPNG_{name}_{mood}", size, size, alpha=False, float_buffer=False)
    enc.colorspace_settings.name = "Non-Color"  # already encoded: written as is
    enc.pixels.foreach_set(d.ravel())
    enc.filepath_raw = os.path.join(OUT, f"lightmap_{name}_{mood}.png")
    enc.file_format = "PNG"
    enc.save()
    bpy.data.images.remove(enc)
    stats["scale"] = scale
    bpy.data.images.remove(img)
    log(f"LIGHTMAP {name} {mood}: {len(objs)} objects, {size}px, {SAMPLES} samples, {time.time() - t0:.0f}s, {stats}")
    return stats


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    br.setup()
    names = [n for n in SETS if not ONLY or n in ONLY]
    for name in names:
        br.unwrap(set_objects(name), SETS[name]["size"], layer="UV_lightmap")
        for o in set_objects(name):
            o.data.uv_layers.active = o.data.uv_layers["UV_atlas"]
        log(f"UV_lightmap {name}: unwrapped")
    sc = build_scene()
    manifest_path = os.path.join(OUT, "lightmaps.json")
    manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
    for mood in MOODS:
        set_mood(sc, mood)  # noqa: F821
        for name in names:
            manifest[f"{name}_{mood}"] = dict(set=name, mood=mood, size=SETS[name]["size"],
                                             groups=SETS[name]["groups"], samples=SAMPLES,
                                             exposure_ev=EXPOSURE[mood],  # noqa: F821
                                             **bake_set(sc, name, mood))
    set_mood(sc, "lamplit")  # noqa: F821  the file's resting mood
    json.dump(manifest, open(manifest_path, "w"), indent=2)
    bpy.data.scenes.remove(sc)
    br.teardown()
    if SAVE:
        bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
        log("SAVED", bpy.data.filepath)
