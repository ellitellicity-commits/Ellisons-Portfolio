#!/bin/sh
# The flat house with its front door's trim lapped over the frame and a sill (owner, 2026-12-23). After seal_door.py
# --save. The room behind the layers, and the layers whose own picture takes in the door's corner: they carried its old
# dark gap over the new door (found by comparing each layer with the plate). The phone's room does not show the door.
#   sh art/scripts/render-seal-2d.sh [--layers]    --layers: the plates are rendered already
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
LOG=$(mktemp)
IDS=bridge__rest,mailbox__closed,mailbox__flap_open,mailbox__letter_out,mailbox__flag_up,engine__path_05,engine__path_06,engine__path_07
for mood in lamplit daylight; do
  render() { "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- \
    --artboard desktop --mood "$mood" "$@" 2>&1 | grep -E "^DONE|^RENDERED|SKIP|Error|Traceback" | cut -c1-200 | tee "$LOG"
    grep -q "^DONE" "$LOG" && ! grep -qE "Error|Traceback" "$LOG" || { echo "FAILED: $mood"; exit 1; }; }
  [ "$1" = --layers ] || render --reference --only none
  render --skip-plate --only "$IDS"
  npx tsx scripts/compose-house2d.ts desktop "$mood" --only "plate,$IDS"
done
npx tsx scripts/layout-frames.ts --again "daylight:$IDS" "lamplit:$IDS"
echo "SEAL 2D DONE"
