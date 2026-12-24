"""The art of the blueprint and of the framed photo's view (Step 6, #125): scene.blend is read, never saved.

    Blender -b scene.blend --scene House2D --python art/scripts/render_blueprint.py -- [--only plan|frame]

plan:  the room from straight above, cut just under its picture rail, as an architect draws it. Every line is where the
       scene's own geometry changes (another object, a fold, a step in height), so nothing in it is drawn by hand.
       Writes art/exports/blueprint/plan.png (white lines on clear) and pins.json: where each place is on it, 0 .. 1.
frame: the empty frame and its mat, face on; the page's own photo shows through the opening.
Then scripts/compose-blueprint.ts.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Euler, Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
OUT = f"{REPO}/art/exports/blueprint"
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
only = argv[argv.index("--only") + 1] if "--only" in argv else None
os.makedirs(OUT, exist_ok=True)
D, sc = bpy.data.objects, bpy.data.scenes["House2D"]
assert bpy.context.scene == sc
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = True
r = sc.render
r.engine, sc.cycles.device = "CYCLES", "GPU"
r.use_border = r.use_crop_to_border = False
r.resolution_percentage, r.film_transparent = 100, True
kin = lambda n: {n, *(c.name for c in D[n].children_recursive)}


def camera(at, turn, wide, tall, px, near=0.01):
    cd = bpy.data.cameras.new("BP")
    cam = bpy.data.objects.new("BP", cd)
    sc.collection.objects.link(cam)
    cd.type, cd.sensor_fit = "ORTHO", "HORIZONTAL" if wide >= tall else "VERTICAL"
    cd.ortho_scale, cd.clip_start, cd.clip_end = max(wide, tall), near, 20
    cam.location, cam.rotation_euler = at, turn
    sc.camera = cam
    r.resolution_x, r.resolution_y = px, round(px * tall / wide)


def plan():
    X0, X1, Y0, Y1, CUT, PX = -0.22, 3.36, -0.16, 3.80, 1.72, 2600
    camera(((X0 + X1) / 2, (Y0 + Y1) / 2, 10), (0, 0, 0), X1 - X0, Y1 - Y0, PX, 10 - CUT)
    # what a plan leaves out: the lights, the scattered pile, the boards and the blankets' weave, and the outside
    skip = ("OUTSIDE", "LIGHT", "CUT_", "LOADING", "PREVIEW", "pile", "PILE", "room_enclosure__ceiling", "ceiling")
    pile = {o.name for c in ("GLB_pile", "PILE_library", "STICKER_library", "CUT_openings", "CUT_rail", "ROOM_outside", "LIGHT_blockers") if c in bpy.data.collections for o in bpy.data.collections[c].all_objects}
    for o in sc.objects:
        if o.name in pile or o.name.startswith(skip) or "floor" in o.name or "beadboard" in o.name:
            o.hide_render = True
    m = bpy.data.materials.new("BP_ids")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    em, out, info, geo, comb = (nt.nodes.new(f"ShaderNode{k}") for k in ("Emission", "OutputMaterial", "ObjectInfo", "NewGeometry", "CombineXYZ"))
    split = nt.nodes.new("ShaderNodeSeparateXYZ")
    which = nt.nodes.new("ShaderNodeMath")
    nt.links.new(em.outputs[0], out.inputs[0])
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "OPEN_EXR", "RGBA", "32"
    sc.view_settings.view_transform = "Raw"
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 1, False, 0
    sc.cycles.filter_width = 0.01
    sc.view_layers[0].material_override = m
    sc.world = None

    def shot(name, a, b, c):
        for i, s in enumerate((a, b, c)):
            for l in list(comb.inputs[i].links):
                nt.links.remove(l)
            nt.links.new(s, comb.inputs[i])
        nt.links.new(comb.outputs[0], em.inputs["Color"])
        r.filepath = f"{OUT}/{name}.exr"
        bpy.ops.render.render(write_still=True, scene=sc.name)
        img = bpy.data.images.load(r.filepath)
        img.colorspace_settings.name = "Non-Color"
        w, h = img.size
        px = np.empty(w * h * 4, np.float32)
        img.pixels.foreach_get(px)
        os.remove(r.filepath)
        return px.reshape(h, w, 4)[::-1]
    nt.links.new(geo.outputs["Normal"], split.inputs[0])
    n = shot("n", split.outputs[0], split.outputs[1], split.outputs[2])
    nt.links.new(geo.outputs["Position"], split.inputs[0])
    p = shot("p", info.outputs["Random"], split.outputs[2], split.outputs[2])
    rand, z, on = p[..., 0], p[..., 1], p[..., 3] > 0.5
    z = np.where(on, z, -1)
    line = np.zeros(z.shape, np.float32)
    for ax in (0, 1):
        for step, k in ((1, 1.0), (2, 0.9)):
            a, b = [np.roll(v, step, ax) for v in (rand, z)]
            na = np.roll(n[..., :3], step, ax)
            other = (np.abs(a - rand) > 1e-5) & (np.abs(b - z) > 0.004)
            tall = np.abs(b - z) > 0.02
            fold = ((na * n[..., :3]).sum(-1) < 0.55) & (np.abs(b - z) > 0.0015)
            line = np.maximum(line, k * np.where(other | tall, 1.0, np.where(fold, 0.5, 0)))
    assert 0.01 < line.mean() < 0.4, f"the drawing is empty or a blot: {line.mean()}"
    img = bpy.data.images.new("plan", z.shape[1], z.shape[0], alpha=True)
    out_px = np.ones((*z.shape, 4), np.float32)
    out_px[..., 3] = line
    img.pixels.foreach_set(out_px[::-1].ravel())
    img.filepath_raw, img.file_format = f"{OUT}/plan.png", "PNG"
    img.save()

    def mid(name, above=False):
        """Its middle on the drawing; `above`: a small thing, its number just over it."""
        pts = [D[c].matrix_world @ Vector(b) for c in kin(name) if D[c].type == "MESH" and not D[c].hide_render and "COL_" not in c for b in D[c].bound_box]
        lo, hi = [min(v[i] for v in pts) for i in (0, 1)], [max(v[i] for v in pts) for i in (0, 1)]
        return [round(((lo[0] + hi[0]) / 2 - X0) / (X1 - X0), 4), round(1 - ((hi[1] + 0.05 if above else (lo[1] + hi[1]) / 2) - Y0) / (Y1 - Y0), 4)]
    pins = {"experience": mid("folder_00_runonrise"), "projects": mid("block_golazo26", True), "research": mid("flask_paper", True), "hackathons": mid("controller", True),
            "achievements": mid("trophy_shelf"), "skills": mid("desk_laptop"), "education": mid("papers_education__folder"), "interests": mid("papers_interests__folder"),
            "github": mid("folder_box", True), "beginning": mid("photo_frame"), "photos": mid("photo_prints", True), "contact": mid("mailbox", True), "linkedin": mid("bridge"),
            "blueprint": mid("door_folder")}
    json.dump({"size": [r.resolution_x, r.resolution_y], "pins": pins}, open(f"{OUT}/pins.json", "w"), indent=1)
    print("PLAN DONE", pins, flush=True)


def frame():
    root = D["photo_frame"]
    was = {o: o.hide_render for o in sc.objects}
    own = {n for n in kin("photo_frame") if not any(k in n for k in ("plaque", "__photo"))}
    for o in sc.objects:
        if o.type not in {"LIGHT"}:
            o.hide_render = o.name not in own
        else:
            o.hide_render = True
    p = next(n for n in bpy.data.materials["MAT_keep_frame"].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (0.004, 0.004, 0.005, 1)  # (so close to its lamp it would turn grey)
    # a lamp up on the left and a soft room round it: the bar's bevel and the cut of the mat catch it
    world = bpy.data.worlds.new("BP_world")
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = (1, 0.97, 0.93, 1), 0.75
    sc.world = world
    c, front = root.matrix_world.translation, root.matrix_world.to_3x3() @ Vector((0, -1, 0))
    right = root.matrix_world.to_3x3() @ Vector((1, 0, 0))
    ld = bpy.data.lights.new("BP_key", "AREA")
    ld.energy, ld.size = 14, 0.5
    key = bpy.data.objects.new("BP_key", ld)
    sc.collection.objects.link(key)
    key.location = c + front * 0.9 - right * 0.8 + Vector((0, 0, 0.9))
    key.rotation_euler = (c - key.location).to_track_quat("-Z", "Y").to_euler()
    W, H = 0.5 + 0.1 + 0.032, 0.375 + 0.1 + 0.032
    camera(c + front * 2, front.to_track_quat("Z", "Y").to_euler(), W, H, 1600)
    sc.view_settings.view_transform, sc.view_settings.exposure = "Standard", 0
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 256, True, 6
    sc.cycles.filter_width = 1.5
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = "PNG", "RGBA", "8"
    r.filepath = f"{OUT}/frame.png"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    for o, h in was.items():
        o.hide_render = h
    print("FRAME DONE", flush=True)


if only != "plan":
    frame()
if only != "frame":
    plan()
