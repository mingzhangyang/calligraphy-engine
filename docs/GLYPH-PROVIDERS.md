# Glyph providers

M1-A exports a platform-neutral `GlyphProvider` and a resolver. No font, historical glyph library, font parser, ink analysis or concrete resource provider ships with the SDK. A provider supplies an ordered list of font-backed variants for a grapheme and collection:

```ts
interface GlyphProvider {
  id: string;
  list(request: { grapheme: string; collectionId: string }): Promise<readonly GlyphVariant[]>;
}
```

Each variant contains a `ref` (`providerId`, `collectionId`, `resourceId`, `revision`, `contentHash`), a `license` (`id`, `source`, optional `attribution`), and a `fontFamily`. All identifying fields and license source must be nonempty; provider and collection IDs must match the request. Metadata is supplied by the provider: the SDK does **not** verify hashes, provenance, font coverage or licensing rights. The application must verify permissions for use, modification, extraction and redistribution separately. Art and font licenses are independent of the MIT code license. No license identifier alone grants rights.

The application must load/register the corresponding font and ensure its family and shaping actually produce the requested grapheme and variant. Rendering with a family name is not proof of a glyph's existence: the system may silently use another font. M1-A cannot inspect font coverage or force a specific OpenType alternate; a provider may only advertise variants it can map to usable font families. The returned resource metadata is an ephemeral resolution, not embedded artwork or a pinned version in schema 1 or 2 documents. A future document format will need full immutable refs and verified content hashes for portable replay.

## Resolution and missing glyphs

```ts
const resolution = await resolveGlyphs(document, provider, { collectionId: 'my-library' });
const svg = renderSVG(document, { resolution });
renderCanvas(document, canvasContext, { resolution });
```

`resolveGlyphs` snapshots placement identities, variant requests and resolution options before the first asynchronous lookup. It queries in that snapshot's document order and caches each distinct grapheme only for that call. The first returned variant is selected unless `placement.variantId` requests a `resourceId`; providers must return a stable preference order. An empty result or absent requested ID produces a `MissingGlyphError` containing every unresolved placement, source offset and reason. Provider exceptions propagate. Missing spaces also require an explicit provider result or fallback; slots are never silently removed.

An application may explicitly pass `fallbackFontFamily` to `resolveGlyphs`. The returned `missing` diagnostics still identify every fallback and each affected `glyphs` entry is marked `fallback: true`. Fallback font coverage remains unknown. Each resolved entry records its placement ID, grapheme, source offset and original `requestedVariantId` (including `undefined`), independently of the selected resource or fallback. Both renderers reject stale or incomplete resolutions when these identities change, including a changed or removed variant request. Geometry-only edits can reuse a resolution. A pinned variant without an explicit resolution is rejected. Without any provider resolution, rendering uses a caller-selected system font (default `serif`) and **cannot diagnose missing system glyphs**. This is the route used by Studio.

Persistent caches are deferred. A future cache must include provider/collection/resource/revision/content hash and analysis parameters, enforce resource licenses and memory limits, and invalidate when bytes, analysis version or mask resolution change. Future providers may wrap OpenType, individual historical rubbings, SVG paths, transparent bitmaps or user libraries. M3-A will specify ink bounds, area, centroid and occupancy masks with units, precision and provenance; an absent mask means unknown, not empty ink. Browser decoding belongs in adapters, with no required network service.
