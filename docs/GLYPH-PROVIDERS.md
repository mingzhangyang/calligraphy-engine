# Glyph providers (design, not yet implemented)

A future platform-neutral provider returns immutable glyph metadata/assets rather than drawing directly. A minimal conceptual contract:

```ts
interface GlyphRequest { grapheme: string; collectionId: string }
interface GlyphRef { providerId: string; collectionId: string; resourceId: string; revision: string; contentHash: string }
interface GlyphMetrics { bounds: Rect; inkArea: number; centroid: Point; mask?: { width: number; height: number; data: Uint8Array } }
interface GlyphVariant { ref: GlyphRef; metrics?: GlyphMetrics; licenseId: string }
interface GlyphProvider { list(request: GlyphRequest): Promise<readonly GlyphVariant[]> }
```

This sketch is not an M0 public API. Coordinates/normalization, mask encoding, asset retrieval and failure types will be specified with implementation. Metrics must declare units, precision and provenance; a missing mask is unknown, not empty ink. Provider IDs and collection/resource IDs are scoped and stable; immutable content hashes identify exact bytes, revision tracks source updates. A document should pin selected variant references and hashes so replacing a resource does not silently alter work.

Providers may wrap OpenType fonts, individual historical rubbings, SVG paths, transparent bitmaps, or user libraries. A browser adapter may parse/decode using platform APIs; the core depends only on abstract data. Fonts and art assets have their own licenses, attribution and redistribution restrictions, independent of the MIT code license. Record source, author, license text/URL, permitted uses and modification/redistribution terms. Never assume a public image or system font permits redistribution or commercial use.

For missing glyphs, return an explicit empty result/diagnostic and let the caller select a documented fallback; never drop or replace text silently. Cache by provider/collection/resource/revision/content hash plus analysis parameters; invalidate on bytes, mask resolution or algorithm changes. Enforce memory limits, avoid caching unlicensed assets beyond allowed terms, and keep resources local unless a user supplies a provider that does otherwise. M0 uses system font rendering only; it bundles no font and cannot ensure identical shapes between devices.

Future asset variants may carry vector artwork or transparent bitmap artwork, together with ink aspect ratio and density derived from documented metrics. The provider sketch above is the conceptual contract; exact asset and analysis interfaces remain an implementation decision. Review font-outline extraction/export and commercial-use rights separately from font availability, and use only appropriately licensed test assets.
