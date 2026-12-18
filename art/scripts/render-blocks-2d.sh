#!/bin/sh
# Step 5, object 2 (#80): renders the building blocks' lifted and tide frames for the flat house, per
# artboard and mood, one job after another, composes only those, and adds them to the committed
# layouts. The plate and every other layer stay as they are. scene.blend is only read.
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
IDS=$(for b in golazo26 vault floodnet-jamaica pomodorocritter; do printf 'block_%s__lift,block_%s__lifted,' $b $b; done
  for i in 1 2 3 4 5 6; do printf 'block_floodnet-jamaica__tide_%s,' $i; done)
IDS=${IDS%,}
for artboard in desktop phone; do
  for mood in lamplit daylight; do
    "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- \
      --artboard "$artboard" --mood "$mood" --skip-plate --only "$IDS" 2>&1 | grep -E "^DONE|SKIP|Error|Traceback" || true
    npx tsx scripts/compose-house2d.ts "$artboard" "$mood" --only "$IDS"
  done
done
npx tsx scripts/layout-frames.ts
echo "BLOCKS 2D DONE"
