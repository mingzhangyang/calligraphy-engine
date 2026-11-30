# Roadmap

Each batch is intended as a small, focused PR. Dependencies are prerequisites, not promises of release dates. M0 was merged in [PR #1](https://github.com/mingzhangyang/calligraphy-engine/pull/1); M1-A in [PR #3](https://github.com/mingzhangyang/calligraphy-engine/pull/3); M1-B in [PR #4](https://github.com/mingzhangyang/calligraphy-engine/pull/4); M2-A in [PR #6](https://github.com/mingzhangyang/calligraphy-engine/pull/6); M2-B in [PR #8](https://github.com/mingzhangyang/calligraphy-engine/pull/8). M2-C is implemented in this batch; M3 and later remain planned. See [the original M0 brief](M0.md) for its initial acceptance targets, not a certification that every target was verified.

| Batch | Goal and scope | Non-goal | Acceptance | Depends on |
|---|---|---|---|---|
| M0 | Infrastructure, strict SDK, deterministic vertical composition prototype, SVG Studio and docs | Real ink and editing | Local checks, fixtures, clear diagnostics and usable preview | — |
| M1-A | Glyph interface and basic renderers; explicit resource metadata and adapters | Outline analysis and shipped font library | Mock provider, missing-glyph behavior and SVG/Canvas contract tests | M0 |
| M1-B | Harden deterministic layout and versioned document validation/serialization | Full editor or global optimization | Versioned round trips, migration/error tests and reproducibility fixtures | M0, M1-A |
| M2-A | Global planning and artwork formats, margins, unequal-length columns and inscription/seal regions | Ink-level avoidance | Feasible planning and format fixtures with diagnostics | M1-B |
| M2-B | Continuous flow and coupled rhythm engine | Multi-objective ink optimizer | Stable smooth axes and rhythm tests/visual comparisons | M2-A |
| M2-C | Explicit, configurable style system with six font-independent target presets (see [algorithms](ALGORITHMS.md)) | Claiming objective artistic quality | Distinguishable reproducible presets and documented controls | M2-B |
| M3-A | Real ink bounds, area, centroid and occupancy masks | Avoidance/optimization | Verified metrics against licensed test assets, precision documented | M1-A, M1-B |
| M3-B | Mask-based ink avoidance and spatial interleaving | Full aesthetic optimizer | Known overlap/clearance cases and feasible-layout diagnostics | M2-B, M3-A |
| M3-C | Explainable composition scores and bounded local optimization | Replacing human aesthetic judgment | Objective breakdown, deterministic bounded search and timing measurements | M2-C, M3-B |
| M4-A | Per-glyph move, scale, rotate and replace with undo/redo | Automatic local recomposition | Editor interaction and document round-trip tests | M1-B, M2-C |
| M4-B | Locks and constrained local recomposition | Moving locked glyphs to force a solution | Locks remain exact, infeasible cases reported, unaffected region stable | M3-C, M4-A |
| M4-C | Save/load, exports, documented SDK v0.1.0 release | Advanced historic libraries | Validated versioned documents, clean JSON/SVG/PNG exports, desktop/mobile verification and tested package | M4-B |
| M5 | Contextual variants, licensed historical glyph libraries, custom glyphs and advanced ink appearance | Assuming all assets are redistributable | Provenance, licenses, contextual selection and fallback tests | M3-A, M4-C |
| M6 | InkPoem and other third-party ecosystem integration via public SDK, plus style plugin design | Dependency on InkPoem source | Independent integration example and compatibility documentation | M4-C; M5 for advanced glyphs |

Visual regression coverage should grow from the existing five- and seven-character poem, couplet and uneven-column fixtures to regulated verse, ci poetry, classical prose, repeated graphemes and mixed traditional/simplified Chinese. Pair human visual assessment with automated hard-constraint tests.

The fixed layout vectors in `fixtures/reproducibility.json` cover the six visual samples in all six styles. Coordinates, sizes and rotations are rounded to six decimals for comparison; source order and metadata are checked exactly. Run `npm run fixtures:reproducibility` only after an intentional algorithm change, then review the resulting vectors and visual samples in the PR. The current Unicode/ICU segmentation and floating-point implementation remain part of the reproducibility assumption. [`fixtures/m2c-style-comparison.svg`](../fixtures/m2c-style-comparison.svg) compares the six presets with the same input; regenerate it with `npm run fixtures:styles`. [`fixtures/m2b-flow-comparison.svg`](../fixtures/m2b-flow-comparison.svg) captures M2-A and M2-B examples. Both use system fonts, so rendering can differ by device.

`fixtures/planning-samples.json` records five format/reservation examples and their six-decimal plans and glyph positions. After an intentional planning change, run `npm run fixtures:planning` and review both the resulting vectors and visual output.
