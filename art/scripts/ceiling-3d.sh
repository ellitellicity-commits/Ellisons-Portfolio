#!/bin/sh
# The ceiling light and its switch (owner, 2026-12-23, #101): build them, bake the light they give on its own, measure
# what the things outside the maps get, write the files. One Blender job at a time; stops at the first failure.
set -e
cd "$(dirname "$0")/../.."
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
LOG=$(mktemp)
run() { script=$1; want=$2; shift 2; "$B" -b scene.blend --scene Room --python "art/scripts/$script" -- "$@" > "$LOG" 2>&1 || true
  grep -E "^(LIGHTS|CEILING|CEILINGLIGHT|CEILINGSHEEN|LID|HIDDEN|ENCODED|PLACE|SAVED)" "$LOG" || true
  if ! grep -qE "^$want" "$LOG" || grep -qE "Traceback|Insufficient Memory" "$LOG"; then echo "FAILED: $script $*"; tail -15 "$LOG"; exit 1; fi; }
S=${SAMPLES:-1024}
[ "$1" = "--baked" ] || {
  run build_ceiling_light.py SAVED --save
  rm -f art/textures/bake/ceiling*.noisy.exr
  for pass in light gloss; do
    run bake_lightmaps.py CEILING --ceiling --pass $pass --samples $S
    run bake_lightmaps.py CEILING --ceiling --lid-open --objects "^toybox__(front|back|sides|floor|lid)$" --keep-up "^toybox__lid$" --pass $pass --samples $S
    run bake_lightmaps.py CEILING --ceiling --objects "^bridge$" --hide "^bridge__engine" --pass $pass --samples $S
  done
}
"$B" -b --factory-startup --python art/scripts/denoise_lightmaps.py -- --only "${KEYS:-ceiling_shell_on,ceiling_props_on,ceilinggloss_shell_on,ceilinggloss_props_on}" 2>&1 | grep -E "DENOISED|Error|Traceback"
for pass in light gloss; do run bake_lightmaps.py ENCODED --encode-only --ceiling --pass $pass; done
run bake_lightmaps.py PLACE --places
npx tsx scripts/optimize-glb.ts --only lights --lightmaps --maps "^ceiling" | tail -14
echo "CEILING 3D DONE"
