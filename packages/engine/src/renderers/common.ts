import type { CalligraphyDocument } from '../index.js';
import type { GlyphResolution } from '../glyph/provider.js';

export interface RenderOptions {
  /** Used only without a provider resolution. Coverage is not verified. */
  fontFamily?: string;
  ink?: string;
  background?: string;
  resolution?: GlyphResolution;
}
export const DEFAULT_FONT = 'serif';
export const DEFAULT_INK = '#282622';
export const DEFAULT_BACKGROUND = '#f8f5ec';

/** Match a resolution to this document before drawing anything. */
export function renderFonts(document: CalligraphyDocument, options: RenderOptions): readonly string[] {
  const positive = (value: number) => Number.isFinite(value) && value > 0;
  if (!positive(document.canvas.width) || !positive(document.canvas.height)) throw new TypeError('invalid canvas dimensions');
  for (const glyph of document.glyphs) {
    if (!Number.isFinite(glyph.x) || !Number.isFinite(glyph.y) || !Number.isFinite(glyph.rotation) || !positive(glyph.size) || !positive(glyph.scaleX) || !positive(glyph.scaleY) || typeof glyph.text !== 'string') {
      throw new TypeError('invalid glyph placement');
    }
  }
  if (options.resolution) {
    if (options.resolution.glyphs.length !== document.glyphs.length) throw new TypeError('glyph resolution does not match document');
    return document.glyphs.map((glyph, index) => {
      const item = options.resolution!.glyphs[index];
      if (!item || item.placementId !== glyph.id || item.text !== glyph.text || item.sourceIndex !== glyph.sourceIndex || !item.fontFamily.trim()) {
        throw new TypeError('glyph resolution does not match document');
      }
      if (item.requestedVariantId !== glyph.variantId ||
          (glyph.variantId !== undefined && !item.fallback && item.ref?.resourceId !== glyph.variantId)) {
        throw new TypeError('glyph resolution does not match requested variant');
      }
      return item.fontFamily;
    });
  }
  if (document.glyphs.some(glyph => glyph.variantId !== undefined)) throw new TypeError('requested glyph variants require explicit resolution');
  const fontFamily = options.fontFamily ?? DEFAULT_FONT;
  if (!fontFamily.trim()) throw new TypeError('font family must be non-empty');
  return document.glyphs.map(() => fontFamily);
}
