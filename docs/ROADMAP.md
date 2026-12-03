# Roadmap

## Goal

**Turn Chinese text into a complete, editable calligraphy artwork whose composition reads as calligraphy, not typesetting.**

The engine composes; it does not write strokes. A licensed calligraphic font supplies the glyph shapes, and the engine decides how those glyphs relate in space: axis, size, spacing, tilt, whitespace, inscription and seal. Every decision is deterministic, explainable and editable.

Calligraphy is the only product line until v0.1. Seal composition, downstream application integration and stroke/brush generation are deferred (see [Later](#later-not-scheduled)).

## v0.1 definition of done

v0.1 is reached when all of the following hold:

1. **Complete artwork.** Studio and the SDK turn plain text (including punctuation and long passages) into a hanging scroll, square, handscroll or couplet with automatic column breaking, an inscription and a seal mark, rendered in an openly licensed calligraphic font.
2. **Ink-aware composition.** Placement uses measured glyph ink (bounds, area, centroid), not em squares: ink centroids follow the column axis, glyph size responds to ink weight, spacing follows real ink extents, and adjacent columns may interleave without ink collision.
3. **Measured improvement.** On a fixed review set, reviewers prefer the v0.1 composition over the uniform `formal` baseline in a documented majority of side-by-side comparisons, and preset parameters are calibrated against statistics measured from reference works.
4. **Editable.** Users can move, scale, rotate and lock individual glyphs, recompose the unlocked remainder, undo/redo, save/load JSON and export SVG and PNG.
5. **Shippable.** The engine is published to npm as `0.1.0` with documented API, a consumer smoke test, core ≤50 KiB gzip (fonts excluded), and a typical ≤100-character composition in ≤200 ms on desktop after fonts load.

## Working rules

- **No compatibility promise before v0.1.** The document schema, API and stored coordinates may change in any batch. Fixtures are regenerated on intentional algorithm changes and reviewed visually in the PR; they guard against *unintended* change, not against change.
- **Each batch ends with a visible result.** Every algorithm batch updates the Studio comparison and the fixed visual samples so the effect can be judged by eye.
- **Human judgment is the reference.** Numeric scores are diagnostics. A change that improves a score but looks worse is a regression.
- Core stays free of DOM/Canvas/browser globals; measurement and font loading live in adapters. Licenses are verified for every font and reference image before use.

## Completed

| Batch | Result | PR |
|---|---|---|
| M0 | Workspace, strict SDK, deterministic vertical prototype, Studio, CI | [#1](https://github.com/mingzhangyang/calligraphy-engine/pull/1) |
| M1-A | Glyph provider contract, missing-glyph handling, SVG/Canvas renderers | [#3](https://github.com/mingzhangyang/calligraphy-engine/pull/3) |
| M1-B | Document validation and serialization | [#4](https://github.com/mingzhangyang/calligraphy-engine/pull/4) |
| M2-A | Artwork formats, margins, inscription/seal reservations | [#6](https://github.com/mingzhangyang/calligraphy-engine/pull/6) |
| M2-B | Continuous column axis and coupled size/spacing rhythm | [#8](https://github.com/mingzhangyang/calligraphy-engine/pull/8) |
| M2-C | Six configurable style presets | [#9](https://github.com/mingzhangyang/calligraphy-engine/pull/9) |

Current limitation: composition treats every glyph as an identical em square, so size and spacing variation comes from a seeded wave rather than from the characters themselves. Closing that gap is the purpose of M3.

## M3 — Composition that sees the glyphs

### M3-0 Simplify before building

Remove pre-release compatibility weight so later batches can change the algorithm freely.

- Single document schema; drop schema-1 loading/migration and the M2-B floating-point preservation branch.
- One composition entry point (`composeArtwork`); `compose` becomes a thin wrapper or is removed.
- Move public types out of `index.ts` so modules no longer import from the package entry.
- Trim docs to decisions and constraints; state the no-compatibility rule in README.

**Done when:** CI passes, behavior for current presets is unchanged except where documented, and engine source shrinks.

### M3-1 Calligraphic font and ink metrics

- Load one or more openly licensed calligraphic fonts in Studio (candidates: Ma Shan Zheng, Zhi Mang Xing, Long Cang, LXGW WenKai — verify each license before use). Fonts are loaded by Studio, never bundled in the core.
- Define `GlyphMetrics` in em units: ink bounding box, ink area ratio, ink centroid, plus an explicit `unknown` state. Unknown is never treated as zero ink.
- Add a measurement adapter that rasterizes glyphs on a caller-supplied canvas, with a cache keyed by font and grapheme. The core accepts metrics as input data and falls back to em squares explicitly when they are missing.
- Fixtures: synthetic metrics for unit tests; one measured snapshot of the chosen font for regression.

**Done when:** Studio renders in the calligraphic font, debug view overlays measured ink boxes and centroids, and the core composes with or without metrics.

### M3-2 Metric-driven composition

- **Centroid on axis:** position each glyph so its ink centroid, not its em center, lies on the column axis.
- **Size from ink weight:** glyph scale responds to ink area; the style decides the direction and strength. The seeded wave becomes a secondary smoothing term.
- **Spacing from ink extents:** vertical gaps measure between actual ink bounds of neighboring glyphs.
- Styles become combinations of these behaviors plus the existing axis/rhythm controls.

**Done when:** tests cover each rule with synthetic metrics, and the Studio comparison and fixed samples show the M3-2 result next to M2-C for the same text.

### M3-3 Reference statistics and review loop

- Annotate a small set of public-domain reference works (license and provenance recorded): per-glyph position and size, column axis, gaps.
- Measure distributions — size vs. ink weight, axis drift, gap variation — and calibrate the presets against them, documenting the source of each value.
- Studio A/B view: same text, two engine configurations side by side. Define a fixed review set (five-/seven-character verse, couplet, prose, repeated characters) and a short review protocol; record results in the PR.

**Done when:** every preset value has a documented source, and the first review round is recorded.

### M3-4 Complete artwork

- Automatic column breaking from format, font size and text length; explicit line breaks still force a new column.
- Punctuation handling: omitted by default (traditional practice), optionally kept.
- Inscription: render caller-supplied author/date text (with optional sexagenary-year helper) as a smaller column in the reserved region.
- Seal: render a simple placeholder mark (square, text, color) in the reserved seal region. Real seal composition is out of scope.

**Done when:** pasting a poem with punctuation and no line breaks produces a finished-looking artwork in each format.

## M4 — Refine, edit, ship

| Batch | Scope | Done when |
|---|---|---|
| M4-A Interleaving | Per-glyph occupancy masks; allow adjacent columns to interleave (穿插) within a clearance; detect ink collisions | Mask/collision tests; samples show tighter but collision-free columns |
| M4-B Local optimization | Explainable soft scores (axis smoothness, balance, whitespace, rhythm) with bounded deterministic search over the M3 result | Score breakdown exposed in debug view; search stays within the time budget; review shows no regression |
| M4-C Editing | Per-glyph move/scale/rotate, locks, recompose the unlocked remainder, undo/redo in Studio | Locked glyphs never move; edit tests; interactive at 60 FPS |
| M4-D Release 0.1 | Save/load JSON, SVG/PNG export, API docs, npm publish, consumer smoke test, size and timing measured | All v0.1 criteria above are met |

## Later (not scheduled)

Kept as direction only; none of this starts before v0.1.

- **Brush and paper rendering:** procedural ink density, paper texture and edge effects in the renderer layer.
- **Glyph variants:** multiple licensed shapes per character chosen by context, so repeated characters differ.
- **Seal composition strategy:** whole-impression layout of 1–9 characters inside a seal boundary, reusing the ink metrics and collision tools. Downstream seal applications integrate only through a released SDK version.
- **Integrations:** InkPoem and other applications consume the published SDK.
- **Strokes and models:** stroke representations and learned models, per the [PenGPT research notes](research/PENGPT.md).
