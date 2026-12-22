#!/bin/sh
# Step 5, object 12 (#80): the papers' moves in the flat house's close-up of the desk, for both artboards and
# both moods, one job after another. scene.blend is only read. Extra arguments go to the render.
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
for artboard in desktop phone; do
  for mood in lamplit daylight; do
    "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_desk_frames.py -- \
      --artboard "$artboard" --mood "$mood" "$@" 2>&1 | grep -E "^FRAMES|Error|Traceback" || true
  done
done
npx tsx scripts/compose-trophy-frames.ts desk
echo "DESK 2D DONE"
