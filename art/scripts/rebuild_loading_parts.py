"""Rebuilds parts of the Loading scene in place, from art/scripts/build_loading.py's own functions.

  exec(open("art/scripts/rebuild_loading_parts.py").read())   # in Blender, with PARTS set
  PARTS = {"signpost", "petal"}                                 # default: both

build_loading.py builds the whole scene from scratch, which removes and recreates every LOADING_
collection; the House2D outside view (build_outside_view.py) links some of them, so a full rebuild
would break the view through the door. This runs only the named builders, inside the existing
collections and with the existing materials, so everything else stays exactly as it is:

- signpost: empties LOADING_signpost and runs build_signpost() (owner, 2026-12-13: beside the path)
- petal: replaces the static field of petals in LOADING_petals_air with the one falling petal that
  render_loading.py turns into a tumble sprite sheet (owner, 2026-12-13: petals fall to the grass)
"""
import ast

import bpy

REPO = "/Users/eldigardonaz/Portfolio-Forge"
SRC = f"{REPO}/art/scripts/build_loading.py"
PARTS = globals().get("PARTS") or {"signpost", "petal"}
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


def empty(coll):
    for o in list(coll.objects):
        me = o.data if o.type == "MESH" else None
        bpy.data.objects.remove(o, do_unlink=True)
        if me is not None and me.users == 0:
            bpy.data.meshes.remove(me)


if "signpost" in PARTS:
    empty(ns["C"]["signpost"])
    ns["build_signpost"]()
    print("rebuilt the signpost at y", ns["SIGN_Y"])
if "petal" in PARTS:
    empty(ns["C"]["petals_air"])
    for ng in [g for g in bpy.data.node_groups if g.name == "GN_loading_petals_air"]:
        bpy.data.node_groups.remove(ng)
    ns["build_falling_petal"]()
    print("rebuilt the falling petal")
