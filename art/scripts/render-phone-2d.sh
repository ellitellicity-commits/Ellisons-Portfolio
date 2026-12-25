#!/bin/sh
# The phone's room seen from a new place (build_cameras.py, CAM_house2d_phone; owner, 2026-12-25): the room behind, every layer
# the house uses, both moods, one job after another; then the places, the outlines and the toy box's letters. scene.blend is
# only read. MOODS=daylight picks one; --layout: only the last part.
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
LAYERS=toybox__closed,toybox__hover,toybox__open,mailbox__closed,mailbox__flap_open,mailbox__letter_out,mailbox__flag_up,folder_box__rest,trophy_shelf__rest,papers_education__rest,papers_education__slid,papers_interests__rest,papers_interests__slid,desk_laptop__rest,desk_laptop__turned,bridge__rest,engine__parked,block_golazo26__rest,block_vault__rest,block_floodnet-jamaica__rest,block_pomodorocritter__rest,flask_paper__rest,flask_ra__rest,controller__rest,photo_prints__rest,controller__pressed,toybox__open_f04,toybox__open_f08,toybox__open_f12,engine__path_01,engine__path_02,engine__path_03,engine__path_04,engine__path_05,engine__path_06,engine__path_07,engine__path_08,engine__path_09,engine__path_10,engine__path_11,engine__path_12,engine__path_13,engine__path_14,engine__path_15,engine__path_16,welcome_note__rest,engine__path_17,engine__path_18,engine__path_19,engine__path_20,engine__path_21,engine__path_22,engine__path_23,block_golazo26__lift,block_golazo26__lifted,block_vault__lift,block_vault__lifted,block_floodnet-jamaica__tide_1,block_floodnet-jamaica__tide_2,block_floodnet-jamaica__tide_3,block_floodnet-jamaica__tide_4,block_floodnet-jamaica__tide_5,block_floodnet-jamaica__tide_6,block_floodnet-jamaica__lift,block_floodnet-jamaica__lifted,block_pomodorocritter__lift,block_pomodorocritter__lifted,flask_paper__blink,flask_paper__lean,flask_ra__blink,flask_ra__lean,controller__lit,controller__stick_0,controller__stick_1,controller__stick_2,controller__stick_3,controller__stick_4,controller__stick_5,controller__stick_6,controller__stick_7,photo_prints__stack,photo_prints__fan_1,photo_prints__fan_2,photo_prints__shuffle_1,photo_prints__shuffle_2,tv__rest,photo_frame__rest,nameplate__closed,nameplate__hover
# (only what can be pressed at rest has an outline: the frames in between would weigh on the page: 90 KB)
OUTLINED=toybox__closed,toybox__hover,toybox__open,mailbox__closed,mailbox__flap_open,mailbox__letter_out,mailbox__flag_up,folder_box__rest,trophy_shelf__rest,papers_education__rest,papers_education__slid,papers_interests__rest,papers_interests__slid,desk_laptop__rest,desk_laptop__turned,bridge__rest,block_golazo26__rest,block_vault__rest,block_floodnet-jamaica__rest,block_pomodorocritter__rest,flask_paper__rest,flask_ra__rest,controller__rest,photo_prints__rest,controller__pressed,toybox__open_f04,toybox__open_f08,toybox__open_f12,welcome_note__rest,tv__rest,photo_frame__rest
if [ "$1" != --layout ]; then
  for mood in ${MOODS:-lamplit daylight}; do
    LOG=$(mktemp)
    "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- \
      --artboard phone --mood "$mood" --reference --only "$LAYERS,desk" 2>&1 | grep --line-buffered -E "^DONE|^RENDERED|SKIP|Error|Traceback" | cut -c1-160 | tee "$LOG"
    grep -q "^DONE" "$LOG" && ! grep -qE "Error|Traceback" "$LOG" || { echo "FAILED: $mood"; exit 1; }
    npx tsx scripts/compose-house2d.ts phone "$mood" --only "plate,$LAYERS"
  done
fi
"$BLENDER" -b scene.blend --scene House2D --python art/scripts/export_layout.py -- --view phone --new tv__rest,photo_frame__rest 2>&1 | grep -E "^wrote|Error|Traceback"
"$BLENDER" -b scene.blend --scene House2D --python art/scripts/export_print_quads.py -- --artboard phone 2>&1 | grep -E "^QUADS|Error|Traceback" | cut -c1-80
npx tsx scripts/layout-frames.ts
npx tsx scripts/hit-shapes.ts --phone --only "$OUTLINED"
npx tsx scripts/hit-shapes.ts --phone --toys --again
npx tsx scripts/hit-shapes.ts --phone --desk
npx tsx scripts/build-engraving-mask.ts
echo "PHONE 2D DONE"
