"""The real island outside the window and the door (owner, Step 3, #41).

The house is a one-room cottage: the door opens straight onto the island path the visitor walked
up in the loading scene, and the window looks out on the same sakura avenue. So, instead of a
hallway and a flat sky card, the room's window and door show the Loading scene itself:

- OUTSIDE_view_src (not in any scene) links the Loading scene's island, path, grass, fallen petals,
  sea, far island, avenue trees, signpost and the front step. Nothing is copied: the outside is the
  loading scene, so the two always match. The house itself (we are inside it), the two trees
  behind the house, the sky cards (they only face the loading camera), the birds and the drifting
  petals are left out.
- OUTSIDE_view (an empty in collection ROOM_outside, linked to Room and House2D) instances it, placed
  so the Loading house's front door lands on the room's door: the Loading house's front wall (y = 69.4)
  becomes the room's left wall (x = -0.1), the path runs away from the door toward -x, and the
  window sits to the left of the door as seen from the path, as in the loading scene.
- The hallway (card, side, front) and the window's flat daylight card are archived to
  ARCHIVE_hallway (hidden, never deleted).
- World WORLD_house2d: the camera (and rays through the window glass) see a sky; everything else
  keeps the mood's flat light, so the room is lit as before. Daylight: the loading scene's own sky.
  Lamplit: the same sky with the sun just under the horizon (dusk). set_mood() in build_lighting.py
  switches it.

Run inside Blender:  exec(open(".../art/scripts/build_outside_view.py").read())
Re-running rebuilds only what this script owns.
"""
import math

import bpy
from mathutils import Matrix, Vector

ROOM = bpy.data.scenes["Room"]
H2D = bpy.data.scenes["House2D"]

# Loading house front door (outer wall face, door centre, threshold) -> room door (outer wall face).
LOADING_DOOR = Vector((-0.02, 69.4, 3.32))
ROOM_DOOR = Vector((-0.1, 0.766, 0.0))
# Loading +y (toward the house) becomes room +x (into the room): a -90 degree turn about z.
PLACE = Matrix.Translation(ROOM_DOOR) @ Matrix.Rotation(math.radians(-90), 4, "Z") @ Matrix.Translation(-LOADING_DOOR)

LINKED_COLLECTIONS = ["LOADING_path", "LOADING_sea", "LOADING_trees_left", "LOADING_trees_right", "LOADING_foreground", "LOADING_signpost"]
BEHIND_HOUSE = {"loading_tree_038", "loading_tree_039"}  # behind the house, would cut through the room
EXTRA_OBJECTS = ["loading_house__step"]


def scene_collection(name):
    col = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    for sc in (ROOM, H2D):
        if col.name not in [c.name for c in sc.collection.children_recursive]:
            sc.collection.children.link(col)
    return col


# ---------- archive the hallway and the flat daylight card (kept, hidden)
arch = bpy.data.collections.get("ARCHIVE_hallway")
if arch is None:
    arch = bpy.data.collections.new("ARCHIVE_hallway")
    ROOM.collection.children.link(arch)
arch.hide_render = True
for name in ("door__hallway_card", "door__hallway_side", "door__hallway_front", "window__daylight_card"):
    o = bpy.data.objects.get(name)
    if o and arch not in o.users_collection:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        arch.objects.link(o)
    if o:
        o.hide_render = True

# ---------- the instanced source collection
src = bpy.data.collections.get("OUTSIDE_view_src") or bpy.data.collections.new("OUTSIDE_view_src")
for c in list(src.children):
    src.children.unlink(c)
for o in list(src.objects):
    src.objects.unlink(o)
for name in LINKED_COLLECTIONS:
    src.children.link(bpy.data.collections[name])
back = bpy.data.collections.get("OUTSIDE_trees_back") or bpy.data.collections.new("OUTSIDE_trees_back")
for o in list(back.objects):
    back.objects.unlink(o)
for o in bpy.data.collections["LOADING_trees_back"].objects:
    if o.name not in BEHIND_HOUSE:
        back.objects.link(o)
src.children.link(back)
for name in EXTRA_OBJECTS:
    src.objects.link(bpy.data.objects[name])

# From inside, the door is seen at a steep angle, so it looks across the lawn beside the house
# rather than down the avenue. Two more sakura trees by the front corner of the house (the loading
# scene's own tree models, linked, in Loading coordinates) put blossom in the doorway. They live only
# in the outside view: the loading camera's frame is unchanged.
extra = bpy.data.collections.get("OUTSIDE_trees_door") or bpy.data.collections.new("OUTSIDE_trees_door")
for o in list(extra.objects):
    bpy.data.objects.remove(o, do_unlink=True)
island = bpy.data.objects["loading__island"]
for name, proto, (x, y), yaw, scale in (("outside_tree_door_1", "loading_proto__sakura_a", (-11.0, 63.0), 1.1, 1.0),
                                         ("outside_tree_door_2", "loading_proto__sakura_c", (-17.0, 59.5), 2.6, 1.05),
                                         # and a young one in the window: small and near, so its blossom is what the room sees (#101)
                                         ("outside_tree_window", "loading_proto__sakura_a", (-13.5, 65.2), 0.4, 0.5)):
    hit, loc, *_ = island.ray_cast(island.matrix_world.inverted() @ Vector((x, y, 50.0)), Vector((0, 0, -1)))
    z = (island.matrix_world @ loc).z if hit else 3.0
    o = bpy.data.objects.new(name, bpy.data.objects[proto].data)
    o.location, o.rotation_euler, o.scale = (x, y, z - 0.05), (0, 0, yaw), (scale,) * 3
    extra.objects.link(o)
src.children.link(extra)
src.instance_offset = (0, 0, 0)

# ---------- the instance, placed at the room's door
outside = scene_collection("ROOM_outside")
inst = bpy.data.objects.get("OUTSIDE_view")
if inst is None:
    inst = bpy.data.objects.new("OUTSIDE_view", None)
    outside.objects.link(inst)
inst.instance_type = "COLLECTION"
inst.instance_collection = src
inst.matrix_world = PLACE
inst.empty_display_size = 0.5

# ---------- the room's world: sky for the camera, the mood's flat light for everything else
w = bpy.data.worlds.get("WORLD_house2d") or bpy.data.worlds.new("WORLD_house2d")
w.use_nodes = True
nt = w.node_tree
nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputWorld")
flat = nt.nodes.new("ShaderNodeBackground")
flat.name = "BG_flat"
flat.inputs["Color"].default_value = (0.0103, 0.0152, 0.0273, 1.0)
loading_sky = next(n for n in bpy.data.worlds["WORLD_loading"].node_tree.nodes if n.type == "TEX_SKY" and n.name == "Sky Texture")
sky = nt.nodes.new("ShaderNodeTexSky")
sky.name = "SKY"
for prop in ("sky_type", "sun_rotation", "altitude", "air_density", "ozone_density", "sun_disc", "sun_size", "sun_intensity", "sun_elevation"):
    if hasattr(loading_sky, prop):
        setattr(sky, prop, getattr(loading_sky, prop))
# The loading sky looks toward +y; the window looks toward room -x, which is loading -y. Turn the
# sky with the island so the sun sits where it does in the loading scene.
sky.sun_rotation = loading_sky.sun_rotation - math.radians(90)
hsv = nt.nodes.new("ShaderNodeHueSaturation")
hsv.inputs["Saturation"].default_value = 1.6
hsv.inputs["Value"].default_value = 0.92
sky_bg = nt.nodes.new("ShaderNodeBackground")
sky_bg.name = "BG_sky"
sky_bg.inputs["Strength"].default_value = 0.2
path = nt.nodes.new("ShaderNodeLightPath")
seen = nt.nodes.new("ShaderNodeMath")
seen.operation = "MAXIMUM"
mix = nt.nodes.new("ShaderNodeMixShader")
L = nt.links.new
L(sky.outputs["Color"], hsv.inputs["Color"])
L(hsv.outputs["Color"], sky_bg.inputs["Color"])
L(path.outputs["Is Camera Ray"], seen.inputs[0])
L(path.outputs["Is Transmission Ray"], seen.inputs[1])
L(seen.outputs["Value"], mix.inputs["Fac"])
L(flat.outputs["Background"], mix.inputs[1])
L(sky_bg.outputs["Background"], mix.inputs[2])
L(mix.outputs["Shader"], out.inputs["Surface"])
H2D.world = w

print("outside view built:", len(src.all_objects), "objects instanced at the door")
