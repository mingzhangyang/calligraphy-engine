# Document format (schema 1)

`CalligraphyDocument` is plain JSON data: `schemaVersion`, `engineVersion`, unchanged `sourceText`, unsigned 32-bit `seed`, `canvas`, `style`, effective `settings`, and ordered `glyphs`. Each glyph contains `id`, grapheme `text`, `sourceIndex`, zero-based `column`, center `x/y`, `size`, clockwise `rotation`, `scaleX/scaleY`, `locked`, and optional `variantId`. Compose generates IDs from source offsets; IDs are unique within a document but are not durable identity across source edits. Current compose initializes scales to 1 and locks to false. The codec preserves edited transforms, locks and variants without re-composing.

## Geometry

Canvas dimensions, margin, font size and coordinates use the same unitless logical units. Origin is top-left, x increases right and y down. `(x,y)` is the center of the untransformed logical em square; size is its side in logical units, not visible ink height or a font metric. Apply scale about that center, then rotate clockwise in degrees about the same center, then position. `logicalBounds` returns the axis-aligned box enclosing that transformed square. Actual font contours and their bearings can exceed it; this is not ink geometry.

## Text and reading order

`Intl.Segmenter` with grapheme granularity segments the original Unicode string, so supplementary Han, variation selectors and combining marks are not split. `sourceIndex` is a UTF-16 **offset into the original string**, not a segmentation unit; slicing from it by `text.length` retrieves the grapheme. Exact segmentation can vary with runtime Unicode/ICU version. Validation uses the current runtime's segmentation, so a document using a different Unicode version can be rejected rather than silently changed; schema 1 does not pin a Unicode version.

CRLF, CR and LF each start the next column, including leading, trailing and consecutive empty columns. Newlines appear in `sourceText`, not as glyphs. Spaces, ideographic spaces and tabs each consume one slot and are retained as glyphs; other whitespace and control characters are rejected. Punctuation is an ordinary grapheme with a full slot; no hanging punctuation or vertical punctuation substitution is implemented. Glyph array order is source reading order, top to bottom then right to left. There is no automatic line wrapping. Array order, not spatial coordinates, is authoritative: the validator does not require edited positions to remain in column lanes or sorted by x/y.

## Validation and JSON API

```ts
const result = validateDocument(untrustedValue); // { valid: true, document } or { valid: false, issues }
const json = serializeDocument(document);         // throws DocumentError on invalid data
const restored = deserializeDocument(json);        // parses and validates; does not re-compose
```

The validated result is an independent snapshot in stable field order. Numeric negative zero is canonicalized to zero, as it is in JSON; compose also emits canonical zeros. Identical data serializes identically regardless of input property order. `DocumentError.issues` contains machine-readable codes, paths and messages; malformed JSON and duplicate object keys are rejected. The JSON parser accepts schema 1 only. Unknown fields are rejected at every level rather than discarded; optional `variantId` must be absent or a non-empty string. When validating JavaScript objects directly, objects must have the local `Object.prototype` or a null prototype and contain only enumerable own string data properties; accessors, symbols, extra array properties and sparse arrays are rejected without invoking getters or `toJSON`.

The validator checks required fields, known styles, unique non-empty IDs, boolean locks, finite numbers, positive canvas/glyph sizes and scales, the same canvas/settings ranges as compose, a usable margin, exact grapheme coverage, UTF-16 offsets, explicit columns and source order. It checks rotated logical bounds against the **canvas**, with the same per-axis tolerance as compose: the smaller of 1e-8 logical units and 1e-12 times that canvas dimension. This prevents a fixed tolerance from overwhelming tiny canvases. It does not require the original margin or lane after edits, detect ink collisions, resolve glyph resources, compare against the original lock state or grade aesthetics. It also does not establish that system fonts contain the text. These checks do not replace resource/license verification.

## Versions and migrations

`schemaVersion` versions the data contract; `engineVersion` identifies the layout implementation and is independent of schema or assets. `deserializeDocument` is the version gate. Schema 1 is the first and only defined format, so there is no older migration to perform. Version 1 passes through validation; unsupported historical or future versions report `UNSUPPORTED_VERSION`, never guessed defaults or a silent downgrade. When a real next schema is defined, implement an explicit version-to-version migration with archived fixtures, validate both source and result, preserve positions and source text, and test unsupported versions. A stored placement is authoritative even if a newer engine would compose differently.

M1-A provider resolutions carry resource IDs, revisions and content hashes, but schema 1 does not store the full reference. Neither document nor engine version pins external assets. Future document versions may add versioned `resources` and `decorations` for font/glyph assets, inscriptions and seals, with explicit migration rules. No import/save UI is included in M1-B.

## M2-A planning metadata

`composeArtwork` returns a schema 1 `document` and a separate `plan`. Only the document is handled by the schema 1 codec. Its actual glyph positions survive serialization, but the artwork format, four individual margins, column rectangles and reservations do not. The document's `settings.margin` records the minimum margin used by planning. Preserve the planning options separately if re-planning is needed; future document versions must explicitly model and migrate this information before claiming a complete planning round trip.
