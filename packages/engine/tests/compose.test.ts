import { describe, expect, it } from 'vitest';
import { compose, ComposeError, createRandom, logicalBounds, type ComposeOptions } from '../src/index';

const options: ComposeOptions = { text: '行到水窮處\n坐看雲起時', canvas: { width: 800, height: 1200 }, style: 'flowing', seed: 2026 };

describe('deterministic composition', () => {
  it('repeats the PRNG sequence and composition for the same seed', () => {
    const a = createRandom(42); const b = createRandom(42);
    expect(Array.from({ length: 10 }, a)).toEqual(Array.from({ length: 10 }, b));
    expect(compose(options)).toEqual(compose(options));
  });
  it.each(['flowing', 'rhythmic'] as const)('%s responds to a different seed', style => {
    expect(compose({ ...options, style, seed: 1 }).glyphs).not.toEqual(compose({ ...options, style, seed: 2 }).glyphs);
  });
  it('formal remains regular, while the styles produce distinct geometry', () => {
    const formal = compose({ ...options, style: 'formal' });
    expect(new Set(formal.glyphs.map(g => g.size)).size).toBe(1);
    expect(formal.glyphs.every(g => g.rotation === 0)).toBe(true);
    expect(formal.glyphs).not.toEqual(compose({ ...options, style: 'flowing' }).glyphs);
    expect(compose({ ...options, style: 'flowing' }).glyphs).not.toEqual(compose({ ...options, style: 'rhythmic' }).glyphs);
  });
});

describe('text and document', () => {
  it('preserves simplified, traditional, supplementary, variation-selector and combining graphemes', () => {
    const text = '汉漢𠀀\u{E0100}禰\uFE00a\u0301';
    const doc = compose({ ...options, text });
    expect(doc.glyphs.map(g => g.text)).toEqual(['汉', '漢', '𠀀\u{E0100}', '禰\uFE00', 'a\u0301']);
    for (const glyph of doc.glyphs) expect(text.slice(glyph.sourceIndex, glyph.sourceIndex + glyph.text.length)).toBe(glyph.text);
  });
  it('handles empty text, one character, repeated characters, uneven and empty columns', () => {
    expect(compose({ ...options, text: '' }).glyphs).toEqual([]);
    expect(compose({ ...options, text: '字' }).glyphs).toHaveLength(1);
    const doc = compose({ ...options, text: '山山\r\n水\n\n雲雲雲' });
    expect(doc.glyphs.map(g => g.text).join('')).toBe('山山水雲雲雲');
    expect(doc.glyphs.map(g => g.column)).toEqual([0, 0, 1, 3, 3, 3]);
    expect(new Set(doc.glyphs.map(g => g.id)).size).toBe(6);
    expect(doc.glyphs[0]!.x).toBeGreaterThan(doc.glyphs[2]!.x);
    expect(doc.glyphs[2]!.x).toBeGreaterThan(doc.glyphs[3]!.x);
  });
  it('retains spaces and punctuation in reading order', () => {
    const text = '山， 水\t月。';
    expect(compose({ ...options, text }).glyphs.map(g => g.text).join('')).toBe(text);
  });
  it('round trips the JSON document', () => {
    const doc = compose(options);
    expect(JSON.parse(JSON.stringify(doc))).toEqual(doc);
  });
  it('snapshots getter-backed canvas dimensions exactly once', () => {
    let widthReads = 0; let heightReads = 0;
    class Canvas {
      get width() { widthReads++; return 800; }
      get height() { heightReads++; return 1200; }
    }
    const doc = compose({ ...options, canvas: new Canvas() });
    expect(doc).toEqual(compose(options));
    expect([widthReads, heightReads]).toEqual([1, 1]);
    expect(JSON.parse(JSON.stringify(doc))).toEqual(doc);
  });
  it('snapshots getter-backed text and canvas options exactly once', () => {
    let textReads = 0; let canvasReads = 0;
    const input: ComposeOptions = {
      ...options,
      get text() { textReads++; return textReads === 1 ? options.text : 'changed'; },
      get canvas() { canvasReads++; return canvasReads === 1 ? options.canvas : { width: 1, height: 1 }; },
    };
    expect(compose(input)).toEqual(compose(options));
    expect([textReads, canvasReads]).toEqual([1, 1]);
  });
  it('does not copy extra or cyclic canvas metadata into the document', () => {
    const metadata: { self?: unknown } = {};
    metadata.self = metadata;
    const canvas = { ...options.canvas, metadata };
    const doc = compose({ ...options, canvas });
    expect(doc.canvas).toEqual(options.canvas);
    expect(JSON.parse(JSON.stringify(doc))).toEqual(doc);
  });
  it.each(['\uFFFE', '\uFFFF', '\uD800', '\uDFFF'])('rejects text that cannot be exported as XML %#', invalid => {
    expect(() => compose({ ...options, text: `字${invalid}` })).toThrowError(expect.objectContaining({
      code: 'INVALID_INPUT', message: expect.stringContaining('XML 1.0 at UTF-16 offset 1'),
    }));
  });
});

describe('constraints and diagnostics', () => {
  it.each(['formal', 'flowing', 'rhythmic'] as const)('keeps finite logical bounds in the safe area for %s', style => {
    const doc = compose({ ...options, style, freedom: 1, sizeVariation: 1, rhythm: 1 });
    for (const glyph of doc.glyphs) {
      const box = logicalBounds(glyph); const margin = doc.settings.margin;
      expect(Object.values(glyph).filter(v => typeof v === 'number').every(Number.isFinite)).toBe(true);
      expect(glyph.size).toBeGreaterThan(0);
      expect(box.x).toBeGreaterThanOrEqual(margin - 1e-7);
      expect(box.y).toBeGreaterThanOrEqual(margin - 1e-7);
      expect(box.x + box.width).toBeLessThanOrEqual(doc.canvas.width - margin + 1e-7);
      expect(box.y + box.height).toBeLessThanOrEqual(doc.canvas.height - margin + 1e-7);
    }
  });
  it('reports insufficient space for small, extreme, narrow and long canvases', () => {
    for (const input of [
      { canvas: { width: 1, height: 1 } },
      { canvas: { width: 100, height: 1000000 }, margin: 0 },
      { text: '山', canvas: { width: 1e-12, height: 1e-12 }, margin: 0, fontSize: 1e-8 },
      { text: '一'.repeat(100) },
      { text: '一\n二\n三\n四\n五\n六\n七\n八\n九' },
    ]) expect(() => compose({ ...options, ...input })).toThrowError(expect.objectContaining({ code: 'INSUFFICIENT_SPACE' }));
  });
  it.each([
    { canvas: { width: NaN, height: 100 } }, { canvas: { width: Infinity, height: 100 } },
    { canvas: { width: -1, height: 100 } }, { fontSize: 0 }, { fontSize: Infinity },
    { margin: -1 }, { seed: -1 }, { seed: 2.5 }, { freedom: NaN }, { rhythm: 2 },
    { text: '字\u0000' },
  ])('rejects invalid input %#', input => {
    expect(() => compose({ ...options, ...input })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
  });
  it('exposes typed errors', () => {
    try { compose({ ...options, fontSize: -1 }); } catch (e) { expect(e).toBeInstanceOf(ComposeError); }
  });
});
