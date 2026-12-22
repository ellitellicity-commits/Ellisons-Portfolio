#!/bin/sh
# After refine_trophies.py (#80): everything in the flat house that shows the two ThunderHacks trophies, for
# both artboards and moods, one job after another: the shelf in the room, its close-up, and their moves.
# scene.blend is only read.
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
b() { "$BLENDER" -b scene.blend --scene House2D --python "$@" 2>&1 | grep -E "^DONE|^FRAMES|SKIP|Error|Traceback" || true; }
for artboard in desktop phone; do
  for mood in lamplit daylight; do
    b art/scripts/render_closeup.py -- --closeup trophy_shelf --artboard "$artboard" --mood "$mood"
    b art/scripts/render_trophy_frames.py -- --artboard "$artboard" --mood "$mood" --only trophy_1_cup,trophy_2_bolt,shelf
    b art/scripts/render_2d.py -- --artboard "$artboard" --mood "$mood" --skip-plate --only trophy_shelf__rest
    npx tsx scripts/compose-house2d.ts "$artboard" "$mood" --only trophy_shelf__rest
    echo "RENDERED $artboard $mood"
  done
done
npx tsx scripts/compose-closeups.ts --only trophy_shelf
npx tsx scripts/compose-trophy-frames.ts
echo "TROPHY FIXES 2D DONE"
