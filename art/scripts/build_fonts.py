"""Web font subsets for the site (DESIGN.md, Typography; ARCHITECTURE.md, Performance budgets).

Reads the OFL source fonts in art/fonts/ and writes small WOFF2 files to public/fonts/:
only the weights the CSS uses, only Latin and Latin Extended-A, plus the punctuation the
copy needs. Kalam keeps only the letters of "COMING SOON!". "Forge Pencil", for the photo stories, is
Gaegu Bold worn into pencil on paper (pencil_font.py), fetched only when the photos are pointed at or opened.

Needs fontTools and brotli. Run it with the repo-local venv:
    python3 -m venv .cache/fontvenv && .cache/fontvenv/bin/pip install fonttools brotli
    .cache/fontvenv/bin/python art/scripts/build_fonts.py

It then checks every character in the built pages is covered by the body and heading
fonts, so a new name or symbol in the content never falls back to a system font unseen.
"""

import glob
import io
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

from pencil_font import rename, roughen

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "art/fonts"
OUT = ROOT / "public/fonts"

# Basic Latin, Latin-1, Latin Extended-A, general punctuation (dashes, quotes, ellipsis,
# bullets), euro, trademark, arrows, minus.
LATIN = "U+0020-007E,U+00A0-017F,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212"

# What the stories may use; main() checks they stay inside it.
PENCIL_CHARS = "U+0020-007E,U+00A0,U+00E9,U+2013,U+2018-201D,U+2026"

# The arcade letters: capitals, small letters, figures and what the menu's names need.
ARCADE = "".join(map(chr, range(0x20, 0x7F))) + "\u2019"

# (output name, source file, axis limits or None for a static font, unicodes or text)
FACES = [
    ("nunito", "Nunito[wght].ttf", {"wght": (400, 800)}, LATIN, None),
    ("nunito-italic", "Nunito-Italic[wght].ttf", {"wght": (400, 700)}, LATIN, None),
    ("bagel-fat-one", "BagelFatOne-Regular.ttf", None, LATIN, None),
    ("fredoka-600", "Fredoka[wdth,wght].ttf", {"wght": 600, "wdth": 100}, LATIN, None),
    ("jetbrains-mono-500", "JetBrainsMono[wght].ttf", {"wght": 500}, LATIN, None),
    ("kalam-coming-soon", "Kalam-Regular.ttf", None, None, "COMING SOON!"),
    ("forge-arcade", "PressStart2P-Regular.ttf", None, None, ARCADE),  # the arcade title of the laptop's game (#97), the controller's menu (#100)
    ("forge-pencil", "Gaegu-Bold.ttf", None, PENCIL_CHARS, None),  # the photo stories (#94)
]


def build(name, src, limits, unicodes, text):
    font = TTFont(SRC / src, lazy=False)
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk"]
    opts.name_IDs = ["*"]  # keep the copyright and license notices
    opts.notdef_outline = True
    opts.hinting = False
    opts.desubroutinize = True
    sub = subset.Subsetter(opts)
    if text:
        sub.populate(text=text)
    else:
        sub.populate(unicodes=subset.parse_unicodes(unicodes))
    sub.subset(font)
    if limits:  # after subsetting: fewer glyphs to instance
        font = instancer.instantiateVariableFont(font, limits)
    if name == "forge-arcade":
        rename(font, "Forge Arcade")  # (its licence keeps the name for the whole, unchanged font)
    if name == "forge-pencil":
        roughen(font, step=0.02, wear=0.009, flecks=0.55)
        rename(font, "Forge Pencil")
    buf = io.BytesIO()
    font.flavor = "woff2"
    font.save(buf)
    out = OUT / f"{name}.woff2"
    out.write_bytes(buf.getvalue())
    return out, len(buf.getvalue())


def covered(path):
    return set(TTFont(path).getBestCmap())


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sizes = {}
    for name, src, limits, unicodes, text in FACES:
        out, n = build(name, src, limits, unicodes, text)
        sizes[name] = n
        print(f"{out.relative_to(ROOT)}  {n / 1024:.1f} KB")

    heading = sizes["bagel-fat-one"] / 1024
    print(f"heading font {heading:.1f} KB (budget about 35 KB)")

    # Coverage. The content file is ours: every character must be in Nunito. The built pages also
    # carry fetched GitHub text (README excerpts), which may hold symbols Nunito lacks: those
    # fall back to a system font, so they are only reported.
    body = covered(OUT / "nunito.woff2")

    def gaps(text):
        text = re.sub(r"<script[\s\S]*?</script>|<style[\s\S]*?</style>", "", text)
        return sorted({ord(c) for c in text if ord(c) > 0x20 and c.isprintable() and ord(c) not in body})

    fmt = lambda cs: " ".join(f"U+{c:04X} {chr(c)}" for c in cs)
    own = gaps((ROOT / "content/site.ts").read_text(encoding="utf-8"))
    pages = [Path(p) for p in glob.glob(str(ROOT / "dist/**/*.html"), recursive=True)]
    fetched = [c for c in gaps("".join(p.read_text(encoding="utf-8") for p in pages)) if c not in own]
    if fetched:
        print("note: fetched text uses characters Nunito lacks (system font for these):", fmt(fetched))
    if own:
        print("not in the Nunito subset (content/site.ts):", fmt(own))
        sys.exit(1)
    # (unhandled characters in a story would show in a system font, in the middle of the handwriting)
    pencil = covered(OUT / "forge-pencil.woff2")
    told = "".join(m.group(2) for m in re.finditer(r"story: (['\"])(.*)\1,\n", (ROOT / "content/photos.config.ts").read_text(encoding="utf-8")))
    odd = sorted({ord(c) for c in told if ord(c) not in pencil})
    if odd or not told:
        print("not in the pencil font (content/photos.config.ts):", fmt(odd))
        sys.exit(1)
    print("coverage OK: every character in content/site.ts is in the Nunito subset")

if __name__ == "__main__":
    main()
