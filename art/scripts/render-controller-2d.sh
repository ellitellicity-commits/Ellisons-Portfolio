#!/bin/sh
# Step 5, object 4 (#80): renders the controller for the flat house, at rest and pressed again (it has a
# status light now) and its new frames: the light lit, the sticks leaning eight ways. As
# render-blocks-2d.sh: one job after another, only these layers. scene.blend is only read.
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
IDS=controller__rest,controller__pressed,controller__lit
for k in 0 1 2 3 4 5 6 7; do IDS=$IDS,controller__stick_$k; done
for artboard in desktop phone; do
  for mood in lamplit daylight; do
    "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- \
      --artboard "$artboard" --mood "$mood" --skip-plate --only "$IDS" 2>&1 | grep -E "^DONE|SKIP|Error|Traceback" || true
    npx tsx scripts/compose-house2d.ts "$artboard" "$mood" --only "$IDS"
  done
done
npx tsx scripts/layout-frames.ts
echo "CONTROLLER 2D DONE"
