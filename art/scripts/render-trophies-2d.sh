#!/bin/sh
# Step 5, object 11 (#80): the trophies' moves in the flat house's close-up of the shelf, for both artboards
# and both moods, one job after another. scene.blend is only read. Extra arguments go to the render.
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
for artboard in desktop phone; do
  for mood in lamplit daylight; do
    "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_trophy_frames.py -- \
      --artboard "$artboard" --mood "$mood" "$@" 2>&1 | grep -E "^FRAMES|Error|Traceback" || true
  done
done
npx tsx scripts/compose-trophy-frames.ts
echo "TROPHIES 2D DONE"
