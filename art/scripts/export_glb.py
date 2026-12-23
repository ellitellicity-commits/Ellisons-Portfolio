"""
Step 4 (#44), checkpoint 5: export the 3D room, one raw GLB per group (ASSETS.md, Export settings).

Reads scene Room3D (build_realtime.py, bake_realtime.py, bake_lightmaps.py, build_colliders.py) and
writes art/exports/room3d/raw/<group>.glb (gitignored); scripts/optimize-glb.ts compresses them into
public/art/room3d/. Nothing in the .blend changes: parts are built on copies in a scratch scene.

Each group becomes a few *parts*, one mesh each: whatever never moves on its own is merged, and
every piece that moves by itself in DESIGN.md's motion list (owner, 2026-12-10) stays separate,
with its origin on its own pivot (the lid on its hinge, a folder on its hook, a dial on its axle).
A part sits under the part that carries it (the nameplate under the lid, the stickers under the
laptop lid, a dial under its block), so moving one moves the other.

Per node, glTF extras:   pf_part (name), pf_group, pf_moves (true when it moves by itself),
                         pf_clickable, plus the source's own properties (pf_id, section, repo, ...)
Colliders (COL_*):       collider, material, body, sizes, friction, restitution, mass_g, soft
Landing pads (PAD_*):    empties at each spilled toy's resting place (the 2D house's landing poses)
Label anchors (LBL_*):   empties just above each clickable part, where its hover label points
UV maps:                 TEXCOORD_0 = UV_atlas (the baked sheet), TEXCOORD_1 = UV_lightmap
Animation:               the toy box lid and stays' NLA clips, toybox_open and toybox_hover
Also writes:             engine-path.json (the bridge engine's route, 96 points with tangents)

Run headless:
  Blender -b scene.blend --scene Room --python art/scripts/export_glb.py -- [--only toybox,bridge]
"""
import json
import os
import re
import sys

import bpy
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


ONLY = set(filter(None, (arg("--only") or "").split(",")))
REPO = os.path.dirname(bpy.data.filepath)
RAW = os.path.join(REPO, "art", "exports", "room3d", "raw")

# Parts per group: (part name, pattern on the source object's name). First match wins; "{0}" is
# the pattern's first group, so one rule can make one part per sticker, folder or print.
# Whatever matches nothing joins the group's fixed part.
PARTS = {
    "room-shell": [
        ("door", r"^door($|__(?!jambs|casing))"),  # swings wider as the engine passes
    ],
    "furniture": [
        ("curtains", r"^curtains__panel"),         # move in a draft
        ("desk_chair", r"^desk_chair"),            # turns slightly, rarely
        ("plant", r"^plant($|__)"),                # leaves shiver when a toy lands nearby
    ],
    "extras": [
        ("welcome_note", r"^wall_sign__welcome_note"),            # flutters on its pin
        ("wall_sign", r"^wall_sign"),                             # swings once on arrival
        ("trophy_shelf", r"^trophy_shelf(__board)?$"),            # dips as a trophy lifts
        ("trophy_2_bolt__bolt", r"^trophy_2_bolt__(bolt|enamel|sparks)$"),  # rocks on its block
        ("trophy_4_medal__medal", r"^trophy_4_medal__(medal|field|thunderbird|thunderbird_details|ribbon)$"),  # swings
        ("{0}", r"^(trophy_\d_[a-z]+)"),                          # each trophy lifts and turns
        ("papers_education__sheets", r"^papers_education__sheets$"),  # the top sheet slides
        ("{0}", r"^(papers_interests__sheet_\d)$"),               # the five sheets fan out
        ("{0}", r"^(papers_(education|interests))"),
        ("{0}", r"^(desk_laptop__sticker_[a-z0-9-]+?)$"),         # each sticker peels
        ("desk_laptop__lid", r"^desk_laptop__(lid|label)"),       # opens
        ("desk_laptop", r"^desk_laptop"),                         # turns 10 degrees
    ],
    "toybox": [
        ("toybox__nameplate", r"^nameplate"),                     # glints; rides the lid
        ("toybox__lid", r"^toybox__(lid|stay_[LR]_lidplate)$"),   # opens (clip)
        ("{0}", r"^(toybox__stay_[LR]_arm_(upper|lower))$"),      # fold with the lid (clip)
        ("toybox", r"^toybox"),                                   # jolts, hops
    ],
    "folderbox": [
        ("{0}", r"^(folder_\d\d(_runonrise)?)($|__)"),           # each folder lifts, ripples, tilts
        ("folder_box", r"^folder_box"),
    ],
    "mailbox": [
        ("mailbox__flap", r"^mailbox__flap"),                     # opens
        ("mailbox__flag", r"^mailbox__flag$"),                    # raises, wobbles
        ("mailbox__letter", r"^mailbox__letter$"),                # slides up, folds in
        ("mailbox__eyes", r"^mailbox__eyes$"),                    # blink
        ("mailbox__smile", r"^mailbox__smile$"),                  # smiles wider
        ("mailbox", r"^mailbox"),
    ],
    "bridge": [
        ("bridge__engine_wheels", r"^bridge__engine_(wheels|hubs)$"),  # turn
        ("bridge__engine", r"^bridge__engine(?!_path)"),               # rolls its lap, rocks
        ("bridge__flag", r"^bridge__flag$"),                           # swings as one piece
        ("bridge", r"^bridge(?!__engine_path)"),
    ],
    "toy-blocks": [
        ("block_golazo26__ball", r"^block_golazo26__inlay_(ball|pent_\d)$"),         # spins
        ("block_vault__dial", r"^block_vault__inlay_dial$"),                         # spins
        ("block_vault__door", r"^block_vault__inlay_(door|hinge_\d)$"),              # swings a crack
        ("{0}", r"^(block_floodnet-jamaica__wave_(?:back|front_low|front|end_a|end_b))(_foam)?$"),  # tide
        ("block_pomodorocritter__dial", r"^block_pomodorocritter__inlay_(dial|leaf)$"),  # winds
        ("block_pomodorocritter__pointer", r"^block_pomodorocritter__inlay_pointer$"),
        ("{0}", r"^(block_[a-z0-9-]+)"),
    ],
    "toy-flasks": [
        ("{0}__eyes", r"^(flask_[a-z]+)__eyes$"),                 # blink
        ("{0}", r"^(flask_[a-z]+)"),
    ],
    "toy-controller": [
        ("{0}", r"^(controller__stick_[LR])$"),                   # lean toward the pointer
        ("{0}", r"^(controller__button_[a-z]+)$"),                # press in
        ("controller__light", r"^controller__light$"),            # the status light, lit on hover
        ("controller", r"^controller"),
    ],
    "toy-prints": [
        ("{0}", r"^(photo_prints__print_[a-z0-9-]+)$"),           # fly to the gallery, fan
        ("photo_prints", r"^photo_prints"),
    ],
}
FIXED = {"room-shell": "room_shell", "furniture": "furniture", "extras": "extras"}
CLICKABLE = re.compile(r"^(toybox$|toybox__nameplate$|block_[a-z0-9-]+$|flask_[a-z]+$|controller$|photo_prints|"
                       r"mailbox$|bridge$|bridge__engine$|folder_box$|folder_\d\d|trophy_\d_[a-z]+$|"
                       r"papers_(education|interests)$|desk_laptop$|desk_laptop__sticker_)")
TOYS = ("toy-blocks", "toy-flasks", "toy-controller", "toy-prints")
KEEP_PROPS = re.compile(r"^(pf_|section|repo|project|label|item|interest|category|brand|dom_text)")


def log(*a):
    print(*a, flush=True)


def world(o):
    """World matrix from the parent chain. Room3D is not the active scene in a headless run, so its
    objects' stored matrix_world is never updated (parented parts read as sitting at the origin)."""
    return world(o.parent) @ o.matrix_parent_inverse @ o.matrix_basis if o.parent else o.matrix_basis.copy()


def depth(o):
    d = 0
    while o.parent:
        o, d = o.parent, d + 1
    return d


def part_of(group, src_name):
    for name, pattern in PARTS.get(group, []):
        m = re.search(pattern, src_name)
        if m:
            return name.replace("{0}", m.group(1)) if "{0}" in name else name
    return FIXED.get(group, group.replace("-", "_"))


def flatten_mixed_colours(objs):
    """The materials a part keeps as its own (smoked plastic, glass: bake_realtime.keeps_own_material)
    go out as they are, and the glTF exporter reads a Base Color fed by a Mix node as white: the
    controller's smoked shell came out a white see-through shell (2026-12-16). For the export only,
    such a Base Color takes the Mix's two colours, weighted as a face turned toward the camera shows
    them (65% A), and the link is restored after (returned: what to restore)."""
    out, seen = [], set()
    for o in objs:
        for m in (getattr(o.data, "materials", None) or []):
            if not m or not m.node_tree or m.name in seen:
                continue
            seen.add(m.name)
            p = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            sock = p.inputs["Base Color"] if p else None
            if not sock or not sock.is_linked:
                continue
            src = sock.links[0].from_node
            if src.type != "MIX" or getattr(src, "data_type", "") != "RGBA":
                continue
            a, b = src.inputs["A"], src.inputs["B"]
            if a.is_linked or b.is_linked:
                continue
            link_from = sock.links[0].from_socket
            out.append((link_from, sock, tuple(sock.default_value)))
            sock.default_value = [0.65 * x + 0.35 * y for x, y in zip(a.default_value, b.default_value)]
            m.node_tree.links.remove(sock.links[0])
            log(f"  {m.name}: Base Color from its Mix, flattened for the export")
    return out


def export_group(group):
    col = bpy.data.collections[f"RT_{group}"]
    scratch = bpy.data.scenes.new(f"EXP_{group}")
    # the scratch scene must be the window's scene: the glTF exporter switches to it and evaluates
    # its depsgraph, which crashes Blender if the parts were joined while another scene was shown
    win = bpy.context.window_manager.windows[0]
    home = win.scene
    win.scene = scratch
    out_col = scratch.collection
    members = {}
    for o in col.all_objects:
        src = o.get("rt_source", o.name)
        if o.type == "CURVE":
            continue
        members.setdefault(part_of(group, src), []).append(o)

    # ---- one mesh per part, origin on its anchor (the shallowest member: the hinge or pivot)
    parts, anchor_of = {}, {}
    for name, objs in members.items():
        anchor = min(objs, key=lambda o: (depth(o), o.type != "EMPTY", o.name))
        anchor_of[name] = anchor
        meshes = [o for o in objs if o.type == "MESH" and len(o.data.polygons)]
        me = bpy.data.meshes.new(name)
        part = bpy.data.objects.new(name, me)
        out_col.objects.link(part)
        part.matrix_world = world(anchor)
        copies = []
        for o in meshes:
            c = o.copy()
            c.data = o.data.copy()
            c.parent = None
            c.animation_data_clear()
            out_col.objects.link(c)
            c.matrix_world = world(o)
            copies.append(c)
        if copies:
            sel = [part, *copies]
            with bpy.context.temp_override(window=win, active_object=part, object=part,
                                           selected_objects=sel, selected_editable_objects=sel):
                bpy.ops.object.join()
        # UV maps: the sheet first, the lightmap second, nothing else
        uvs = part.data.uv_layers
        for layer in [l for l in uvs if l.name not in ("UV_atlas", "UV_lightmap")]:
            uvs.remove(layer)
        for k in anchor.keys():
            if KEEP_PROPS.search(k):
                part[k] = anchor[k]
        part["pf_part"], part["pf_group"] = name, group
        part["pf_moves"] = name not in FIXED.values() and name != group.replace("-", "_")
        part["pf_clickable"] = bool(CLICKABLE.search(name))
        if anchor.animation_data and anchor.animation_data.nla_tracks:
            ad = part.animation_data_create()
            for t in anchor.animation_data.nla_tracks:
                nt = ad.nla_tracks.new()
                nt.name = t.name
                for s in t.strips:
                    ns = nt.strips.new(s.name, int(s.frame_start), s.action)
                    ns.frame_end = s.frame_end
        parts[name] = part

    # ---- hierarchy: each part under the part that holds its anchor's nearest ancestor
    owner = {o.name: n for n, objs in members.items() for o in objs}
    for name, part in parts.items():
        a, parent = anchor_of[name].parent, None
        while a is not None:
            if owner.get(a.name) not in (None, name):
                parent = parts[owner[a.name]]
                break
            a = a.parent
        if parent:
            pw = part.matrix_world.copy()
            part.parent = parent
            part.matrix_world = pw

    # ---- colliders, landing pads, label anchors
    extra = []
    ccol = bpy.data.collections.get(f"COL_{group}")
    for c in (ccol.objects if ccol else []):
        k = c.copy()
        k.data = c.data.copy()
        out_col.objects.link(k)
        cw = world(c)
        holder = parts.get(owner.get(c.parent.name)) if c.parent else None
        k.parent = holder
        k.matrix_world = cw
        k.data.materials.clear()
        extra.append(k)
    for name, part in parts.items():
        if group in TOYS and part.parent is None:
            pad = bpy.data.objects.new(f"PAD_{name}", None)
            out_col.objects.link(pad)
            pad.matrix_world = part.matrix_world.copy()
            pad["pf_pad_for"] = name
            extra.append(pad)
        if part["pf_clickable"] and len(part.data.vertices):
            pts = [part.matrix_world @ v.co for v in part.data.vertices]
            top = Vector((sum(p.x for p in pts) / len(pts), sum(p.y for p in pts) / len(pts), max(p.z for p in pts) + 0.03))
            lbl = bpy.data.objects.new(f"LBL_{name}", None)
            out_col.objects.link(lbl)
            lbl.location = top
            lbl["pf_label_for"] = name
            extra.append(lbl)

    # ---- export
    os.makedirs(RAW, exist_ok=True)
    path = os.path.join(RAW, f"{group}.glb")
    sel = [*parts.values(), *extra]
    animated = any(p.animation_data for p in parts.values())
    vl = scratch.view_layers[0]
    vl.update()
    for o in vl.objects:  # use_selection reads the view layer's selection, not the override
        o.select_set(o in sel, view_layer=vl)
    vl.objects.active = sel[0]
    flat = flatten_mixed_colours(sel)
    with bpy.context.temp_override(window=win, selected_objects=sel, active_object=sel[0]):
        bpy.ops.export_scene.gltf(
            filepath=path, export_format="GLB", use_selection=True, use_active_scene=True, use_visible=False,
            export_extras=True, export_cameras=False, export_lights=False, export_yup=True,
            export_apply=True, export_texcoords=True, export_normals=True, export_tangents=False,
            export_materials="EXPORT", export_image_format="AUTO",
            export_animations=animated, export_animation_mode="NLA_TRACKS",
            export_draco_mesh_compression_enable=False)
    for link_from, sock, value in flat:  # the scene's materials as they were (the 2D renders use them)
        sock.default_value = value
        sock.id_data.links.new(link_from, sock)
    tris = sum(len(p.data.loop_triangles) or sum(len(f.vertices) - 2 for f in p.data.polygons) for p in parts.values())
    log(f"EXPORTED {group}: {len(parts)} parts, {len(extra)} colliders/pads/labels, {tris} triangles, "
        f"{os.path.getsize(path) // 1024} KB raw -> {path}")
    structure = {n: dict(parent=p.parent.name if p.parent else None, moves=p["pf_moves"], clickable=p["pf_clickable"])
                 for n, p in parts.items()}
    for o in list(out_col.objects):
        me = o.data
        bpy.data.objects.remove(o)
        if me is not None and me.users == 0:
            bpy.data.meshes.remove(me)
    win.scene = home
    bpy.data.scenes.remove(scratch)
    return structure


def export_engine_path():
    curve = bpy.data.objects["bridge__engine_path"]
    dg = bpy.context.evaluated_depsgraph_get()
    me = curve.evaluated_get(dg).to_mesh()
    pts = [curve.matrix_world @ v.co for v in me.vertices]
    curve.evaluated_get(dg).to_mesh_clear()
    # resample evenly by length
    lengths = [0.0]
    for a, b in zip(pts, pts[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    total, n, out, j = lengths[-1], 96, [], 0
    for i in range(n):
        s = total * i / (n - 1)
        while j < len(lengths) - 2 and lengths[j + 1] < s:
            j += 1
        t = (s - lengths[j]) / max(lengths[j + 1] - lengths[j], 1e-9)
        p = pts[j].lerp(pts[j + 1], t)
        d = (pts[j + 1] - pts[j]).normalized()
        out.append(dict(p=[round(p.x, 4), round(p.z, 4), round(-p.y, 4)],      # glTF: +Y up
                        t=[round(d.x, 4), round(d.z, 4), round(-d.y, 4)]))
    path = os.path.join(RAW, "engine-path.json")
    json.dump(dict(length_m=round(total, 4), points=out, note="glTF space (+Y up), metres; "
                   "a closed loop (#76): point 0 is where the engine parks, the last point repeats it, "
                   "clockwise seen from above"), open(path, "w"), indent=1)
    log(f"EXPORTED engine path: {round(total, 3)} m, {n} points -> {path}")


if __name__ == "__main__":
    # RT_pile is export_pile.py's: one prototype per piece type plus pile-instances.json. Exported
    # here it would be merged into one part and overwrite that file.
    groups = [c.name[3:] for c in bpy.data.scenes["Room3D"].collection.children
              if c.name.startswith("RT_") and c.name != "RT_pile"]
    structure = {}
    for g in sorted(groups):
        if ONLY and g not in ONLY:
            continue
        structure[g] = export_group(g)
    if not ONLY or "bridge" in ONLY:
        export_engine_path()
    spath = os.path.join(RAW, "structure.json")
    old = json.load(open(spath)) if os.path.exists(spath) else {}
    old.pop("pile", None)
    old.update(structure)
    json.dump(old, open(spath, "w"), indent=1)
