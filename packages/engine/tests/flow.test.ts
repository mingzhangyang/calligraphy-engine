import { describe, expect, it } from 'vitest';
import { compose, composeArtwork, deserializeDocument, logicalBounds, serializeDocument, validateDocument, type CompositionStyle } from '../src/index';

const options = {
  text: '天地玄黃宇宙洪荒'.repeat(10), canvas: { width: 600, height: 20000 },
  fontSize: 100, margin: 40, seed: 2026, freedom: 1, sizeVariation: 1, rhythm: 1,
};

function correlation(a: number[], b: number[]): number {
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const am = mean(a); const bm = mean(b);
  const product = a.reduce((sum, value, i) => sum + (value - am) * (b[i]! - bm), 0);
  const aa = a.reduce((sum, value) => sum + (value - am) ** 2, 0);
  const bb = b.reduce((sum, value) => sum + (value - bm) ** 2, 0);
  return product / Math.sqrt(aa * bb);
}

describe('continuous flow and coupled rhythm', () => {
  it.each(['flowing', 'rhythmic'] as const)('%s follows a smooth axis with tangent-aligned rotation', style => {
    const glyphs = compose({ ...options, style }).glyphs;
    const xs = glyphs.map(glyph => glyph.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(10);
    for (let i = 0; i < glyphs.length - 1; i++) {
      const a = glyphs[i]!; const b = glyphs[i + 1]!;
      const secant = (b.x - a.x) / (b.y - a.y);
      const tangent = -Math.tan((a.rotation + b.rotation) / 2 * Math.PI / 180);
      expect(Math.abs(secant - tangent)).toBeLessThan(0.006);
      expect(Math.abs(a.rotation - b.rotation)).toBeLessThan(5);
    }
  });

  it.each(['flowing', 'rhythmic'] as const)('%s couples size and spacing across a long column', style => {
    const glyphs = compose({ ...options, style }).glyphs;
    const sizes: number[] = []; const gaps: number[] = [];
    for (let i = 0; i < glyphs.length - 1; i++) {
      const a = logicalBounds(glyphs[i]!); const b = logicalBounds(glyphs[i + 1]!);
      sizes.push(glyphs[i]!.size);
      gaps.push(b.y - (a.y + a.height));
    }
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeGreaterThan(5);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(5);
    expect(correlation(sizes, gaps)).toBeGreaterThan(0.85);
  });

  it.each(['flowing', 'rhythmic'] as const)('%s respects independent zero controls', style => {
    const straight = compose({ ...options, style, freedom: 0 });
    expect(new Set(straight.glyphs.map(glyph => glyph.x)).size).toBe(1);
    expect(straight.glyphs.every(glyph => glyph.rotation === 0)).toBe(true);
    expect(new Set(straight.glyphs.map(glyph => glyph.size)).size).toBeGreaterThan(1);
    const regular = compose({ ...options, style, sizeVariation: 0, rhythm: 0 });
    expect(regular.glyphs.every(glyph => glyph.size === options.fontSize)).toBe(true);
    for (let i = 1; i < regular.glyphs.length; i++) {
      const a = logicalBounds(regular.glyphs[i - 1]!); const b = logicalBounds(regular.glyphs[i]!);
      expect(b.y - (a.y + a.height)).toBeCloseTo(options.fontSize * 0.13, 8);
    }
  });

  it('keeps a later column stable when an earlier column changes length', () => {
    const base = { ...options, text: '山水\n天地玄黃', style: 'flowing' as const };
    const geometry = (text: string) => compose({ ...base, text }).glyphs.filter(g => g.column === 1)
      .map(({ x, y, size, rotation }) => ({ x, y, size, rotation }));
    expect(geometry(base.text)).toEqual(geometry('山水雲風月\n天地玄黃'));
  });

  it('identifies new layouts while preserving stored placements from the previous engine', () => {
    const doc = compose({ ...options, text: '山水', style: 'flowing' });
    expect(doc.engineVersion).toBe('0.0.0-m2b');
    const old = { ...doc, engineVersion: '0.0.0', glyphs: doc.glyphs.map(glyph => ({ ...glyph, x: glyph.x + 5 })) };
    expect(deserializeDocument(serializeDocument(old))).toEqual(old);
  });

  it('reduces axis drift within a narrow lane without changing the requested font size', () => {
    const doc = compose({ ...options, text: '天地玄黃', canvas: { width: 101, height: 1000 }, margin: 0,
      fontSize: 100, style: 'flowing', sizeVariation: 0 });
    for (const glyph of doc.glyphs) {
      const bounds = logicalBounds(glyph);
      expect(glyph.size).toBe(100);
      expect(bounds.x).toBeGreaterThanOrEqual(-1e-9);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(101 + 1e-9);
    }
  });

  it.each(['flowing', 'rhythmic'] as const)('%s preserves order, separation and reservations over many seeds', style => {
    for (let seed = 0; seed < 32; seed++) {
      const result = composeArtwork({ format: 'custom', canvas: { width: 1000, height: 1600 },
        margins: { top: 50, right: 60, bottom: 70, left: 80 }, reserve: ['seal'],
        text: '山山水水雲雲\n𠀀\u{E0100}漢汉，月\n\n天地玄黃宇', fontSize: 80, style, seed,
        freedom: seed % 2, sizeVariation: (seed % 3) / 2, rhythm: (seed % 5) / 4 });
      expect(composeArtwork({ format: 'custom', canvas: { width: 1000, height: 1600 },
        margins: { top: 50, right: 60, bottom: 70, left: 80 }, reserve: ['seal'],
        text: '山山水水雲雲\n𠀀\u{E0100}漢汉，月\n\n天地玄黃宇', fontSize: 80, style, seed,
        freedom: seed % 2, sizeVariation: (seed % 3) / 2, rhythm: (seed % 5) / 4 })).toEqual(result);
      expect(validateDocument(result.document).valid).toBe(true);
      for (const lane of result.plan.columns) {
        const glyphs = result.document.glyphs.filter(glyph => glyph.column === lane.column);
        for (let i = 0; i < glyphs.length; i++) {
          const box = logicalBounds(glyphs[i]!);
          expect(box.x).toBeGreaterThanOrEqual(lane.rect.x - 1e-8);
          expect(box.x + box.width).toBeLessThanOrEqual(lane.rect.x + lane.rect.width + 1e-8);
          expect(box.y).toBeGreaterThanOrEqual(lane.rect.y - 1e-8);
          expect(box.y + box.height).toBeLessThanOrEqual(lane.rect.y + lane.rect.height + 1e-8);
          if (i) {
            const previous = logicalBounds(glyphs[i - 1]!);
            const minGap = (style === 'rhythmic' ? 0.03 : 0.09) * 80;
            expect(box.y - (previous.y + previous.height)).toBeGreaterThanOrEqual(minGap - 1e-8);
          }
        }
      }
    }
  });

  it('rejects a positive gap lost to rounding at a nonzero margin', () => {
    const tiny = { text: '山水', canvas: { width: 1000, height: 1000 }, fontSize: 4e-14,
      style: 'flowing' as const, seed: 2, freedom: 0, sizeVariation: 1, rhythm: 1 };
    expect(() => compose({ ...tiny, margin: 80 }))
      .toThrowError(expect.objectContaining({ code: 'INSUFFICIENT_SPACE' }));
    expect(() => composeArtwork({ ...tiny, format: 'custom', margins: { top: 80, right: 80, bottom: 80, left: 80 } }))
      .toThrowError(expect.objectContaining({ code: 'INSUFFICIENT_SPACE' }));
  });

  it.each(['formal', 'flowing', 'rhythmic'] as const)('%s retains representable small positive gaps', style => {
    const glyphs = compose({ text: '山水', canvas: { width: 1000, height: 1000 }, margin: 80,
      fontSize: 1e-10, style, seed: 2, freedom: 0, sizeVariation: 1, rhythm: 1 }).glyphs;
    expect(glyphs).toHaveLength(2);
    const a = logicalBounds(glyphs[0]!); const b = logicalBounds(glyphs[1]!);
    expect(b.y - (a.y + a.height)).toBeGreaterThan(0);
  });

  it.each(['formal', 'flowing', 'rhythmic'] as CompositionStyle[])('%s reports unrepresentable glyph geometry', style => {
    expect(() => compose({ text: '山', canvas: { width: 1000, height: 1000 }, margin: 80, fontSize: Number.MIN_VALUE, style }))
      .toThrowError(expect.objectContaining({ code: 'INSUFFICIENT_SPACE' }));
  });
});
