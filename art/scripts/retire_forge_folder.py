"""Takes the Portfolio-Forge folder out of the folder box (owner, 2026-12-23, #125: it hangs on the front door now).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --scene House2D --python art/scripts/retire_forge_folder.py

folder_04 is kept, whole, in the collection ARCHIVE, which is in no scene. The others keep their names (the site knows them
by these) and hang evenly from the Runonrise folder to the last one. Run once; a second run changes nothing. Then:
render_2d.py --only folder_box (both artboards, both lights), export_glb.py --only folderbox, export_folders.py.
"""
import bpy

GONE = "folder_04"
box, old = bpy.data.objects["folder_box"], bpy.data.objects[GONE]
if old.parent:
    family = [old, *old.children_recursive]
    archive = bpy.data.collections.get("ARCHIVE") or bpy.data.collections.new("ARCHIVE")
    archive.use_fake_user = True
    at = old.matrix_world.copy()
    old.parent = None
    old.matrix_world = at
    for o in family:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        archive.objects.link(o)
    row = sorted((o for o in box.children if o.name[:7] == "folder_" and o.name[7:9].isdigit()), key=lambda o: o.name)
    first, last = row[0].location.y, row[-1].location.y
    for i, o in enumerate(row):
        o.location.y = first + (last - first) * i / (len(row) - 1)
    print("ARCHIVED", [o.name for o in family])
    print("ROW", [(o.name, round(o.location.y, 4)) for o in row])
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SAVED")
# the 3D room's own copies (build_realtime.py), the same way
rt, gone = bpy.data.objects["folder_box__rt"], bpy.data.objects[f"{GONE}__rt"]
if gone.parent:
    family = [gone, *gone.children_recursive]
    gone.parent = None
    for o in family:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        bpy.data.collections["ARCHIVE"].objects.link(o)
    for o in rt.children:
        if o.name[:7] == "folder_" and o.name[7:9].isdigit():
            print("RT", o.name, round(o.location.y, 4), "->", round(bpy.data.objects[o.name[:-4]].location.y, 4))
            o.location.y = bpy.data.objects[o.name[:-4]].location.y
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print("SAVED")
print("RETIRE DONE")
