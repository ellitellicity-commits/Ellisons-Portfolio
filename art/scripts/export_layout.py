"""Writes src/generated/house2d-layout.json for the 2D house (ASSETS.md, "Render passes for the
2D art"; Step 3, #41). Run headless after render_2d.py and scripts/compose-house2d.ts:

  /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D --python art/scripts/export_layout.py

Everything is projected through CAM_house2d_<artboard> and given as fractions of the artboard
(0 to 1, top-left origin), so the page can scale the stage freely:

- layers: per mood, each composed layer and mask (rect, z-order far to near, group, state, file),
  from art/exports/house2d/<artboard>/<mood>/layers.json
- quads: the wall sign board and the welcome note (four corners each), where the DOM text sits
- pivots: the toy box lid hinge and the mailbox flap hinge (points on screen)
- labels: where each hover label anchors (top centre of the object's projected bounds)
- pads: each toy's landing pad (its rest position on the rug) and the toy box mouth
- engine_path: the bridge engine's path, from the curve bridge__engine_path
- folder_tabs: the repo name printed on each hanging folder's tab

  ... --python art/scripts/export_layout.py -- --view phone [--new tv__rest,photo_frame__rest]

That camera was moved (the phone's, owner, 2026-12-25): only its artboard is worked out again and put into the committed
layout, which keeps what it has beside it (close-ups, outlines) and leaves out what it left out (#82).
"""
import json
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

REPO = "/Users/eldigardonaz/Portfolio-Forge"
sc = bpy.data.scenes["House2D"]
OUT = f"{REPO}/src/generated/house2d-layout.json"

LABEL_TARGETS = {
    "toybox": "toybox", "nameplate": "nameplate", "mailbox": "mailbox", "folder_box": "folder_box",
    "trophy_1_cup": "trophy_1_cup", "trophy_2_bolt": "trophy_2_bolt", "trophy_3_plaque": "trophy_3_plaque",
    "trophy_4_medal": "trophy_4_medal", "papers_education": "papers_education",
    "papers_interests": "papers_interests", "desk_laptop": "desk_laptop", "bridge": "bridge",
    "block_golazo26": "block_golazo26", "block_vault": "block_vault",
    "block_floodnet-jamaica": "block_floodnet-jamaica", "block_pomodorocritter": "block_pomodorocritter",
    "flask_paper": "flask_paper", "flask_ra": "flask_ra", "controller": "controller",
    "photo_prints": "photo_prints",
}
TOYS = ["block_golazo26", "block_vault", "block_floodnet-jamaica", "block_pomodorocritter",
        "flask_paper", "flask_ra", "controller", "photo_prints"]


def r4(v):
    return round(v, 4)


def proj(cam, w):
    p = world_to_camera_view(sc, cam, Vector(w))
    return [r4(p.x), r4(1 - p.y)]


def world_bounds(name):
    o = bpy.data.objects[name]
    pts = []
    for x in [o, *o.children_recursive]:
        if x.type in {"MESH", "CURVE", "FONT"} and not x.hide_render and x.name in sc.objects:
            pts += [x.matrix_world @ Vector(c) for c in x.bound_box]
    return pts


def screen_bounds(cam, name):
    ps = [world_to_camera_view(sc, cam, w) for w in world_bounds(name)]
    xs, ys = [p.x for p in ps], [1 - p.y for p in ps]
    return [r4(min(xs)), r4(min(ys)), r4(max(xs)), r4(max(ys))]


def face_quad(cam, name):
    """The four corners of the object's largest face, front-facing order (tl, tr, br, bl)."""
    o = bpy.data.objects[name]
    me = o.data
    f = max(me.polygons, key=lambda p: p.area)
    pts = [o.matrix_world @ me.vertices[i].co for i in f.vertices]
    if len(pts) > 4:   # bevelled board: use the face's bounding corners in its own plane
        c = sum(pts, Vector()) / len(pts)
        n = (o.matrix_world.to_3x3() @ f.normal).normalized()
        up = Vector((0, 0, 1))
        right = up.cross(n).normalized() if abs(n.dot(up)) < 0.9 else Vector((1, 0, 0))
        up = n.cross(right).normalized()
        us = [(p - c).dot(right) for p in pts]
        vs = [(p - c).dot(up) for p in pts]
        pts = [c + right * min(us) + up * max(vs), c + right * max(us) + up * max(vs),
               c + right * max(us) + up * min(vs), c + right * min(us) + up * min(vs)]
    sp = [proj(cam, p) for p in pts]
    sp.sort(key=lambda q: q[1])
    top, bottom = sorted(sp[:2]), sorted(sp[2:])
    return [top[0], top[1], bottom[1], bottom[0]]


def hinge(cam, name):
    o = bpy.data.objects[name]
    return proj(cam, o.matrix_world.translation)


argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
VIEW = argv[argv.index("--view") + 1] if "--view" in argv else None
NEW = argv[argv.index("--new") + 1].split(",") if "--new" in argv else []
layout = {"generated_by": "art/scripts/export_layout.py", "artboards": {}}
for artboard in (VIEW,) if VIEW else ("desktop", "phone"):
    cam = bpy.data.objects[f"CAM_house2d_{artboard}"]
    sc.camera = cam
    w, h = (int(v) for v in cam["render_size"])
    sc.render.resolution_x, sc.render.resolution_y = w, h
    ab = {"size": [w, h], "layers": {}}
    for mood in ("lamplit", "daylight"):
        p = f"{REPO}/art/exports/house2d/{artboard}/{mood}/layers.json"
        if not os.path.exists(p):
            continue
        L = json.load(open(p))["layers"]
        # far to near by camera depth, except that the engine rides on the bridge and is never under
        # it: the bridge is one layer with one depth for its whole length, so the far end of the ride
        # (and the parked engine) sorted beneath it and the track was painted over the engine (#50)
        def depth(k):
            d = L[k]["depth"]
            if L[k]["group"] == "engine" and "bridge__rest" in L:
                d = min(d, L["bridge__rest"]["depth"] - 1e-4)
            # the two paper stacks lie side by side on the desk, so their mean depths say little (the
            # printed lines on the Interests sheet tipped it, 2026-12-12): Education stays in front,
            # as it always was, so its button keeps its middle
            if L[k]["group"] == "papers_education" and "papers_interests__rest" in L:
                d = min(d, L["papers_interests__rest"]["depth"] - 1e-4)
            return d
        order = sorted(L, key=lambda k: -depth(k))
        ab["layers"][mood] = {
            k: {"rect": [r4(L[k]["rect"][0] / w), r4(L[k]["rect"][1] / h), r4(L[k]["rect"][2] / w), r4(L[k]["rect"][3] / h)],
                "z": order.index(k), "group": L[k]["group"], "state": L[k]["state"],
                "kind": L[k].get("kind", "mask" if k.startswith("mask__") else "layer"),
                **({"cov": 1} if L[k].get("cov") else {}),  # src/house/layout.ts derives the paths
                **({"hit": [r4(L[k]["hit"][0] / w), r4(L[k]["hit"][1] / h), r4(L[k]["hit"][2] / w), r4(L[k]["hit"][3] / h)]} if L[k].get("hit") else {})}
            for k in L}
    ab["quads"] = {"wall_sign": face_quad(cam, "wall_sign__board"),
                   "welcome_note": face_quad(cam, "wall_sign__welcome_note")}
    ab["pivots"] = {"toybox_lid": hinge(cam, "toybox__lid"), "mailbox_flap": hinge(cam, "mailbox__flap"),
                    "mailbox_flag": hinge(cam, "mailbox__flag")}
    ab["labels"] = {}
    for k, target in LABEL_TARGETS.items():
        b = screen_bounds(cam, target)
        ab["labels"][k] = [r4((b[0] + b[2]) / 2), b[1]]
    ab["pads"] = {t: proj(cam, bpy.data.objects[t].matrix_world.translation) for t in TOYS}
    rim = world_bounds("toybox")
    top = max(p.z for p in rim)
    cx = sum(p.x for p in rim) / len(rim)
    cy = sum(p.y for p in rim) / len(rim)
    ab["pads"]["toybox_mouth"] = proj(cam, (cx, cy, top))
    curve = bpy.data.objects["bridge__engine_path"]
    pts = [curve.matrix_world @ Vector(pt.co[:3]) for s in curve.data.splines for pt in (s.points if len(s.points) else s.bezier_points)]
    # the oval loop (#76) has 241 spline points: every fourth (about 4 cm of track apart) still traces it on screen, and the
    # house JS budget counts the layout (its last point, which repeats the first, is always kept)
    pts = pts[::4] + ([pts[-1]] if (len(pts) - 1) % 4 else [])
    ab["engine_path"] = [proj(cam, p) for p in pts]
    layout["artboards"][artboard] = ab

if VIEW:
    path = OUT.replace(".json", f"-{VIEW}.json")
    was, now = json.load(open(path)), layout["artboards"][VIEW]
    for mood, had in was["layers"].items():
        fresh = now["layers"][mood]
        kept = {k: {f: fresh[k][f] for f in had[k] if f in fresh[k]} for k in had if k in fresh}
        kept.update({k: {f: fresh[k][f] for f in ("rect", "z", "cov")} for k in NEW})
        kept.update({k: had[k] for k in had if k not in fresh})  # (the desk: scripts/hit-shapes.ts --desk)
        was["layers"][mood] = kept
    for k in ("quads", "pivots", "labels", "pads", "engine_path"):
        was[k] = now[k]
    json.dump(was, open(path, "w"), separators=(",", ":"), ensure_ascii=False)
    print("wrote", path, {m: len(v) for m, v in was["layers"].items()})
    raise SystemExit

# The repo names printed on the folder tabs in the renders: the house names each folder by what
# the visitor sees, and the build warns when the GitHub order has moved on (re-print and re-render).
layout["folder_tabs"] = {}
for o in bpy.data.objects["folder_box"].children_recursive:
    if o.name.endswith("__tab") and "tab_text" in o:
        layout["folder_tabs"][o.name.removesuffix("__tab")] = o["tab_text"]

os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(layout, open(OUT, "w"), separators=(",", ":"))  # the whole layout: the build reads folder_tabs
# What the house loads: one artboard each, so a phone never downloads the desktop layout (and back)
for name, ab in layout["artboards"].items():
    json.dump(ab, open(OUT.replace(".json", f"-{name}.json"), "w"), separators=(",", ":"))
print("wrote", OUT, {k: len(v["layers"]) for k, v in layout["artboards"].items()})
