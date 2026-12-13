#!/bin/sh
# Renders all Step 3 art headless, one job after another (#41): the 2D house layers for both
# artboards and both moods, then the loading scene layers and the toy glyphs, then composes them.
# Hours of rendering; run it in the background. Extra arguments go to render_2d.py
# (e.g. --samples 32 for a quick check).
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}

for artboard in phone desktop; do
  for mood in lamplit daylight; do
    "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- \
      --artboard "$artboard" --mood "$mood" --reference "$@" 2>&1 | grep -E "RENDERED|DONE|SKIP|Error|Traceback"
    npx tsx scripts/compose-house2d.ts "$artboard" "$mood" --check | grep -v stacked
  done
done
"$BLENDER" -b scene.blend --scene House2D --python art/scripts/export_layout.py 2>&1 | grep -E "wrote|Error|Traceback"
npx tsx scripts/hit-shapes.ts  # tap outlines into the layout (#50); after export_layout, which rewrites it
# close-ups for the drill-in (#50): the desk and the trophy shelf (each part's silhouette too), per
# artboard and mood; the folder box's staircase is kept for reference, the carousel replaced it
for closeup in folder_box desk trophy_shelf; do
  for artboard in desktop phone; do
    for mood in lamplit daylight; do
      "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_closeup.py -- --closeup "$closeup" --artboard "$artboard" --mood "$mood" 2>&1 | grep -E "RENDERED|Error|Traceback"
    done
  done
done
npx tsx scripts/compose-closeups.ts
# the folder carousel's cards (#50): each folder on its own, per mood
for mood in lamplit daylight; do
  "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_folder_cards.py -- --mood "$mood" 2>&1 | grep -E "RENDERED|DONE|Error|Traceback"
done
npx tsx scripts/compose-folder-cards.ts
# the island has its own materials: SKIP_LOADING=1 keeps its renders when only the room changed
if [ -z "$SKIP_LOADING" ]; then
  "$BLENDER" -b scene.blend --scene Loading --python art/scripts/render_loading.py 2>&1 | grep -E "RENDERED|DONE|Error|Traceback"
  npx tsx scripts/compose-loading.ts
fi
"$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_glyphs.py 2>&1 | grep -E "RENDERED|DONE|Error|Traceback"
npx tsx scripts/compose-glyphs.ts
echo "ALL DONE"
