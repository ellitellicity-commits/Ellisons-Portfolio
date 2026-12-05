"""Encloses the room so the camera can stand inside it (owner, Step 3, #41).

The owner wants visitors to feel IN the room, not looking at a room floating in a void. The room
was a cutaway (back and left walls only, open front, right side and top). For in-room cameras the
frame must be room from edge to edge, so this adds, in collection ROOM_enclosure:
- a right wall (x = 3.2) built from the left wall's own pieces (wall, beadboard, plaid wallpaper,
  picture rail, skirting) without the window and door cut-outs;
- the left and right walls and the floor continued toward the camera (y = -3.5 to 0), so the
  edges of the frame never show the void;
- a ceiling in painted linen at the top of the walls;
- a floor under the hallway, seen through the ajar door.

Nothing existing is moved or changed. Re-running replaces only what this script built.

Run inside Blender:  exec(open(".../art/scripts/build_room_enclosure.py").read())
"""
import bpy
from mathutils import Matrix

ROOM = bpy.data.scenes["Room"]
H2D = bpy.data.scenes["House2D"]
ROOM_W, WALL_H, EXTEND = 3.2, 2.5, 3.5

col = bpy.data.collections.get("ROOM_enclosure") or bpy.data.collections.new("ROOM_enclosure")
for sc in (ROOM, H2D):
    if col.name not in [c.name for c in sc.collection.children_recursive]:
        sc.collection.children.link(col)
for o in list(col.objects):
    me = o.data
    bpy.data.objects.remove(o, do_unlink=True)
    if me and me.users == 0:
        bpy.data.meshes.remove(me)


def copy_piece(src_name, new_name, matrix):
    """Copies a shell piece with its transform baked, drops boolean cut-outs, keeps bevels."""
    src = bpy.data.objects[src_name]
    me = src.data.copy()
    me.name = new_name
    me.transform(matrix @ src.matrix_world)
    if matrix.determinant() < 0:
        me.flip_normals()
    o = bpy.data.objects.new(new_name, me)
    for md in src.modifiers:
        if md.type == "BOOLEAN":
            continue
        new = o.modifiers.new(md.name, md.type)
        for prop in ("width", "segments", "limit_method", "angle_limit", "harden_normals", "profile", "levels", "render_levels"):
            if hasattr(md, prop):
                setattr(new, prop, getattr(md, prop))
    col.objects.link(o)
    return o


LEFT = ["room_shell__wall_left", "room_shell__beadboard_left", "room_shell__wallpaper_left", "room_shell__rail_left", "room_shell__skirting_left"]
mirror_x = Matrix.Translation((ROOM_W, 0, 0)) @ Matrix.Scale(-1, 4, (1, 0, 0))  # x -> 3.2 - x
forward = Matrix.Translation((0, -EXTEND, 0))

for name in LEFT:
    part = name.split("__")[1].replace("_left", "")
    copy_piece(name, f"room_enclosure__{part}_right", mirror_x)                 # right wall, y 0..3.5
    copy_piece(name, f"room_enclosure__{part}_right_fwd", forward @ mirror_x)   # right wall, toward camera
    copy_piece(name, f"room_enclosure__{part}_left_fwd", forward)               # left wall, toward camera
copy_piece("room_shell__floor", "room_enclosure__floor_fwd", forward)
# The hallway behind the ajar door had no floor, so the open doorway showed the void.
copy_piece("room_shell__floor", "room_enclosure__floor_hallway", Matrix.Translation((-ROOM_W, 0, 0)))

# Ceiling: painted linen, slightly overlapping the walls so no gap shows at the edges.
mat = bpy.data.materials.get("MAT_ceiling_linen")
if mat is None:
    mat = bpy.data.materials.new("MAT_ceiling_linen")
    mat.use_nodes = True
    p = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (0.879, 0.815, 0.716, 1.0)  # room-linen #F1E9DC, linear
    p.inputs["Roughness"].default_value = 0.9
me = bpy.data.meshes.new("room_enclosure__ceiling")
x0, x1, y0, y1 = -0.1, ROOM_W + 0.1, -EXTEND - 0.1, 3.6
me.from_pydata([(x0, y0, WALL_H), (x0, y1, WALL_H), (x1, y1, WALL_H), (x1, y0, WALL_H)], [], [(0, 1, 2, 3)])  # faces down
me.materials.append(mat)
ceiling = bpy.data.objects.new("room_enclosure__ceiling", me)
col.objects.link(ceiling)

print("enclosure built:", sorted(o.name for o in col.objects))
