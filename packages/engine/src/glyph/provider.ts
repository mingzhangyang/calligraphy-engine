import type { CalligraphyDocument } from '../index.js';

/** Identifies exact provider-supplied content. Hash verification is the provider's responsibility. */
export interface GlyphResourceRef {
  providerId: string;
  collectionId: string;
  resourceId: string;
  revision: string;
  contentHash: string;
}
export interface GlyphLicense {
  id: string;
  /** Origin of the resource or license record. */
  source: string;
  attribution?: string;
}
export interface GlyphRequest { grapheme: string; collectionId: string }
/** M1-A renders text using a caller-registered font; artwork parsing is not yet supported. */
export interface GlyphVariant {
  ref: GlyphResourceRef;
  license: GlyphLicense;
  fontFamily: string;
}
export interface GlyphProvider {
  id: string;
  /** Return variants in preference order; an empty array explicitly means missing. */
  list(request: GlyphRequest): Promise<readonly GlyphVariant[]>;
}
export interface MissingGlyph {
  placementId: string;
  text: string;
  sourceIndex: number;
  variantId?: string;
  reason: 'missing-glyph' | 'missing-variant';
}
export interface ResolvedGlyph {
  placementId: string;
  text: string;
  sourceIndex: number;
  /** Original variant request, not the selected resource ID. */
  requestedVariantId: string | undefined;
  fontFamily: string;
  /** True only when a caller explicitly requested a fallback. */
  fallback: boolean;
  ref?: GlyphResourceRef;
  license?: GlyphLicense;
}
export interface GlyphResolution {
  glyphs: readonly ResolvedGlyph[];
  missing: readonly MissingGlyph[];
}
export class MissingGlyphError extends Error {
  constructor(public readonly missing: readonly MissingGlyph[]) {
    super(`Unable to resolve ${missing.length} glyph placement(s)`);
    this.name = 'MissingGlyphError';
  }
}
export interface ResolveGlyphOptions {
  collectionId: string;
  /** Opt in to an unverified system-font fallback; missing entries remain in diagnostics. */
  fallbackFontFamily?: string;
}

/** Resolve a snapshot in reading order; cache lookups only for the duration of this call. */
export async function resolveGlyphs(
  document: CalligraphyDocument,
  provider: GlyphProvider,
  options: ResolveGlyphOptions,
): Promise<GlyphResolution> {
  const providerId = provider.id;
  const { collectionId, fallbackFontFamily } = options;
  if (!providerId || !collectionId || (fallbackFontFamily !== undefined && !fallbackFontFamily.trim())) {
    throw new TypeError('provider id, collection id, and any fallback font family must be non-empty');
  }
  // Capture every request before the first await: callers may edit the document in place.
  const placements = document.glyphs.map(({ id, text, sourceIndex, variantId }) => ({ id, text, sourceIndex, variantId }));
  const list = provider.list.bind(provider);
  const cache = new Map<string, readonly GlyphVariant[]>();
  const glyphs: ResolvedGlyph[] = [];
  const missing: MissingGlyph[] = [];
  for (const placement of placements) {
    const identity = { placementId: placement.id, text: placement.text, sourceIndex: placement.sourceIndex, requestedVariantId: placement.variantId };
    let variants = cache.get(placement.text);
    if (!variants) {
      variants = await list({ grapheme: placement.text, collectionId });
      for (const variant of variants) {
        const ref = variant.ref;
        if (ref.providerId !== providerId || ref.collectionId !== collectionId || !ref.resourceId || !ref.revision || !ref.contentHash || !variant.license.id || !variant.license.source || !variant.fontFamily.trim()) {
          throw new TypeError('provider returned incomplete or mismatched glyph metadata');
        }
      }
      cache.set(placement.text, variants);
    }
    const variant = placement.variantId === undefined ? variants[0] : variants.find(item => item.ref.resourceId === placement.variantId);
    if (variant) {
      glyphs.push({ ...identity, fontFamily: variant.fontFamily, fallback: false, ref: { ...variant.ref }, license: { ...variant.license } });
    } else {
      const issue: MissingGlyph = { placementId: placement.id, text: placement.text, sourceIndex: placement.sourceIndex, reason: placement.variantId === undefined ? 'missing-glyph' : 'missing-variant' };
      if (placement.variantId !== undefined) issue.variantId = placement.variantId;
      missing.push(issue);
      if (fallbackFontFamily !== undefined) glyphs.push({ ...identity, fontFamily: fallbackFontFamily, fallback: true });
    }
  }
  if (missing.length && fallbackFontFamily === undefined) throw new MissingGlyphError(missing);
  return { glyphs, missing };
}
