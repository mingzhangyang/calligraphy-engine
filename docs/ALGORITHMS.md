# Composition algorithms

## Original M0 implementation

Explicit lines define right-to-left lanes. The original layout used seeded sine waves sampled at each glyph index for drift, rotation, scale and spacing. M1-B added input snapshots, shared grapheme segmentation and scale-aware boundary tolerance. M2-B replaces that layout for newly composed documents, as described below; saved placements remain authoritative.


## M2-A global planning

`composeArtwork` first selects a rectangular canvas preset (hanging scroll, square, handscroll or a two-column couplet) or a caller-supplied custom canvas. Four independent margins define the safe rectangle. Explicitly requested inscription and seal reservations, plus up to four total caller-specified rectangular regions, occupy parts of that rectangle. Regions must be positive, non-overlapping and fully inside the safe area. Nothing is reserved implicitly.

The planner enumerates rectangles formed by safe-area and reservation edges, rejects intersections, and tries them in deterministic descending-area order, with fixed tie breaks. It accepts the first rectangle in which the actual seeded layout fits; a larger but too-short rectangle does not mask a smaller feasible one. This deliberately conservative single-rectangle search may report insufficient space when a non-rectangular arrangement could fit. It is bounded by four reservations and is not an aesthetic optimizer or ink-collision algorithm. No font-size shrinking or automatic wrapping occurs.

The chosen rectangle is divided into equal-width right-to-left lanes; empty and unequal-length columns are retained, and short columns are top-aligned without vertical stretching. A couplet requires exactly two non-empty columns and reserves 12% of the main rectangle as a central gutter. Standard optional reservations use a left inscription strip and a bottom-left square for the seal; callers can supply their own non-overlapping rectangles. Debug guides show these areas but no inscription or seal is drawn. Curved fan geometry is not implemented and is not represented as a rectangular fan preset.

## M2-B continuous flow and coupled rhythm

Each column gets two deterministic Mulberry32 phases, including empty columns. At vertical coordinate `y`, let `u = (y - laneTop) / fontSize`. A shared, smooth, bounded signal is `p(u) = 0.75 sin(0.55u + phase) + 0.25 sin(0.275u + phase2)`. The column axis is `x(y) = laneCenter + drift * p(u)`; the glyph's clockwise rotation is the negative arctangent of the axis derivative. Thus the glyph's vertical axis follows the tangent in canvas coordinates. The path has no per-glyph independent jitter. Flowing and rhythmic use maximum drift of 0.27 and 0.10 em respectively, scaled by `freedom`. A conservative bound based on maximum size and rotation reduces drift when necessary to fit the lane. If the actual glyph still does not fit, composition reports insufficient space; it never shrinks the requested font to make it fit.

The same `p` controls size at each glyph center and the gap at its lower logical edge. Size modulation is at most 0.08 em in flowing and 0.24 em in rhythmic, scaled by `sizeVariation`. The base gap is 0.13 em, with modulation of at most 0.04 em in flowing and 0.10 em in rhythmic, scaled by `rhythm`; it is always positive. Formal remains straight, uniform and independent of these controls and the seed. Studio enables the rhythm control for flowing as well as rhythmic.

Because size and rotation depend on the actual center, a bounded bisection finds the first center where the rotated logical box clears the previous cursor. The specified signal and amplitudes make `y - extent(y)` strictly increasing. Bounds and spacing use rotated em squares, not ink, and each column stays in its own lane. Non-representable geometry or a placement outside the lane fails explicitly. This is a deterministic geometric model, not a semantic pause detector, ink-weight model or aesthetic optimizer. M2-B changed the old M0 layouts and identified its documents as `0.0.0-m2b`; stored positions continue to load without re-composition.

## Hard and soft constraints

Hard constraints are preservation of source graphemes and reading order, canvas boundary and, when implemented, locked object positions/transforms. A solution violating one is invalid. Soft objectives include smooth flow, rhythmic density, balance, meaningful whitespace and visual relationships among glyphs. The weights are style and context dependent. Algorithmic scores are only proxies for aesthetic judgement and cannot directly represent real calligraphic artistic quality.

## Technical path

1. **Global planning:** choose format, margins, columns, reading direction and candidate regions using text length and canvas aspect. Support unequal column lengths without stretching short columns to fill the artwork. Reserve space for seals and inscriptions only when modeled explicitly.
2. **Continuous axes:** represent each column by a bounded spline or low-frequency path, use tangent/curvature for placement and orientation, and constrain continuity between neighbors and column separation.
3. **Correlated rhythm:** produce reproducible, band-limited or autoregressive sequences for scale and advance, coupled to axis phase, local context, visual ink weight and semantic pauses where available; avoid independent jitter. Keep minimum clearance and order hard constraints.
4. **Visual weight:** normalize ink area and centroid by em size, account for per-glyph mass and transform to canvas coordinates. Blank/unknown glyphs need explicit fallback confidence.
5. **Occupancy collisions:** rasterize ink into resolution-identified masks in glyph coordinates, transform into a shared grid and test intersections or distances with explicit precision and padding. Broad-phase bounding boxes precede narrow-phase mask tests. Never confuse logical boxes with actual ink.
6. **Negative space:** analyze connected whitespace and gaps between neighboring masks; reward varied but intentional breathing room and avoid unwanted isolated holes. Weight by direction and context.
7. **Global and local optimization:** produce a feasible initial layout, evaluate multiple soft objectives and use bounded, deterministic candidate search or optimization. Expose flow, rhythm, balance, harmony, negative-space, collision and stability components, costs/weights and run budgets; do not imply a scalar score is artistic truth.
8. **Locked local recomposition:** freeze locked transforms exactly; preserve source order and boundaries; optimize an affected neighborhood with stable outside anchors. Report infeasibility without moving locks or silently discarding text.
9. **Contextual variants:** retrieve licensed variants with stable identities and provenance, then rank their shapes against neighbors, rhythm and remaining whitespace. Search jointly with placement under bounded cost and a seeded tie-breaker; missing variants use an explicit fallback.

Test determinism, feasibility, adversarial glyphs and locks as well as fixed visual examples. Compare actual visual outcomes with human feedback; no aesthetic proxy substitutes for it.

## M2-C style system

Styles control composition independently of font selection. `STYLE_NAMES` and immutable `STYLE_PRESETS` expose six named profiles: formal (端庄), spacious (疏朗), flowing (飘逸), rhythmic (跌宕), archaic (古拙) and unrestrained (奔放). Names describe intended visual tendencies, not guarantees of artistic quality. The original three preset values preserve M2-B geometry for the same inputs and runtime.

| Preset | Axis drift | Size variation | Spacing variation | Base spacing |
|---|---:|---:|---:|---:|
| formal | 0 | 0 | 0 | 0.13 |
| spacious | 0.04 | 0.04 | 0.02 | 0.30 |
| flowing | 0.27 | 0.08 | 0.04 | 0.13 |
| rhythmic | 0.10 | 0.24 | 0.10 | 0.13 |
| archaic | 0.07 | 0.14 | 0.04 | 0.22 |
| unrestrained | 0.32 | 0.30 | 0.12 | 0.16 |

`compose` and `composeArtwork` accept a `styleProfile` object containing any subset of these values; omitted fields use the selected preset. Values are finite and bounded; invalid or unknown fields produce `INVALID_INPUT`. Schema 2 saves the full resolved profile alongside the existing settings.

| Profile field | Range | Effect |
|---|---:|---|
| `axisDrift` | 0–0.35 em | Maximum axis amplitude before multiplying by `freedom`; lane width can reduce it. |
| `sizeVariation` | 0–0.30 | Maximum fractional size modulation, multiplied by the existing `settings.sizeVariation`. |
| `spacingVariation` | 0–0.12 em | Maximum gap modulation, multiplied by `rhythm`. |
| `baseSpacing` | 0.13–0.40 em | Unmodulated gap; even maximum variation leaves a positive gap. |

The existing `freedom`, `sizeVariation` and `rhythm` inputs remain independent multipliers in [0,1]. Overrides can change even formal's default zero variation. Studio exposes the six presets, these multipliers and base spacing; choosing a preset resets base spacing to its default. Other profile fields can be overridden through the SDK. No aspect-ratio, ink, interlocking or aesthetic scoring controls are claimed in this batch.
