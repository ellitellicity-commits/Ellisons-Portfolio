"""Turns a clean handwriting font into pencil on paper (owner, 2026-12-22, #94: "a font that
highlights those rough edges of writing"). Used by build_fonts.py.

Every outline is walked in short steps and pushed in and out by a fine noise, as the tooth of the
paper does to a pencil line, and small flecks of bare paper are left inside the strokes. It is in the
letters themselves, so it is sharp at any zoom and costs nothing while the story writes itself in.
Seeded: the same file comes out every time.
"""

import math
import random

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen


def _flat(glyphset, name, step):
    """The glyph's contours as closed polylines, a point about every `step` units."""
    pen = DecomposingRecordingPen(glyphset)
    glyphset[name].draw(pen)
    contours, cur = [], []

    def curve(f, a, b):
        n = max(1, round(math.dist(a, b) / step))
        cur.extend(f(i / n) for i in range(1, n + 1))

    for op, args in pen.value:
        if op == "moveTo":
            cur = [args[0]]
        elif op == "lineTo":
            a, b = cur[-1], args[0]
            curve(lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), a, b)
        elif op == "qCurveTo":
            pts = list(args)
            if pts[-1] is None:  # no on-curve point at all
                pts = pts[:-1]
                start = ((pts[-1][0] + pts[0][0]) / 2, (pts[-1][1] + pts[0][1]) / 2)
                cur = [start]
                pts.append(start)
            a = cur[-1]
            for i, c in enumerate(pts[:-1]):
                b = pts[i + 1] if i == len(pts) - 2 else ((c[0] + pts[i + 1][0]) / 2, (c[1] + pts[i + 1][1]) / 2)
                curve(lambda t, a=a, b=b, c=c: tuple((1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k] for k in (0, 1)), a, b)
                a = b
        elif op == "curveTo":
            a, (c, d, b) = cur[-1], args
            curve(lambda t: tuple((1 - t) ** 3 * a[k] + 3 * t * (1 - t) ** 2 * c[k] + 3 * t * t * (1 - t) * d[k] + t ** 3 * b[k] for k in (0, 1)), a, b)
        elif op in ("closePath", "endPath"):
            if len(cur) > 1 and math.dist(cur[0], cur[-1]) > step * 1.5:
                a, b = cur[-1], cur[0]
                curve(lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), a, b)
            if len(cur) > 1 and math.dist(cur[0], cur[-1]) < step * 0.5:
                cur = cur[:-1]
            if len(cur) > 2:
                contours.append(cur)
    return contours


def _area(c):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(c, c[1:] + c[:1])) / 2


def _winding(p, contours):
    w = 0
    for c in contours:
        for a, b in zip(c, c[1:] + c[:1]):
            if (a[1] <= p[1]) != (b[1] <= p[1]):
                if (a[0] + (p[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) > p[0]:
                    w += 1 if b[1] > a[1] else -1
    return w


def roughen(font, step=0.016, wear=0.0065, flecks=1.0, seed=94):
    """`step` and `wear` in ems; `flecks` scales how much bare paper shows in the strokes."""
    em = font["head"].unitsPerEm
    rng = random.Random(seed)
    glyphset, glyf = font.getGlyphSet(), font["glyf"]
    done = {}
    for name in font.getGlyphOrder():
        contours = _flat(glyphset, name, step * em)
        if not contours:
            continue
        outer = max(contours, key=lambda c: abs(_area(c)))
        sign = 1 if _area(outer) > 0 else -1
        pen = TTGlyphPen(None)
        worn = []
        for c in contours:
            out, push = [], 0.0
            for i, p in enumerate(c):
                a, b = c[i - 1], c[(i + 1) % len(c)]
                d = math.dist(a, b) or 1
                nx, ny = (b[1] - a[1]) / d, (a[0] - b[0]) / d
                push = 0.35 * push + rng.gauss(0, wear * em)  # neighbours lean the same way a little
                push = max(-2.2 * wear * em, min(2.2 * wear * em, push))
                out.append((round(p[0] + nx * push), round(p[1] + ny * push)))
            worn.append(out)
        edge = [p for c in contours for p in c]
        xs, ys = [p[0] for p in edge], [p[1] for p in edge]
        area = abs(sum(_area(c) for c in contours))
        want, tries, holes = int(flecks * area / (0.04 * em) ** 2), 0, []
        while len(holes) < want and tries < want * 40:
            tries += 1
            p = (rng.uniform(min(xs), max(xs)), rng.uniform(min(ys), max(ys)))
            r = rng.uniform(0.010, 0.019) * em
            if not _winding(p, contours) or min(math.dist(p, q) for q in edge) < r * 0.75:
                continue
            if any(math.dist(p, q) < r + s + 0.006 * em for q, s in holes):
                continue
            holes.append((p, r))
            k, turn = rng.choice((3, 4, 4, 5)), rng.uniform(0, 6.28)
            worn.append([(round(p[0] + r * rng.uniform(0.7, 1.4) * math.cos(turn - sign * i * 6.283 / k)), round(p[1] + r * rng.uniform(0.6, 1.1) * math.sin(turn - sign * i * 6.283 / k))) for i in range(k)])
        for c in worn:
            pen.moveTo(c[0])
            for p in c[1:]:
                pen.lineTo(p)
            pen.closePath()
        done[name] = pen.glyph()
    for name, g in done.items():
        glyf[name] = g
        g.recalcBounds(glyf)
        adv, _ = font["hmtx"][name]
        font["hmtx"][name] = (adv, getattr(g, "xMin", 0))


def rename(font, family):
    """A changed font goes by its own name (SIL OFL 1.1); the copyright and license notices stay."""
    ps = family.replace(" ", "")
    for rec in list(font["name"].names):
        if rec.nameID in (1, 4, 16):
            rec.string = family
        elif rec.nameID == 6:
            rec.string = f"{ps}-Regular"
        elif rec.nameID == 3:
            rec.string = f"{ps};2026"
        elif rec.nameID in (2, 17):
            rec.string = "Regular"
