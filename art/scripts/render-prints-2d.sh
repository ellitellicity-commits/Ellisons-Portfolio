#!/bin/sh
# Step 5, object 5 (#80): renders the photo prints' new frames for the flat house: the neat stack, the fan
# opening, and the top two prints sliding past each other. As render-blocks-2d.sh: one job after another,
# only these layers. scene.blend is only read.
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
IDS=photo_prints__stack,photo_prints__fan_1,photo_prints__fan_2,photo_prints__shuffle_1,photo_prints__shuffle_2
for artboard in desktop phone; do
  "$BLENDER" -b scene.blend --scene House2D --python art/scripts/export_print_quads.py -- --artboard "$artboard" 2>&1 | grep -E "^QUADS|Error|Traceback" || true
  for mood in lamplit daylight; do
    "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- \
      --artboard "$artboard" --mood "$mood" --skip-plate --only "$IDS" 2>&1 | grep -E "^DONE|SKIP|Error|Traceback" || true
    npx tsx scripts/compose-house2d.ts "$artboard" "$mood" --only "$IDS"
  done
done
npx tsx scripts/layout-frames.ts
echo "PRINTS 2D DONE"
