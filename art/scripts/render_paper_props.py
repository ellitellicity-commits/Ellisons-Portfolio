"""The pictures on the papers' pages, and the folder and clip that hold them (Step 5, #80, #100).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene Room --python art/scripts/render_paper_props.py [-- --only soccer,cap]

The illustrations are build_paper_props.py's; the kraft folders, the clip and the two schools' crests are the desk's own
(papers_education, papers_interests), seen from straight above. Writes art/exports/house2d/raw/papers/<name>.png. Reads
the scene, never saves it.
"""
import math
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, "/Users/eldigardonaz/Portfolio-Forge/art/scripts")
from toy_parts import D, shoot  # noqa: E402

ONLY = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else None
OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/papers"
# name: (object, turn (degrees), width and height (m), px wide, middle's height (m))
SHOTS = {
    "soccer": ("soccer", (16, 0, -20), 0.205, 0.145, 760, 0.045),
    "volleyball": ("volleyball", (12, 0, -20), 0.205, 0.17, 760, 0.066),
    "hci": ("hci", (0, 0, 8), 0.19, 0.17, 760, 0.012),
    "uiux": ("uiux", (10, 0, 16), 0.205, 0.15, 760, 0.004),
    "friends": ("friends", (12, 0, -6), 0.18, 0.12, 760, 0.044),
    "cap": ("cap", (22, 0, 12), 0.15, 0.10, 640, 0.012),
    "books": ("books", (12, 0, 18), 0.15, 0.115, 640, 0.045),
}
# the desk's own, laid down flat: copies in the stack's space, its far edge up
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
for g in ("education", "interests"):
    root = D[f"papers_{g}"]
    inv = Matrix.Rotation(math.pi / 2, 4, "X") @ root.matrix_world.inverted()  # from above: what was up faces us
    sets = {f"{g}_folder": ("__folder", "__tab_label", "__tab_text"), "clip": ("__clip", "__clip_handles")}
    if g == "education":
        sets.update({f"crest_{s}": tuple(k.name[len(root.name):] for k in root.children_recursive if k.name.startswith(f"{root.name}__print_{s}_") and "_lines" not in k.name and "_school" not in k.name) for s in ("york", "algoma")})
    for name, ends in sets.items():
        if f"paperprop__{name}" in D:
            continue
        box = []
        for e in ends:
            o = D[f"{root.name}{e}"]
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
            me.transform(inv @ o.matrix_world)
            box += [v.co.copy() for v in me.vertices]
            p = D.new(f"paperprop__{name}{e}", me)
        lo, hi = (Vector([f(v[i] for v in box) for i in range(3)]) for f in (min, max))
        w, h = (hi.x - lo.x) * 1.02, (hi.z - lo.z) * 1.02
        for e in ends:
            D[f"paperprop__{name}{e}"].data.transform(Matrix.Translation((-(lo.x + hi.x) / 2, 0, 0)))
        SHOTS[name] = ([f"{name}{e}" for e in ends], (0, 0, 0), w, h, 1100 if "folder" in name else 300, (lo.z + hi.z) / 2)
        print("SIZE", name, [round(v, 4) for v in (w, h, *lo, *hi)], flush=True)
shoot(SHOTS, OUT, "paperprop__", ONLY)
print("PAPERS DONE", flush=True)
