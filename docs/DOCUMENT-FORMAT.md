# Document format (schemas 1 and 2)

`CalligraphyDocument` is plain JSON data: `schemaVersion`, `engineVersion`, unchanged `sourceText`, unsigned 32-bit `seed`, `canvas`, `style`, effective `settings`, and ordered `glyphs`. Schema 2 also includes `styleProfile`. Each glyph contains `id`, grapheme `text`, `sourceIndex`, zero-based `column`, center `x/y`, `size`, clockwise `rotation`, `scaleX/scaleY`, `locked`, and optional `variantId`. Compose generates IDs from source offsets; IDs are unique within a document but are not durable identity across source edits. Current compose initializes scales to 1 and locks to false. The codec preserves edited transforms, locks and variants without re-composing.

## Geometry

Canvas dimensions, margin, font size and coordinates use the same unitless logical units. Origin is top-left, x increases right and y down. `(x,y)` is the center of the untransformed logical em square; size is its side in logical units, not visible ink height or a font metric. Apply scale about that center, then rotate clockwise in degrees about the same center, then position. `logicalBounds` returns the axis-aligned box enclosing that transformed square. Actual font contours and their bearings can exceed it; this is not ink geometry.

## Text and reading order

`Intl.Segmenter` with grapheme granularity segments the original Unicode string, so supplementary Han, variation selectors and combining marks are not split. `sourceIndex` is a UTF-16 **offset into the original string**, not a segmentation unit; slicing from it by `text.length` retrieves the grapheme. Exact segmentation can vary with runtime Unicode/ICU version. Validation uses the current runtime's segmentation, so a document using a different Unicode version can be rejected rather than silently changed; neither schema pins a Unicode version.

CRLF, CR and LF each start the next column, including leading, trailing and consecutive empty columns. Newlines appear in `sourceText`, not as glyphs. Spaces, ideographic spaces and tabs each consume one slot and are retained as glyphs; other whitespace and control characters are rejected. Punctuation is an ordinary grapheme with a full slot; no hanging punctuation or vertical punctuation substitution is implemented. Glyph array order is source reading order, top to bottom then right to left. There is no automatic line wrapping. Array order, not spatial coordinates, is authoritative: the validator does not require edited positions to remain in column lanes or sorted by x/y.

## Validation and JSON API

```ts
const result = validateDocument(untrustedValue); // { valid: true, document } or { valid: false, issues }
const json = serializeDocument(document);         // throws DocumentError on invalid data
const restored = deserializeDocument(json);        // parses and validates; does not re-compose
```

The validated result is an independent snapshot in stable field order. Numeric negative zero is canonicalized to zero, as it is in JSON; compose also emits canonical zeros. Identical data serializes identically regardless of input property order. `DocumentError.issues` contains machine-readable codes, paths and messages; malformed JSON and duplicate object keys are rejected. The JSON parser accepts schemas 1 and 2. Unknown fields are rejected at every level rather than discarded; optional `variantId` must be absent or a non-empty string. When validating JavaScript objects directly, objects must have the local `Object.prototype` or a null prototype and contain only enumerable own string data properties; accessors, symbols, extra array properties and sparse arrays are rejected without invoking getters or `toJSON`.

The validator checks required fields, known styles, unique non-empty IDs, boolean locks, finite numbers, positive canvas/glyph sizes and scales, the same canvas/settings ranges as compose, a usable margin, exact grapheme coverage, UTF-16 offsets, explicit columns and source order. It checks rotated logical bounds against the **canvas**, with the same per-axis tolerance as compose: the smaller of 1e-8 logical units and 1e-12 times that canvas dimension. This prevents a fixed tolerance from overwhelming tiny canvases. It does not require the original margin or lane after edits, detect ink collisions, resolve glyph resources, compare against the original lock state or grade aesthetics. It also does not establish that system fonts contain the text. These checks do not replace resource/license verification.

## Versions and migrations

`schemaVersion` versions the data contract; `engineVersion` identifies the layout implementation and is independent of schema or assets. `deserializeDocument` validates schema 1 or 2 and returns the original version; unsupported versions report `UNSUPPORTED_VERSION`. Schema 1 accepts the three historical styles and has no profile. Schema 2 accepts all six styles and requires `styleProfile`, either a complete bounded profile or `null` when unknown. Newly composed documents use schema 2 with a complete profile and engine version `0.0.0-m2c`. Older readers that support only schema 1 will reject schema 2 rather than silently discard the new data.

`migrateDocument(document)` explicitly upgrades a validated schema 1 snapshot to schema 2. It preserves the original engine version, text, glyph positions, transforms, locks and variants, and sets `styleProfile` to `null`: older documents did not record these values, and the migration does not infer a reconstruction recipe. Migrating a schema 2 document returns a detached validated snapshot. Neither loading nor migration recomposes. A stored placement is authoritative even if a newer engine would compose differently.

M1-A provider resolutions carry resource IDs, revisions and content hashes, but neither schema stores the full reference. Neither document nor engine version pins external assets. Future document versions may add versioned `resources` and `decorations` for font/glyph assets, inscriptions and seals, with explicit migration rules. No import/save UI is included in this batch.

## M2-A planning metadata

`composeArtwork` returns a document and a separate `plan`. Only the document is handled by the codec. Its actual glyph positions and, in schema 2, style profile survive serialization, but the artwork format, four individual margins, column rectangles and reservations do not. The document's `settings.margin` records the minimum margin used by planning. Preserve the planning options separately if re-planning is needed; future document versions must explicitly model and migrate this information before claiming a complete planning round trip.
