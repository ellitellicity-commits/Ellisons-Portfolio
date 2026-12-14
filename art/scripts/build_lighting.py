"""Lighting moods for the room (DESIGN.md, "3D materials and lighting"; ASSETS.md, "Render passes").

Two moods, both used by the 2D renders (Step 3) and later by the 3D bakes:
- lamplit (default theme "Lamplit"): evening. Sconces on (2700K inside the red shades, warm red
  bounce on the wall), a low cool window key, a dim cool dusk fill through the open front door, a
  soft warm fill from out of frame so every toy still reads, a flat #1A2230 world for the room and
  a dusk sky through the window and door. Exposure 0.
- daylight (theme "Daylight"): sconces and shade glow off, a strong cool window key plus a low sun
  through the window that lays a patch on the floor, a brighter cool fill, the loading scene's sky
  through the window and door. Exposure +0.5 EV.
Both moods light the island outside (build_outside_view.py) with its own sun, linked to it alone.

Builds collections LIGHT_lamplit and LIGHT_daylight (Room scene, linked into House2D), and leaves
PREVIEW_lighting in the file but out of every render.

Run inside Blender:  exec(open(".../art/scripts/build_lighting.py").read())
Then:                set_mood(bpy.data.scenes["House2D"], "lamplit")   # or "daylight"
Rebuilds only the lights it owns (names starting LIGHT_lamplit_ / LIGHT_daylight_).
"""
import math

import bpy
from mathutils import Vector

ROOM = bpy.data.scenes["Room"]
H2D = bpy.data.scenes["House2D"]

# Blackbody approximations in linear RGB (Blender's Blackbody node values, rounded).
K2700 = (1.0, 0.497, 0.165)
K4500 = (1.0, 0.746, 0.522)
K6000 = (1.0, 0.894, 0.811)
K7500 = (0.85, 0.89, 1.0)  # a touch past 6000K, the cool window side
WORLD = {"lamplit": ((0.0103, 0.0152, 0.0273), 1.0), "daylight": ((0.18, 0.22, 0.30), 0.6)}  # #1A2230 in linear
EXPOSURE = {"lamplit": 0.0, "daylight": 0.5}
# The sky seen through the window and door: (sun elevation in degrees, strength). Daylight is the
# loading scene's own sky; lamplit puts the sun just under the horizon for dusk.
SKY = {"lamplit": (-2.0, 0.6), "daylight": (48.0, 0.14)}  # 0.2 in the loading scene at exposure 0; the room is +0.5 EV
# Emissive materials per mood: (strength lamplit, strength daylight), optional colors.
EMIT = {
    "MAT_bulb": (8.0, 0.0),
    "MAT_shade_lining": (1.2, 0.0),
    "MAT_daylight_card": (0.6, 4.0),
    "MAT_hallway_card": (0.35, 0.2),
}
CARD_COLOR = {"lamplit": (0.20, 0.28, 0.45, 1.0), "daylight": (0.69, 0.78, 0.85, 1.0)}  # dusk blue / day sky


def collection(name):
    col = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    for sc in (ROOM, H2D):
        if col.name not in [c.name for c in sc.collection.children_recursive]:
            sc.collection.children.link(col)
    return col


def light(col, name, kind, loc, rot_deg, energy, color, size=None, spread=None, angle=None):
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old, do_unlink=True)
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    data.color = color
    if kind == "AREA":
        data.shape = "RECTANGLE"
        data.size, data.size_y = size
        if spread is not None:
            data.spread = math.radians(spread)
    if kind == "SUN" and angle is not None:
        data.angle = math.radians(angle)
    ob = bpy.data.objects.new(name, data)
    ob.visible_camera = False  # never seen directly, only its light
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot_deg]
    col.objects.link(ob)
    return ob


lamplit = collection("LIGHT_lamplit")
daylight = collection("LIGHT_daylight")

# Existing sconce lights (parented to the sconces): warm 2700K, small radius so the shade shapes the pool.
for side in ("left", "right"):
    s = bpy.data.objects[f"LIGHT_sconce_{side}"]
    s.data.color = K2700
    s.data.energy = 60.0
    s.data.shadow_soft_size = 0.03

# Lamplit: window key (cool, low), dusk through the open front door (cool, dim; the house has one
# room, so the door opens outside), front fill (warm, soft, out of frame).
light(lamplit, "LIGHT_lamplit_window", "AREA", (-0.25, 2.7, 1.5), (0, -90, 0), 25.0, K7500, size=(0.8, 1.0))
light(lamplit, "LIGHT_lamplit_hall", "AREA", (-0.45, 0.8, 2.0), (0, -70, 0), 12.0, K7500, size=(0.6, 0.6))
light(lamplit, "LIGHT_lamplit_fill", "AREA", (1.6, -1.6, 2.35), (62, 0, 0), 140.0, K4500, size=(3.0, 1.2), spread=120)

# Daylight: window key (strong, cool), sun through the window, front sky fill.
light(daylight, "LIGHT_daylight_window", "AREA", (-0.25, 2.7, 1.5), (0, -90, 0), 380.0, K7500, size=(0.8, 1.0))
sun = light(daylight, "LIGHT_daylight_sun", "SUN", (-2.0, 2.7, 3.0), (0, 0, 0), 10.0, K6000, angle=1.5)
# Aimed through the window so its patch falls across the bed (checked by ray tracing: the only aim
# that lands a visible patch; the curtains narrow the opening).
sun.rotation_euler = Vector((1.4, -0.6, -1.0)).to_track_quat("-Z", "Y").to_euler()
light(daylight, "LIGHT_daylight_fill", "AREA", (1.6, -1.6, 2.35), (62, 0, 0), 170.0, K7500, size=(3.0, 1.2), spread=120)

# Outside (build_outside_view.py): the island seen through the window and door gets its own sun,
# the loading scene's sun turned with the island, and lights nothing in the room (light linking).
# Lamplit: the same direction, dim and cool, for dusk.
outside_view = bpy.data.objects.get("OUTSIDE_view")
if outside_view:
    receivers = bpy.data.collections.get("LIGHT_receivers_outside") or bpy.data.collections.new("LIGHT_receivers_outside")
    if outside_view.name not in receivers.objects:
        receivers.objects.link(outside_view)
    loading_sun = bpy.data.objects["LIGHT_loading_sun"].matrix_world.to_3x3() @ Vector((0, 0, -1))
    outdoor_dir = Vector((loading_sun.y, -loading_sun.x, loading_sun.z))  # loading -> room: -90 degrees about z
    for col, name, energy, color in ((daylight, "LIGHT_daylight_outdoor", 4.2, (1.0, 0.97, 0.92)),
                                     (lamplit, "LIGHT_lamplit_outdoor", 0.35, (0.55, 0.65, 1.0))):
        s = light(col, name, "SUN", (-3.0, 0.8, 4.0), (0, 0, 0), energy, color, angle=1.5)
        s.rotation_euler = outdoor_dir.to_track_quat("-Z", "Y").to_euler()
        s.light_linking.receiver_collection = receivers

# Light comes in through the window: the glass and the emissive sky card behind it must not cast
# shadows (Cycles glass blocks shadow rays, and the card is an opaque plane outside the window).
for name in ("window__sash_upper_glass", "window__sash_lower_glass", "window__daylight_card"):
    ob = bpy.data.objects.get(name)
    if ob:
        ob.visible_shadow = False

# The window lights sit just outside the glass and light the panes themselves, laying a white veil
# over the island outside (light linking did not remove it). The panes are only a 6% tint, so the
# Cycles renders leave them out of the camera's view; the 3D room's GLB keeps its glass.
for name in ("window__sash_upper_glass", "window__sash_lower_glass"):
    bpy.data.objects[name].visible_camera = False

# The room is a cutaway with no ceiling, so without one, light pours in over the walls. An invisible
# ceiling (never seen, never bounces light, only casts shadows) makes the window the sun's only way in.
blockers = collection("LIGHT_blockers")
old_ceiling = bpy.data.objects.get("LIGHT_ceiling_blocker")
if old_ceiling:
    bpy.data.objects.remove(old_ceiling, do_unlink=True)
mesh = bpy.data.meshes.new("LIGHT_ceiling_blocker")
mesh.from_pydata([(-1.0, 0.0, 2.6), (3.2, 0.0, 2.6), (3.2, 3.65, 2.6), (-1.0, 3.65, 2.6)], [], [(0, 1, 2, 3)])
ceiling = bpy.data.objects.new("LIGHT_ceiling_blocker", mesh)
for attr in ("visible_camera", "visible_diffuse", "visible_glossy", "visible_transmission", "visible_volume_scatter"):
    setattr(ceiling, attr, False)
ceiling.visible_shadow = True
blockers.objects.link(ceiling)

# The sconce lights belong to the lamplit mood.
for side in ("left", "right"):
    s = bpy.data.objects[f"LIGHT_sconce_{side}"]
    if s.name not in lamplit.objects:
        lamplit.objects.link(s)

preview = bpy.data.collections.get("PREVIEW_lighting")
if preview:
    preview.hide_render = True
    for o in preview.objects:
        o.hide_render = True


def _emission_input(mat):
    for n in mat.node_tree.nodes:
        if n.type == "EMISSION":
            return n.inputs["Strength"], n.inputs["Color"]
        if n.type == "BSDF_PRINCIPLED":
            return n.inputs["Emission Strength"], n.inputs["Emission Color"]
    return None, None


def set_mood(scene, mood):
    """Switches lights, emissive cards, world and exposure. Affects Room and House2D alike."""
    assert mood in ("lamplit", "daylight")
    i = 0 if mood == "lamplit" else 1
    for name, on in (("LIGHT_lamplit", mood == "lamplit"), ("LIGHT_daylight", mood == "daylight")):
        col = bpy.data.collections[name]
        col.hide_render = not on
        for o in col.objects:
            o.hide_render = not on
    for mat_name, strengths in EMIT.items():
        mat = bpy.data.materials.get(mat_name)
        strength, color = _emission_input(mat) if mat else (None, None)
        if strength is not None:
            strength.default_value = strengths[i]
        if mat_name == "MAT_daylight_card" and color is not None:
            color.default_value = CARD_COLOR[mood]
    nodes = scene.world.node_tree.nodes
    # WORLD_house2d (build_outside_view.py): flat light for the room, a sky for the camera.
    bg = nodes.get("BG_flat") or next(n for n in nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (*WORLD[mood][0], 1.0)
    bg.inputs["Strength"].default_value = WORLD[mood][1]
    sky, sky_bg = nodes.get("SKY"), nodes.get("BG_sky")
    if sky and sky_bg:
        sky.sun_elevation = math.radians(SKY[mood][0])
        sky_bg.inputs["Strength"].default_value = SKY[mood][1]
    for sc in (ROOM, H2D):
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.exposure = EXPOSURE[mood]
    scene["mood"] = mood


set_mood(H2D, "lamplit")
print("lighting built; mood = lamplit")
