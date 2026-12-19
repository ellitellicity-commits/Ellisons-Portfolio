"""Step 5 (#89): the black wedge on the controller's d-pad in the 3D room.

The d-pad's flat top was filled in badly when it was modelled: triangles folded over each other, some
facing down, with slivers across the corners of the plus. The 3D copy inherited the fold, and faces
covered by each other bake black. Here the flat top (and the flat underside) of the full-detail d-pad is
taken out and its outline filled again, once over. The 3D copy is then made from it by collapsing edges,
without the underside, down in its well where nobody can see it. Both are checked before saving. Then:

  Blender -b scene.blend --scene House2D --python art/scripts/fix_dpad.py -- --save
  Blender -b scene.blend --scene Room --python art/scripts/bake_realtime.py -- --only toy-controller --save
  Blender -b scene.blend --scene Room --python art/scripts/bake_realtime.py -- --diffuse-colour --toys --only toy-controller
  Blender -b scene.blend --scene Room --python art/scripts/export_glb.py -- --only toy-controller
  npx tsx scripts/optimize-glb.ts --only toy-controller      (then put manifest.json back: --only shortens it)

The outline does not change. Safe to run twice.
"""
import sys

import bmesh
import bpy
from mathutils.bvhtree import BVHTree

RATIO = 0.09
FLAT = 1e-6  # m
source, copy = bpy.data.objects["controller__dpad"], bpy.data.objects["controller__dpad__rt"]


def local(o):
    return o.matrix_parent_inverse @ o.matrix_basis


def refill(bm, z, up):
    """The flat cap at height z, filled again from its outline. Returns its area before (folds count
    against it, so that is the true area) and after, in mm2."""
    cap = [f for f in bm.faces if all(abs(v.co.z - z) < FLAT for v in f.verts)]
    smooth, slot = cap[0].smooth, cap[0].material_index
    before = sum(f.calc_area() * (1 if (f.normal.z > 0) == up else -1) for f in cap)
    bmesh.ops.delete(bm, geom=cap, context="FACES")
    rim = [e for e in bm.edges if e.is_boundary]
    assert rim and all(sum(e.is_boundary for e in v.link_edges) == 2 for e in rim for v in e.verts), "the outline is not one clean loop"
    new = bmesh.ops.contextual_create(bm, geom=rim)["faces"]
    assert len(new) == 1, f"{len(new)} faces fill the cap"
    new[0].normal_update()
    if (new[0].normal.z > 0) != up:
        new[0].normal_flip()
    new[0].smooth, new[0].material_index = smooth, slot
    new = bmesh.ops.triangulate(bm, faces=new, quad_method="BEAUTY", ngon_method="BEAUTY")["faces"]
    for f in new:
        f.normal_update()
    assert all((f.normal.z > 0) == up for f in new if f.calc_area() > 1e-12), "the new cap is folded"
    return before * 1e6, sum(f.calc_area() for f in new) * 1e6


bm = bmesh.new()
bm.from_mesh(source.data)
zs = [v.co.z for v in bm.verts]
for z, up in ((max(zs), True), (min(zs), False)):
    was, now = refill(bm, z, up)
    print(f"DPAD {'top' if up else 'underside'}: {was:.1f} mm2 without its folds, now {now:.1f}", flush=True)
    assert abs(was - now) < 0.5, "the outline changed"
assert all(e.is_contiguous for e in bm.edges), "the surface is not closed"
bm.to_mesh(source.data)
source.data.update()

# the 3D copy
tree = BVHTree.FromPolygons([v.co for v in source.data.vertices], [list(p.vertices) for p in source.data.polygons])
floor = min(zs)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(abs(v.co.z - floor) < FLAT for v in f.verts)], context="FACES")
tmp = bpy.data.objects.new("dpad_tmp", source.data.copy())
bm.to_mesh(tmp.data)
bm.free()
bpy.context.scene.collection.objects.link(tmp)
mod = tmp.modifiers.new("simplify", "DECIMATE")
mod.ratio = RATIO
mod.use_collapse_triangulate = True
me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
full = tmp.data
bpy.data.objects.remove(tmp)
bpy.data.meshes.remove(full)
off = 0
for p in me.polygons:
    _, n, _, d = tree.find_nearest(p.center)
    off = max(off, d)
    assert p.area < 1e-10 or p.normal.dot(n) > 0, f"face {p.index} of the 3D copy is folded"
assert off < 0.0002, f"the 3D copy is {off * 1000:.2f} mm off"
me.transform(local(copy).inverted() @ local(source))
for p in me.polygons:
    p.use_smooth = True
old, copy.data = copy.data, me
if not old.users:
    bpy.data.meshes.remove(old)
me.name = copy.name
print(f"DPAD 3D copy: {len(me.polygons)} triangles, none folded, at most {off * 1000:.2f} mm off", flush=True)
if "--save" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("DPAD saved", bpy.data.filepath, flush=True)
