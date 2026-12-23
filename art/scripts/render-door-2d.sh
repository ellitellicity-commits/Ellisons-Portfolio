#!/bin/sh
# #101: the flat house with its front door shut. After shut_door.py --save. Renders the room behind the layers again,
# and only the layers that stood in the light from the doorway: in daylight one thin beam across the rug, in the
# evening the mailbox and the track beside it (found by comparing the old and new plates). scene.blend is only read.
#   sh art/scripts/render-door-2d.sh [--layers]    --layers: the plates are rendered already
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
LOG=$(mktemp)
DAY=bridge__rest,engine__parked,engine__path_01,engine__path_02,engine__path_07,engine__path_08,engine__path_09
for b in golazo26 vault; do DAY=$DAY,block_${b}__rest,block_${b}__lift,block_${b}__lifted; done
DAY=$DAY,flask_ra__rest,flask_ra__blink,flask_ra__lean,controller__rest,controller__pressed,controller__lit
for k in 0 1 2 3 4 5 6 7; do DAY=$DAY,controller__stick_$k; done
DAY=$DAY,photo_prints__rest,photo_prints__stack,photo_prints__fan_1,photo_prints__fan_2,photo_prints__shuffle_1,photo_prints__shuffle_2
EVENING=bridge__rest,mailbox__closed,mailbox__flap_open,mailbox__letter_out,mailbox__flag_up
for artboard in desktop phone; do
  for mood in lamplit daylight; do
    if [ "$mood" = daylight ]; then ids=$DAY; else ids=$EVENING; fi
    render() { "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- \
      --artboard "$artboard" --mood "$mood" "$@" 2>&1 | grep -E "^DONE|SKIP|Error|Traceback" | cut -c1-200 | tee "$LOG"
      grep -q "^DONE" "$LOG" && ! grep -qE "Error|Traceback" "$LOG" || { echo "FAILED: $artboard $mood"; exit 1; }; }
    [ "$1" = --layers ] || render --reference --only none
    render --skip-plate --only "$ids"
    npx tsx scripts/compose-house2d.ts "$artboard" "$mood" --only "plate,$ids"
  done
done
npx tsx scripts/layout-frames.ts --again "daylight:$DAY" "lamplit:$EVENING"
echo "DOOR 2D DONE"
