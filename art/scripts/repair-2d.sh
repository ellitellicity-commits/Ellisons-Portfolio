#!/bin/sh
# Finishes the Step 3 render sets that stopped part way (#41): the engine's last track positions
# (out through the door) made a region too small to render. Each set resumes where it stopped.
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
r() { "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- "$@" 2>&1 | grep -E "DONE|SKIP|Error|Traceback" || true; }
c() { npx tsx scripts/compose-house2d.ts "$1" "$2" --check 2>&1 | grep -E "check:|composed|Error|budget" || true; }
r --artboard phone --mood daylight --skip-plate --from engine__path_17 && c phone daylight
r --artboard phone --mood lamplit --skip-plate --only toybox__open_f04,toybox__open_f08,toybox__open_f12,engine && c phone lamplit
r --artboard desktop --mood daylight --skip-plate --from engine__path_09 && c desktop daylight
"$BLENDER" -b scene.blend --scene House2D --python art/scripts/export_layout.py 2>&1 | grep -E "wrote|Error|Traceback" || true
npx tsx scripts/hit-shapes.ts  # tap outlines into the layout (#50); after export_layout, which rewrites it
"$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_glyphs.py 2>&1 | grep -E "DONE|Error|Traceback" || true
npx tsx scripts/compose-glyphs.ts 2>&1 | tail -2
echo "REPAIR DONE"
