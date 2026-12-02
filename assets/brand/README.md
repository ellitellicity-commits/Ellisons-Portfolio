# Brand assets: Runonrise

Runonrise (R.I.S.E CRM) is the company Ellison co-founded. The owner approved using its name and logo on the Runonrise hero folder (issue #3, 2026-12-02).

| File | What it is | Size |
|---|---|---|
| `runonrise-mark.png` | the three-sail mark only, transparent background, in its original gradient | 632 × 744 px |
| `runonrise-app-tile-dark.png` | the dark app tile (`#0B0914`) with the mark, transparent outside the rounded tile | 1324 × 1324 px |

## Where they came from

- Source: `Runonrise_AppIcons.pdf` (owner's file in `Portfolio Pictures/References/`). The PDF is **not** committed.
- The PDF contains a single embedded raster (JPEG, 3600 × 1920 at 288 ppi), not vector paths. `pdftocairo -svg` only wraps that raster, so a true vector SVG is not possible from this source. These PNGs are the highest resolution available: they come from the largest copy of the mark (the big dark tile).
- Extraction (2026-12-02): the dark tile was isolated by its color against the page; the mark was separated from the tile's background (`#0B0914`). Interior pixels keep their exact source colors. Only the anti-aliased edge pixels were un-mixed from the dark background, so the mark has clean edges on any color. No redrawing, recoloring, filtering or restyling.
- No metadata (EXIF, location, text chunks) in either file.

## Reference colors (sampled from the source, for documentation only)

- Dark tile: `#0B0914`. Indigo tile (the folder color): `#1B158F`.
- Gradient down the tallest sail, top to bottom: `#F7C13A` amber, `#FE902E` orange, `#F74B71` pink, `#D029AA` magenta, `#7F2EE2` purple, `#4A40DF` indigo, `#322BB5` deep indigo.

## Rules

- Use the files as they are. Don't redraw, recolor, outline, add effects to or distort the mark. Scale uniformly only.
- The mark appears only on the Runonrise hero folder and its panel (see DESIGN.md, "Scoped theme: Runonrise").
- If a vector master turns up (SVG, AI, Figma), it replaces these PNGs. Raise an issue in Project 1 when it does.
