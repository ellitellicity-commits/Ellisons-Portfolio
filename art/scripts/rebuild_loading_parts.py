"""Rebuilds parts of the Loading scene in place, from art/scripts/build_loading.py's own functions.

  exec(open("art/scripts/rebuild_loading_parts.py").read())   # in Blender, with PARTS set
  PARTS = {"signpost", "lawn"}                                  # default: signpost, petal and lawn

build_loading.py builds the whole scene from scratch, which removes and recreates every LOADING_
collection; the House2D outside view (build_outside_view.py) links some of them, so a full rebuild
would break the view through the door. This runs only the named builders, inside the existing
collections and with the existing materials, so everything else stays exactly as it is:

- signpost: empties LOADING_signpost and runs build_signpost() (owner, 2026-12-13: beside the path;
  then the original street sign back, with Blender letters)
- petal: replaces the static field of petals in LOADING_petals_air with the one falling petal that
  render_loading.py turns into a tumble sprite sheet (owner, 2026-12-13: petals fall to the grass)
- lamps: (re)builds the street lamps in LOADING_lamps (owner, 2026-12-14: night lights on the street)
- lawn: writes the island's "lawn" attribute and re-scatters the grass on it, out to the shore on both
  sides (owner, 2026-12-13: grass patches on the side were not covered)
"""
import ast

import bpy

REPO = "/Users/eldigardonaz/Portfolio-Forge"
SRC = f"{REPO}/art/scripts/build_loading.py"
PARTS = globals().get("PARTS") or {"signpost", "petal", "lawn"}
SKIP = {"C", "M", "LIB", "LIB_GRASS", "LIB_PETAL"}      # these create collections and materials

tree = ast.parse(open(SRC).read())
DEFS = {n.name for n in tree.body if isinstance(n, ast.FunctionDef)}


def builds(node):
    """True if the statement calls one of the script's own functions (it would build something)."""
    return any(isinstance(c, ast.Call) and isinstance(c.func, ast.Name) and c.func.id in DEFS for c in ast.walk(node))


keep = []
for node in tree.body:
    if isinstance(node, (ast.Import, ast.ImportFrom, ast.FunctionDef)):
        keep.append(node)
    elif (isinstance(node, ast.Assign) and all(isinstance(t, ast.Name) and t.id not in SKIP for t in node.targets)
          and not builds(node)):
        keep.append(node)
ns = {"__name__": "build_loading_parts"}
exec(compile(ast.Module(body=keep, type_ignores=[]), SRC, "exec"), ns)

ns["C"] = {c.name[len("LOADING_"):]: c for c in bpy.data.collections if c.name.startswith("LOADING_")}
MATS = {"pole": "MAT_ld_sign_pole", "sign_green": "MAT_ld_sign_green", "sign_panel": "MAT_ld_sign_panel",
        "sign_arrow": "MAT_ld_sign_arrow", "sign_border": "MAT_ld_sign_border", "petal": "MAT_ld_fallen_petal"}
ns["M"] = {k: bpy.data.materials[v] for k, v in MATS.items()}
ns["LIB_PETAL"] = bpy.data.collections["LOADING_library_petal"]
ns["LIB_GRASS"] = bpy.data.collections["LOADING_library_grass"]


def empty(coll):
    """Removes the collection's objects and the meshes and curves only they used, in one batch
    (Blender 5 leaves Python's handles stale after each single remove)."""
    obs = list(coll.objects)
    datas = [o.data for o in obs if o.type in ("MESH", "FONT") and o.data.users == 1]
    bpy.data.batch_remove(obs + datas)


if "signpost" in PARTS:
    empty(ns["C"]["signpost"])
    ns["build_signpost"]()
    print("rebuilt the signpost at y", ns["SIGN_Y"])
if "lamps" in PARTS:
    # the street lamps (owner, 2026-12-14): their own collection, drawn with the path layer
    if "lamps" not in ns["C"]:
        c = bpy.data.collections.new("LOADING_lamps")
        bpy.data.scenes["Loading"].collection.children.link(c)
        ns["C"]["lamps"] = c
    empty(ns["C"]["lamps"])
    bpy.data.batch_remove([m for m in bpy.data.meshes if m.name.startswith("loading_lamp__") and m.users == 0])
    print("built", ns["build_street_lamps"](), "street lamps")
if "petal" in PARTS:
    empty(ns["C"]["petals_air"])
    bpy.data.batch_remove([g for g in bpy.data.node_groups if g.name == "GN_loading_petals_air"])
    ns["build_falling_petal"]()
    print("rebuilt the falling petal")
if "lawn" in PARTS:
    island = bpy.data.objects["loading__island"]
    me = island.data
    lawn = me.attributes.get("lawn") or me.attributes.new("lawn", "FLOAT", "POINT")
    path = me.attributes["path"]
    for v in me.vertices:
        lawn.data[v.index].value = ns["lawn_at"](v.co.x, v.co.y, v.co.z, path.data[v.index].color[0])
    for name, coll, y0, y1, dens, seed in (("grass_foreground", "foreground", -1.0, 9.0, 420.0, 11),
                                          ("grass_verges", "path", 9.0, ns["HOUSE_Y"] - 6, 150.0, 21)):
        old = bpy.data.objects.get("loading__" + name)
        gone = [old, old.data] if old is not None else []
        bpy.data.batch_remove(gone + [g for g in bpy.data.node_groups if g.name.startswith("GN_loading_" + name)])
        ns["scatter_grass"](island, name, ns["C"][coll], y0, y1, dens, seed)
    print("re-scattered the grass on the lawn")
