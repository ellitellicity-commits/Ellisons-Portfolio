#!/bin/sh
# #101: the 3D room with its front door shut, its curtains (open and drawn) and the island outside its window.
# After shut_door.py --save. Bakes the light twice, open and drawn, the way rebake-train-3d.sh does (the toy box's
# inside with its lid open, and the track without its engine, patched in after), then the files. The maps' UVs stay
# as they are, so only the room's shell is exported again (its door). scene.blend is saved once, by the outside.
set -e
cd "$(dirname "$0")/../.."
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
run() { script=$1; shift; "$B" -b scene.blend --scene Room --python "art/scripts/$script" -- "$@" 2>&1 \
  | grep -E "^(LIGHTMAP|GLOSSMAP|DRAWN|LID|HIDDEN|ENCODED|  .*rug|EXPORTED|ISLAND|TRIS|PLACE|PANO|BAKED|SAVED)|Error|Traceback" || true; }

for state in "" "--drawn"; do
  for pass in light gloss; do
    echo "== ${state:-open} $pass"
    run bake_lightmaps.py --keep-uv $state --pass $pass
    run bake_lightmaps.py $state --lid-open --objects "^toybox__(front|back|sides|floor|lid)$" --keep-up "^toybox__lid$" --pass $pass --samples 2048
    run bake_lightmaps.py $state --objects "^bridge$" --hide "^bridge__engine" --pass $pass
  done
done
echo "== denoise (the new bakes are the source: the old noisy copies move aside)"
mkdir -p art/textures/bake/previous-noisy
for f in art/textures/bake/*.noisy.exr; do [ -e "$f" ] && mv "$f" art/textures/bake/previous-noisy/; done
"$B" -b --factory-startup --python art/scripts/denoise_lightmaps.py 2>&1 | grep -E "DENOISED|Error|Traceback|moved" || true
for state in "" "--drawn"; do for pass in light gloss; do run bake_lightmaps.py --encode-only $state --pass $pass; done; done
echo "== files"
run bake_lightmaps.py --places
run export_glb.py --only room-shell
run build_outside_3d.py --samples 256
run build_outside_3d.py --export --save
npx tsx scripts/optimize-glb.ts --only room-shell,outside --lightmaps 2>&1 | tail -20
echo "WINDOW 3D DONE"
