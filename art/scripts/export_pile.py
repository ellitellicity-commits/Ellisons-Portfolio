"""
Step 4 (#44), checkpoint 6: the decorative toy pile for the 3D room (ASSETS.md, Decorative toy pile).

The pile is 276 pieces of 14 types (PILE_library), each piece a copy of its type's mesh with one
part in a palette colour set per piece (the brick's body, the crayon's wax, the top's paint).
In the 3D room it is drawn as one instanced mesh per type, so:

- pile.glb: the 14 types at realtime detail (at most PILE_TRIS triangles each), one shared sheet
  baked with the per-piece coloured part in white, and a vertex colour (COLOR_0, red channel) that
  is 1 on that part: the 3D room multiplies those faces by the piece's colour.
- pile-instances.json: every piece's type, position, rotation and scale (glTF space, +Y up),
  its colour (linear RGB) and its collider (ASSETS.md: cuboid for bricks, plates, die and car;
  ball for the marble and bouncy ball; capsule for the crayon and peg doll; cylinder for the top).
  At rest the pile is render-only; pieces near a moving toy are promoted to physics bodies.

Run headless after bake_realtime.py (it uses its bake functions):
  Blender -b scene.blend --scene Room --python art/scripts/export_pile.py -- [--save]
"""
import json
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake_realtime as br  # noqa: E402

SAVE = "--save" in sys.argv
REPO = os.path.dirname(bpy.data.filepath)
RAW = os.path.join(REPO, "art", "exports", "room3d", "raw")
PILE_TRIS = 400
SHEET = 512
CAGE = 0.003
# collider and physics per type (ASSETS.md; numbers are drafts until Step 5 tunes them, #36)
PHYS = {
    "pile_brick_1x1": ("cuboid", "brick", 1.05), "pile_brick_1x2": ("cuboid", "brick", 1.05),
    "pile_brick_2x2": ("cuboid", "brick", 1.05), "pile_brick_1x4": ("cuboid", "brick", 1.05),
    "pile_plate_1x2": ("cuboid", "brick", 1.05), "pile_plate_2x2": ("cuboid", "brick", 1.05),
    "pile_die": ("cuboid", "wood", 0.65), "pile_wooden_car": ("cuboid", "wood", 0.65),
    "pile_marble": ("ball", "brick", 2.5), "pile_bouncy_ball": ("ball", "brick", 1.1),
    "pile_crayon": ("capsule", "brick", 1.0), "pile_peg_doll": ("capsule", "wood", 0.65),
    "pile_spinning_top": ("cylinder", "wood", 0.65), "pile_jack": ("cuboid", "brick", 1.05),
}


def log(*a):
    print(*a, flush=True)


def gl(v):
    """Blender (+Z up) to glTF (+Y up)."""
    return [round(v.x, 5), round(v.z, 5), round(-v.y, 5)]


def gl_quat(q):
    # rotate the basis: glTF = R * blender * R^-1 with R = -90 degrees about X
    return [round(q.x, 5), round(q.z, 5), round(-q.y, 5), round(q.w, 5)]


def base_color(mat):
    p = br.principled(mat)
    return list(p.inputs["Base Color"].default_value[:3]) if p else [1.0, 1.0, 1.0]


lib = {o.data.name: o for o in bpy.data.collections["PILE_library"].objects}
pieces = list(bpy.data.collections["GLB_pile"].objects)
tint_slot = {}
for o in pieces:
    for i, s in enumerate(o.material_slots):
        if s.link == "OBJECT":
            tint_slot[o.data.name] = i

# ---- realtime copies, one per type, in Room3D / RT_pile
r3 = bpy.data.scenes["Room3D"]
col = bpy.data.collections.get("RT_pile")
if col:
    for o in list(col.objects):
        me = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
else:
    col = bpy.data.collections.new("RT_pile")
    r3.collection.children.link(col)
tmp = bpy.data.scenes.new("PILE_tmp")
types = {}
for data_name, src in sorted(lib.items()):
    tname = src.name
    me = src.data.copy()
    me.name = f"{tname}__rt"
    o = bpy.data.objects.new(f"{tname}__rt", me)
    o["rt_source"] = src.name
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    if tris > PILE_TRIS:
        tmp.collection.objects.link(o)
        mod = o.modifiers.new("dec", "DECIMATE")
        mod.ratio = PILE_TRIS / tris
        with bpy.context.temp_override(scene=tmp, view_layer=tmp.view_layers[0]):
            dg = bpy.context.evaluated_depsgraph_get()
            new = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        o.modifiers.remove(mod)
        tmp.collection.objects.unlink(o)
        old = o.data
        o.data = new
        new.name = old.name
        bpy.data.meshes.remove(old)
        new.set_sharp_from_angle(angle=0.5236)
    col.objects.link(o)
    o.matrix_world = src.matrix_world.copy()  # bakes line up with the library original
    # tint mask: 1 on the per-piece coloured part
    ts = tint_slot.get(data_name)
    attr = o.data.color_attributes.new("pf_tint", "FLOAT_COLOR", "CORNER")
    vals = np.zeros(len(o.data.loops) * 4, dtype=np.float32)
    for p in o.data.polygons:
        v = 1.0 if p.material_index == ts else 0.0
        for li in p.loop_indices:
            vals[li * 4:li * 4 + 4] = (v, v, v, 1.0)
    attr.data.foreach_set("color", vals)
    o.data.color_attributes.active_color = attr
    o.data.color_attributes.render_color_index = o.data.color_attributes.active_color_index
    types[tname] = dict(obj=o, src=src, data=data_name, tint=ts,
                        tris=sum(len(p.vertices) - 2 for p in o.data.polygons))
bpy.data.scenes.remove(tmp)
log("PILE types:", {k: v["tris"] for k, v in types.items()})

# ---- one sheet for all types; the tinted part baked white
br.setup()
objs = [t["obj"] for t in types.values()]
br.unwrap(objs, SHEET)
imgs = {k: br.new_image(f"BAKE_pile_{k}", SHEET, True, k != "color") for k in ("color", "rough", "metal", "normal")}
for t in types.values():
    tm = t["src"].data.materials[t["tint"]] if t["tint"] is not None else None
    p = br.principled(tm) if tm else None
    saved = tuple(p.inputs["Base Color"].default_value) if p else None
    if p:
        p.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    try:
        for key, kind in (("color", "Base Color"), ("rough", "Roughness"), ("metal", "Metallic"), ("normal", "NORMAL")):
            br.bake_pass(t["obj"], [t["src"]], imgs[key], kind, CAGE)
    finally:
        if p:
            p.inputs["Base Color"].default_value = saved
ao = br.new_image("BAKE_pile_ao", SHEET, True, True)
br.bake_ao(objs, ao)
for img in (*imgs.values(), ao):
    br.dilate(img, br.DILATE_PX)
orm = br.new_image("BAKE_pile_orm", SHEET, False, True)
n = SHEET * SHEET
orm.pixels.foreach_set(np.stack([br.channel(ao)[:, 0], br.channel(imgs["rough"])[:, 0],
                                 br.channel(imgs["metal"])[:, 0], np.ones(n, np.float32)], 1).ravel())
base = "pile_main"
br.save(imgs["color"], os.path.join(br.OUT, f"{base}_color.png"))
br.save(imgs["normal"], os.path.join(br.OUT, f"{base}_normal.png"))
br.save(orm, os.path.join(br.OUT, f"{base}_orm.png"))
for img in (*imgs.values(), ao, orm):
    bpy.data.images.remove(img)
mat = br.sheet_material(base, True)
for o in objs:
    br.assign_sheet(o, mat)
br.teardown()
log("PILE baked")

# ---- pile.glb: the 14 types at the origin, named by type
os.makedirs(RAW, exist_ok=True)
scratch = bpy.data.scenes.new("EXP_pile")
win = bpy.context.window_manager.windows[0]  # the exporter needs the scratch scene shown (export_glb.py)
home = win.scene
win.scene = scratch
copies = []
for tname, t in types.items():
    c = t["obj"].copy()
    c.data = t["obj"].data.copy()
    c.name = tname
    c.matrix_world = Matrix.Identity(4)
    for layer in [l for l in c.data.uv_layers if l.name != "UV_atlas"]:
        c.data.uv_layers.remove(layer)
    c["pf_pile_type"], c["pf_tint_slot"] = tname, t["tint"] if t["tint"] is not None else -1
    scratch.collection.objects.link(c)
    copies.append(c)
path = os.path.join(RAW, "pile.glb")
vl = scratch.view_layers[0]
vl.update()
for c in copies:
    c.select_set(True, view_layer=vl)
vl.objects.active = copies[0]
with bpy.context.temp_override(window=win, selected_objects=copies, active_object=copies[0]):
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_extras=True,
                              export_cameras=False, export_lights=False, export_yup=True, export_apply=True,
                              export_texcoords=True, export_normals=True, export_materials="EXPORT",
                              export_vertex_color="ACTIVE", export_all_vertex_colors=False,
                              export_image_format="AUTO", export_animations=False)
for c in copies:
    me = c.data
    bpy.data.objects.remove(c)
    bpy.data.meshes.remove(me)
win.scene = home
bpy.data.scenes.remove(scratch)

# ---- pile-instances.json
by_data = {t["data"]: k for k, t in types.items()}
out = []
for o in pieces:
    tname = by_data[o.data.name]
    t = types[tname]
    loc, rot, scl = o.matrix_world.decompose()
    tint = base_color(o.material_slots[t["tint"]].material) if t["tint"] is not None else [1.0, 1.0, 1.0]
    out.append(dict(type=tname, p=gl(loc), q=gl_quat(rot), s=[round(scl.x, 4), round(scl.z, 4), round(scl.y, 4)],
                    tint=[round(c, 4) for c in tint]))
colliders = {}
for tname, t in types.items():
    kind, material, density = PHYS[tname]
    vs = [v.co for v in t["src"].data.vertices]
    lo = Vector([min(v[i] for v in vs) for i in range(3)])
    hi = Vector([max(v[i] for v in vs) for i in range(3)])
    size = hi - lo
    centre = (lo + hi) / 2
    vol = size.x * size.y * size.z * (0.52 if kind == "ball" else 0.78 if kind in ("capsule", "cylinder") else 1.0)
    colliders[tname] = dict(collider=kind, material=material, centre=gl(centre),
                            half_extents=[round(size.x / 2, 5), round(size.z / 2, 5), round(size.y / 2, 5)],
                            mass_g=round(vol * 1e6 * density, 2))
json.dump(dict(note="glTF space (+Y up), metres. tint is linear RGB for the faces marked in COLOR_0. "
                    "Colliders are in each type's own space; physics numbers are drafts (#36).",
               count=len(out), types=colliders, pieces=out),
          open(os.path.join(RAW, "pile-instances.json"), "w"), separators=(",", ":"))
log(f"EXPORTED pile: {len(types)} types, {len(out)} pieces, {os.path.getsize(path) // 1024} KB raw")
if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    log("SAVED", bpy.data.filepath)
