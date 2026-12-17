#!/bin/sh
# #76: the 3D room after the oval train track (art/scripts/build_train_track.py), once build_realtime.py
# --only bridge and bake_realtime.py --only bridge (and --diffuse-colour --only bridge) have run:
# the bridge's colliders, both lightmap sets in full (the bridge is new in the props set's UVs, and the
# rug's light changed where the pile was cleared and the track now casts shadow), the toy box's open
# inside patched in again, the denoise, the GLBs of every lightmapped group, the pile, and the web files.
# Hours: run it in the background (caffeinate). Each step saves scene.blend; reload it in any open
# Blender window afterwards.
set -e
cd "$(dirname "$0")/../.."
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
run() { script=$1; shift; "$B" -b scene.blend --scene Room --python "art/scripts/$script" -- "$@" 2>&1 \
  | grep -E "^(COLLIDERS|LIGHTMAP|GLOSSMAP|UV_lightmap|LID|EXPORTED|SAVED|PILE|ENCODED|RE-ENCODED)|Error|Traceback" || true; }

echo "== colliders"
run build_colliders.py --save
echo "== lightmaps (diffuse), both sets, both moods"
run bake_lightmaps.py --save
echo "== sheen, both sets, both moods"
run bake_lightmaps.py --pass gloss --save
echo "== the toy box's inside, lid open"
run bake_lightmaps.py --lid-open --objects "^toybox__(front|back|sides|floor|lid)$" --keep-up "^toybox__lid$" --samples 2048
run bake_lightmaps.py --lid-open --objects "^toybox__(front|back|sides|floor|lid)$" --keep-up "^toybox__lid$" --pass gloss --samples 2048
echo "== denoise (the new bakes are the source: the old noisy copies move aside)"
mkdir -p art/textures/bake/previous-noisy
for f in art/textures/bake/*.noisy.exr; do mv "$f" art/textures/bake/previous-noisy/; done
"$B" -b --factory-startup --python art/scripts/denoise_lightmaps.py 2>&1 | grep -E "DENOISED|Error|Traceback" || true
run bake_lightmaps.py --encode-only
run bake_lightmaps.py --encode-only --pass gloss
echo "== GLBs"
run export_glb.py --only room-shell,furniture,extras,toybox,folderbox,mailbox,bridge
run export_pile.py --save
npm run room3d 2>&1 | tail -15
echo "TRAIN 3D DONE"
