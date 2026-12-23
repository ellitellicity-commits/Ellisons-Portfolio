"""The block intros' props as pictures (build_block_intros.py; #100), used by both views (src/house/BlockIntro.tsx).

    /Applications/Blender.app/Contents/MacOS/Blender -b scene.blend --python art/scripts/render_block_intros.py [-- --only ball_1,star]

Each alone on a clear ground, in a soft even light that suits both of the room's. The football and the coin at several
turns, to be shown as they fly. Writes art/exports/house2d/raw/intros/<name>.png. Reads the scene, never saves it.
"""
import sys

sys.path.insert(0, "/Users/eldigardonaz/Portfolio-Forge/art/scripts")
from toy_parts import shoot  # noqa: E402

ONLY = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else None
OUT = "/Users/eldigardonaz/Portfolio-Forge/art/exports/house2d/raw/intros"
# name: (object, turn (degrees), width and height (m), px wide, middle's height (m))
SHOTS = {
    **{f"ball_{i + 1}": ("ball", (20 + i * 38, i * 24, 12), 0.115, 0.115, 420, 0) for i in range(4)},
    **{f"confetti_{i}": (f"confetti_{i}", (28, 0, 24), 0.02, 0.02, 64, 0) for i in (1, 2, 3)},
    **{f"coin_{i + 1}": ("coin", (0, 0, a), 0.027, 0.027, 200, 0) for i, a in enumerate((8, 42, 72, 100))},
    "satellite": ("satellite", (-8, 14, -16), 0.17, 0.11, 560, 0),
    "drop": ("drop", (0, 0, 0), 0.022, 0.032, 72, 0.002),
    **{f"sea_{i}": (f"sea_{i}", (0, 0, 0), 0.6, 0.15, 1500, 0.06) for i in (1, 2, 3)},
    **{f"critter_{m}": (f"critter_{m}", (6, 0, 0), 0.15, 0.115, 620, 0) for m in ("sleepy", "awake", "glowing")},
    "star": ("star", (10, 0, 14), 0.032, 0.032, 160, 0),
}
shoot(SHOTS, OUT, "blockintro__", ONLY)
print("INTROS DONE", flush=True)
