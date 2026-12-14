"""Night on the island (owner, 2026-12-12): going outside in the Lamplit mood shows the loading
scene at night, with owls and crickets. Applied only while rendering, then undone, so the daylight
scene (the loading screen) is never changed:

    exec(open(".../art/scripts/loading_night.py").read()); undo = set_night(bpy.data.scenes["Loading"])
    ... render ...
    undo()

- the sun becomes a low, cool moon
- the world becomes a night sky: deep blue to near black, small stars, a moon disc where the moon is
- the cottage windows glow warm; the red door does not (its material is the door itself, so a glow
  lit the whole door bright pink: owner, 2026-12-14, "the door starts glowing bright pink")
- a warm lantern light by the signpost (its white text on the dark panel only gains contrast at night)
- the street lamps along the path come on: their glass glows warm and a light inside each lantern
  lays a pool on the path (owner, 2026-12-14: "on during night, off during the daytime")
- the petals stop glowing: the slight glow that keeps them soft by day shone against the dark
  (owner, 2026-12-14: "the petals are glowing in the night")
"""
import math

import bpy
from mathutils import Vector

NIGHT_WORLD = "WORLD_loading_night"


def _srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)


def _night_world(moon_dir):
    w = bpy.data.worlds.get(NIGHT_WORLD) or bpy.data.worlds.new(NIGHT_WORLD)
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    out = N("ShaderNodeOutputWorld")
    coord = N("ShaderNodeTexCoord")
    # the view direction, normalised: its Z is how high in the sky a point is
    norm = N("ShaderNodeVectorMath")
    norm.operation = "NORMALIZE"
    L(coord.outputs["Generated"], norm.inputs[0])
    sep = N("ShaderNodeSeparateXYZ")
    L(norm.outputs["Vector"], sep.inputs[0])
    ramp = N("ShaderNodeValToRGB")  # horizon to zenith
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, _srgb("#2A3E66")
    e[1].position, e[1].color = 0.55, _srgb("#0A1226")
    L(sep.outputs["Z"], ramp.inputs["Fac"])
    # stars: tiny bright cells, only above the horizon
    vor = N("ShaderNodeTexVoronoi")
    vor.feature = "F1"
    vor.inputs["Scale"].default_value = 420.0
    vor.inputs["Randomness"].default_value = 1.0
    L(norm.outputs["Vector"], vor.inputs["Vector"])
    star = N("ShaderNodeMapRange")
    star.inputs["From Min"].default_value, star.inputs["From Max"].default_value = 0.0, 0.035
    star.inputs["To Min"].default_value, star.inputs["To Max"].default_value = 1.0, 0.0
    L(vor.outputs["Distance"], star.inputs["Value"])
    pick = N("ShaderNodeMath")  # not every cell is a star
    pick.operation = "GREATER_THAN"
    pick.inputs[1].default_value = 0.82
    L(vor.outputs["Color"], pick.inputs[0])
    above = N("ShaderNodeMath")
    above.operation = "GREATER_THAN"
    above.inputs[1].default_value = 0.04
    L(sep.outputs["Z"], above.inputs[0])
    s1 = N("ShaderNodeMath"); s1.operation = "MULTIPLY"
    L(star.outputs["Result"], s1.inputs[0]); L(pick.outputs["Value"], s1.inputs[1])
    s2 = N("ShaderNodeMath"); s2.operation = "MULTIPLY"
    L(s1.outputs["Value"], s2.inputs[0]); L(above.outputs["Value"], s2.inputs[1])
    s3 = N("ShaderNodeMath"); s3.operation = "MULTIPLY"
    s3.inputs[1].default_value = 3.0
    L(s2.outputs["Value"], s3.inputs[0])
    # the moon: a small disc around the moon's direction
    dot = N("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = moon_dir
    L(norm.outputs["Vector"], dot.inputs[0])
    disc = N("ShaderNodeMapRange")
    disc.inputs["From Min"].default_value, disc.inputs["From Max"].default_value = 0.99955, 0.9997
    disc.inputs["To Min"].default_value, disc.inputs["To Max"].default_value = 0.0, 6.0
    L(dot.outputs["Value"], disc.inputs["Value"])
    glow = N("ShaderNodeMapRange")  # a faint halo round it
    glow.inputs["From Min"].default_value, glow.inputs["From Max"].default_value = 0.985, 0.9997
    glow.inputs["To Min"].default_value, glow.inputs["To Max"].default_value = 0.0, 0.25
    L(dot.outputs["Value"], glow.inputs["Value"])
    light = N("ShaderNodeMath"); light.operation = "ADD"
    L(s3.outputs["Value"], light.inputs[0]); L(disc.outputs["Result"], light.inputs[1])
    light2 = N("ShaderNodeMath"); light2.operation = "ADD"
    L(light.outputs["Value"], light2.inputs[0]); L(glow.outputs["Result"], light2.inputs[1])
    moonlit = N("ShaderNodeMixRGB")
    moonlit.blend_type = "ADD"
    moonlit.inputs["Color2"].default_value = _srgb("#E8EEFF")
    L(light2.outputs["Value"], moonlit.inputs["Fac"])
    L(ramp.outputs["Color"], moonlit.inputs["Color1"])
    bg = N("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 1.0
    L(moonlit.outputs["Color"], bg.inputs["Color"])
    # the sky lights the scene only faintly (the moon lamp does the work)
    lp = N("ShaderNodeLightPath")
    dim = N("ShaderNodeBackground")
    dim.inputs["Color"].default_value = _srgb("#2A3E66")
    dim.inputs["Strength"].default_value = 0.25
    mix = N("ShaderNodeMixShader")
    L(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
    L(dim.outputs["Background"], mix.inputs[1])
    L(bg.outputs["Background"], mix.inputs[2])
    L(mix.outputs["Shader"], out.inputs["Surface"])
    return w


def _glow(mat_name, hexcol, strength):
    m = bpy.data.materials.get(mat_name)
    if not m or not m.use_nodes:
        return None
    b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not b:
        return None
    old = (tuple(b.inputs["Emission Color"].default_value), b.inputs["Emission Strength"].default_value)
    b.inputs["Emission Color"].default_value = _srgb(hexcol)
    b.inputs["Emission Strength"].default_value = strength

    def undo():
        b.inputs["Emission Color"].default_value = old[0]
        b.inputs["Emission Strength"].default_value = old[1]
    return undo


def set_night(sc):
    undos = []
    sun = bpy.data.objects["LIGHT_loading_sun"]
    old = (sun.data.energy, tuple(sun.data.color), sun.data.angle, sun.rotation_euler.copy())
    moon_dir = (sun.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized()
    sun.data.energy, sun.data.color, sun.data.angle = 0.55, (0.66, 0.76, 1.0), math.radians(0.6)

    def undo_sun():
        sun.data.energy, sun.data.color, sun.data.angle = old[0], old[1], old[2]
        sun.rotation_euler = old[3]
    undos.append(undo_sun)

    w_old = sc.world
    sc.world = _night_world(tuple(moon_dir))
    undos.append(lambda: setattr(sc, "world", w_old))

    for name, col, k in (("MAT_ld_window_glass", "#FFC27A", 6.0),
                         ("MAT_ld_lamp_glass", "#FFC27A", 9.0),
                         ("MAT_ld_fallen_petal", "#FBD6E1", 0.0), ("MAT_ld_petal_fall", "#FBD6E1", 0.0)):
        u = _glow(name, col, k)
        if u:
            undos.append(u)

    # a lantern by the signpost: warm, small, out of frame, so the sign's panel stays readable
    sign = bpy.data.objects.get("loading_signpost__panel")
    lamp_data = bpy.data.lights.new("LIGHT_loading_lantern", "POINT")
    lamp_data.energy, lamp_data.color, lamp_data.shadow_soft_size = 40.0, (1.0, 0.78, 0.5), 0.3
    lamp = bpy.data.objects.new("LIGHT_loading_lantern", lamp_data)
    sc.collection.objects.link(lamp)
    if sign is not None:
        c = sum((sign.matrix_world @ Vector(v) for v in sign.bound_box), Vector()) / 8
        cam = sc.camera.matrix_world.translation
        lamp.location = c + (cam - c).normalized() * 1.2 + Vector((0, 0, 0.6))

    def undo_lamp():
        bpy.data.objects.remove(lamp, do_unlink=True)
        bpy.data.lights.remove(lamp_data)
    undos.append(undo_lamp)

    # the street lamps: a warm light in each lantern (build_loading.py, build_street_lamps)
    for b in [o for o in sc.objects if o.name.startswith("loading_lamp_") and o.name.endswith("__bulb")]:
        d = bpy.data.lights.new(f"LIGHT_{b.name}", "POINT")
        d.energy, d.color, d.shadow_soft_size = 300.0, (1.0, 0.74, 0.45), 0.1
        lt = bpy.data.objects.new(f"LIGHT_{b.name}", d)
        sc.collection.objects.link(lt)
        lt.location = b.matrix_world.translation

        def undo_bulb(lt=lt, d=d):
            bpy.data.objects.remove(lt, do_unlink=True)
            bpy.data.lights.remove(d)
        undos.append(undo_bulb)

    ex = sc.view_settings.exposure
    sc.view_settings.exposure = 0.4
    undos.append(lambda: setattr(sc.view_settings, "exposure", ex))

    def undo_all():
        for u in reversed(undos):
            u()
    return undo_all
