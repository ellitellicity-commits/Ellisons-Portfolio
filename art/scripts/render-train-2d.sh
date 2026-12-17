#!/bin/sh
# #76: re-renders the 2D house for the oval train track (art/scripts/build_train_track.py), per artboard
# and mood: the plate (the toy pile was cleared round the loop), plate__bridge (the engine's base), the
# reference, the bridge and the engine's lap; then every other layer whose region overlaps the bridge's
# (its with/without shadow is taken against the new plate), then the LinkedIn glyph. Hours: run it in
# the background (caffeinate). Then patch only the changed entries into src/generated/house2d-layout*.json
# (a fresh export_layout.py brings back entries the committed layout leaves out; the house JS budget
# counts the layout).
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
r() { "$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_2d.py -- "$@" 2>&1 | grep -E "SKIP|Error|Traceback" || true; }

for artboard in desktop phone; do
  for mood in lamplit daylight; do
    echo "== $artboard $mood: plate, reference, bridge, engine"
    r --artboard "$artboard" --mood "$mood" --reference --only bridge,engine "$@"
    overlap=$(python3 - "$artboard" "$mood" <<'EOF'
import json, sys
m = json.load(open(f"art/exports/house2d/raw/{sys.argv[1]}/{sys.argv[2]}/manifest.json"))["layers"]
b = m["bridge__rest"]["rect"]
hit = [k for k, e in m.items() if e["group"] not in ("bridge", "engine", "door")
       and e["rect"][0] < b[2] and b[0] < e["rect"][2] and e["rect"][1] < b[3] and b[1] < e["rect"][3]]
print(",".join(sorted(hit)))
EOF
)
    echo "== $artboard $mood: overlapping layers: $overlap"
    [ -n "$overlap" ] && r --artboard "$artboard" --mood "$mood" --skip-plate --only "$overlap" "$@"
    npx tsx scripts/compose-house2d.ts "$artboard" "$mood" --check 2>&1 | grep -E "check|composed|first view|Error" || true
  done
done
"$BLENDER" -b scene.blend --scene House2D --python art/scripts/render_glyphs.py -- --only linkedin 2>&1 | grep -E "DONE|Error|Traceback" || true
npx tsx scripts/compose-glyphs.ts 2>&1 | tail -2
echo "TRAIN 2D DONE"
