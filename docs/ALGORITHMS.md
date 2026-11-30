# Composition algorithms

## M0 implementation

Explicit lines define right-to-left lanes. Within each, Mulberry32 generates two seeded phases. A low-frequency sine controls a correlated horizontal axis and its derivative controls rotation. A second slow sine controls rhythmic scale and spacing; flowing uses a smaller scale modulation and formal is regular. `freedom`, `sizeVariation`, and `rhythm` are bounded [0,1] controls; formal intentionally ignores them, and spacing rhythm affects rhythmic style. A centered rotated em square bounds each placement; its axis-aligned bounds must fit the lane and safe canvas. Advance uses that rotated extent plus a positive gap. Each glyph, including a space, is retained in reading order. Failure is explicit rather than automatic shrink or wrap. This is not glyph ink collision, visual weight measurement, or optimization. M1-B snapshots text and canvas inputs once, shares grapheme segmentation and scale-aware boundary tolerance with the document validator, and canonicalizes numeric negative zero; the fixed six-decimal layout fixtures preserve the existing geometry.


## M2-A global planning

`composeArtwork` first selects a rectangular canvas preset (hanging scroll, square, handscroll or a two-column couplet) or a caller-supplied custom canvas. Four independent margins define the safe rectangle. Explicitly requested inscription and seal reservations, plus up to four total caller-specified rectangular regions, occupy parts of that rectangle. Regions must be positive, non-overlapping and fully inside the safe area. Nothing is reserved implicitly.

The planner enumerates rectangles formed by safe-area and reservation edges, rejects intersections, and tries them in deterministic descending-area order, with fixed tie breaks. It accepts the first rectangle in which the actual seeded layout fits; a larger but too-short rectangle does not mask a smaller feasible one. This deliberately conservative single-rectangle search may report insufficient space when a non-rectangular arrangement could fit. It is bounded by four reservations and is not an aesthetic optimizer or ink-collision algorithm. No font-size shrinking or automatic wrapping occurs.

The chosen rectangle is divided into equal-width right-to-left lanes; empty and unequal-length columns are retained, and short columns are top-aligned without vertical stretching. A couplet requires exactly two non-empty columns and reserves 12% of the main rectangle as a central gutter. Standard optional reservations use a left inscription strip and a bottom-left square for the seal; callers can supply their own non-overlapping rectangles. Debug guides show these areas but no inscription or seal is drawn. Curved fan geometry is not implemented and is not represented as a rectangular fan preset.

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

## Future style system (M2-C)

Styles describe composition independently of the selected font. Target six distinct presets: formal (端庄), spacious (疏朗), flowing (飘逸), rhythmic (跌宕), archaic (古拙) and unrestrained (奔放). Candidate controls include `axisDrift`, `sizeVariation`, `spacingVariation`, `rotationRange`, `aspectVariation`, `rhythmStrength`, `alignmentStrength`, `interlocking`, `asymmetry` and `whitespace`; specialized rules and weights can be introduced as needed. These names are design candidates, not additional M0 API fields. M0 supports only the three existing styles and controls described above.
