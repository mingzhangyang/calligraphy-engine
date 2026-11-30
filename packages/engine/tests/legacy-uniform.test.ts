import { describe, expect, it } from 'vitest';
import { compose, composeArtwork, STYLE_PRESETS } from '../src/index';

// Full-precision coordinates from the M2-B 48-step placement search.
// Rounded visual fixtures cannot distinguish this from direct addition.
const legacyY = [128.0000000000001, 236.48000000000025, 344.9600000000004];
const margins = { top: 80, right: 80, bottom: 80, left: 80 };

describe('M2-B uniform glyph reproducibility', () => {
  it.each(['flowing', 'rhythmic'] as const)('%s retains exact placements with zero controls or lane-limited drift', style => {
    for (const { width, freedom } of [{ width: 800, freedom: 0 }, { width: 256, freedom: 1 }]) {
      const input = { text: '\u5c71\u6c34\u6708', canvas: { width, height: 1200 },
        style, seed: 2026, fontSize: 96, margin: 80, freedom, sizeVariation: 0, rhythm: 0 };
      const direct = compose(input);
      expect(direct.glyphs.map(g => g.y)).toEqual(legacyY);
      expect(direct.glyphs.every(g => g.rotation === 0 && g.size === 96)).toBe(true);
      expect(compose({ ...input, styleProfile: STYLE_PRESETS[style] }).glyphs).toEqual(direct.glyphs);
      expect(composeArtwork({ ...input, format: 'custom', margins }).document.glyphs).toEqual(direct.glyphs);
    }
  });

  it('retains direct addition for the original formal preset', () => {
    const doc = compose({ text: '\u5c71', canvas: { width: 800, height: 1200 }, style: 'formal', fontSize: 96, margin: 80 });
    expect(doc.glyphs[0]!.y).toBe(128);
  });
});
