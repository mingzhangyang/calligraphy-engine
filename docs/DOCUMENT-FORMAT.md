# Document format (M0 schema 1)

`CalligraphyDocument` is plain JSON data: `schemaVersion`, `engineVersion`, unchanged `sourceText`, unsigned 32-bit `seed`, `canvas`, `style`, effective `settings`, and ordered `glyphs`. Glyphs contain stable-within-source `id` (derived from source offset), grapheme `text`, `sourceIndex`, zero-based `column`, center `x/y`, `size`, clockwise `rotation`, `scaleX/scaleY`, `locked`, and optional `variantId`. Current compose sets scales to 1 and locks to false. IDs can change when source text before a grapheme changes; they are not durable identity across edits. M0 does not yet implement a parser, migrations or lock-aware re-layout.

## Geometry

Canvas dimensions, margin, font size and coordinates use the same unitless logical units. Origin is top-left, x increases right and y down. `(x,y)` is the center of the untransformed logical em square; size is its side in logical units, not visible ink height or a font metric. Apply scale about that center, then rotate clockwise in degrees about the same center, then position. `logicalBounds` returns the axis-aligned box enclosing that transformed square. SVG rendering uses a centered text anchor and dominant baseline; real font metrics, bearings and fallback can exceed logical bounds. M0 confines logical bounds, not ink.

## Text and reading order

`Intl.Segmenter` with grapheme granularity segments the original Unicode string, so supplementary Han, variation selectors and combining marks are not split. `sourceIndex` is a UTF-16 **offset into the original string**, not a segmentation unit; slicing from it by `text.length` retrieves the grapheme. This supports interoperable JavaScript indexing while avoiding code-unit splitting. Exact Unicode segmentation may vary with runtime Unicode/ICU version; reproducibility assumes the same segmentation implementation/version, and is not a cross-runtime pixel guarantee.

CRLF, CR and LF each start the next column, including leading, trailing and consecutive empty columns. Newlines are represented in `sourceText`, not as glyphs. Spaces, ideographic spaces and tabs each consume one normal slot and are retained as glyphs; other whitespace and control characters are rejected. Punctuation is an ordinary grapheme with a full slot; no hanging punctuation or vertical punctuation substitution is implemented. Glyph array order is source reading order: top to bottom within a column, then next column to its left. There is no automatic line wrapping. Spatial coordinates are not the canonical source order.

## Versions and serialization

JSON serialization preserves the document as data; all emitted numeric fields are finite and sizes positive. The schema version describes the data contract and will require explicit validation/migrations when it changes. `engineVersion` identifies the layout implementation, independent of schema version; a seed alone is insufficient to reproduce across algorithm or Unicode-version changes. M1-A provider resolutions carry independent resource IDs, revisions and content hashes, but schema 1 does not store the full reference: document schema and engine versions do not version external assets. A stored placement is the authoritative layout, so renderers must not recompute it. Resolve missing resources explicitly, never silently change a variant. M0 only tests JSON round trips and ships no import validator.

## Planned extensions (not part of schema 1)

Future documents may include explicit versioned `resources` and `decorations` for font/glyph assets, inscriptions and seals. These are not required or emitted by M0. Define validation and migration rules before extending the schema; test finite coordinates, positive dimensions/scales, valid bounds, preserved source graphemes and reading order, and serialization round trips. The engine must not silently drop, duplicate or reorder source text.
