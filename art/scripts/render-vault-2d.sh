#!/bin/sh
# Step 5, object 5 (#80): renders the V.A.U.L.T. block again where it lies now (move_vault.py), for the flat
# house: at rest, lifting and lifted. As render-blocks-2d.sh: one job after another, only these layers; then
# the toys' tap shapes are traced again. scene.blend is only read.
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
IDS=block_vault__rest,block_vault__lift,block_vault__lifted
for artboard in desktop phone; do
  for mood in lamplit daylight; do
    "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- \
      --artboard "$artboard" --mood "$mood" --skip-plate --only "$IDS" 2>&1 | grep -E "^DONE|SKIP|Error|Traceback" || true
    npx tsx scripts/compose-house2d.ts "$artboard" "$mood" --only "$IDS"
  done
done
"$BLENDER" -b scene.blend --scene House2D --python art/scripts/export_spots.py -- block_vault 2>&1 | grep -E "^SPOT|Error|Traceback"
npx tsx scripts/layout-frames.ts
npx tsx scripts/hit-shapes.ts --toys --again
echo "VAULT 2D DONE"
