#!/bin/sh
# Step 5, object 3 (#80): renders the crocheted flasks' blink and lean for the flat house, as
# render-blocks-2d.sh does the blocks': per artboard and mood, one job after another, only these
# frames composed and added to the committed layouts. scene.blend is only read.
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
IDS=flask_paper__blink,flask_paper__lean,flask_ra__blink,flask_ra__lean
for artboard in desktop phone; do
  for mood in lamplit daylight; do
    "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- \
      --artboard "$artboard" --mood "$mood" --skip-plate --only "$IDS" 2>&1 | grep -E "^DONE|SKIP|Error|Traceback" || true
    npx tsx scripts/compose-house2d.ts "$artboard" "$mood" --only "$IDS"
  done
done
npx tsx scripts/layout-frames.ts
echo "FLASKS 2D DONE"
