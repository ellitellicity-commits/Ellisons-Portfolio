#!/bin/sh
# Step 6 (#125): the TV, the framed photo and the folder in the 3D room: their own file, and the shade they throw on the
# wall, the door and the bookcase, patched into the light maps (every state: curtains open and drawn, the ceiling light).
# One Blender job at a time; stops at the first failure.   [--baked: from the denoiser on]
set -e
cd "$(dirname "$0")/../.."
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
LOG=$(mktemp)
run() { script=$1; want=$2; shift 2; "$B" -b scene.blend --scene Room --python "art/scripts/$script" -- "$@" > "$LOG" 2>&1 || true
  grep -E "^(PART|EXPORTED|LIGHTMAP|GLOSSMAP|DRAWN|CEILING|ENCODED|SETTLE|PLACE)" "$LOG" || true
  if ! grep -qE "^$want" "$LOG" || grep -qE "Traceback|Insufficient Memory" "$LOG"; then echo "FAILED: $script $*"; tail -15 "$LOG"; exit 1; fi; }
D=art/textures/bake
OBJECTS='^(door|room_enclosure__(beadboard|rail|skirting)_right|bookcase.*|books.*)$'
[ "$1" = "--baked" ] || {
  run export_keepsakes.py EXPORTED
  mkdir -p $D/before-keepsakes
  # the patch goes over the bakes as they came, before the denoiser
  for f in $D/*.noisy.exr; do cp "$f" "${f%.noisy.exr}.exr"; mv "$f" $D/before-keepsakes/; done
  cp $D/*.png $D/*.json $D/before-keepsakes/
  for state in "" --drawn --ceiling; do for pass in light gloss; do
    echo "== ${state:-open} $pass"
    run bake_lightmaps.py "[A-Z]*(MAP|LIGHT|SHEEN)" $state --objects "$OBJECTS" --pass $pass --samples 1024
  done; done
}
"$B" -b --factory-startup --python art/scripts/denoise_lightmaps.py 2>&1 | grep -E "DENOISED|Error|Traceback"
for state in "" --drawn --ceiling; do for pass in light gloss; do run bake_lightmaps.py ENCODED --encode-only $state --pass $pass; done; done
# only where they changed it: the finished maps hold work that no bake has
run settle_keepsakes_light.py "SETTLE DONE"
run bake_lightmaps.py PLACE --places
npx tsx scripts/optimize-glb.ts --only keepsakes --lightmaps | tail -24
echo "KEEPSAKES 3D DONE"
