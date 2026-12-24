#!/bin/sh
# The folder on the front door, the framed photo and the TV, for the flat house (Step 6, #125). After build_keepsakes.py
# --save. Only the desktop's room shows them: the phone's picture ends before the door and the bookcase's top.
#   sh art/scripts/render-keepsakes-2d.sh
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
LOG=$(mktemp)
IDS=door_folder__rest,photo_frame__rest,tv__rest
for mood in ${MOODS:-lamplit daylight}; do
  "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- \
    --artboard desktop --mood "$mood" --samples 256 --skip-plate --only door_folder,photo_frame,tv 2>&1 | grep -E "^DONE|^RENDERED|SKIP|Error|Traceback" | cut -c1-200 | tee "$LOG"
  grep -q "^DONE" "$LOG" && ! grep -qE "Error|Traceback" "$LOG" || { echo "FAILED: $mood"; exit 1; }
  npx tsx scripts/compose-house2d.ts desktop "$mood" --only "$IDS"
done
npx tsx scripts/layout-frames.ts --new "$IDS"
npx tsx scripts/hit-shapes.ts --only "$IDS"
echo "KEEPSAKES 2D DONE"
