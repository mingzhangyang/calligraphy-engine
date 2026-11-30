import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compose, composeArtwork, logicalBounds, serializeDocument, deserializeDocument, validateDocument, type ArtworkOptions, type Rect } from '../src/index';

const fixtures = JSON.parse(readFileSync(new URL('../../../fixtures/planning-samples.json', import.meta.url), 'utf8')) as {
  name: string; options: ArtworkOptions; expected: { contentArea: number[]; columns: number[][]; reservations: (string | number)[][]; glyphs: (string | number)[][] };
}[];
const round = (value: number) => Number(value.toFixed(6));
const rectValues = (rect: Rect) => [rect.x, rect.y, rect.width, rect.height].map(round);
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const contains = (outer: Rect, inner: Rect) => inner.x >= outer.x - 1e-7 && inner.y >= outer.y - 1e-7 && inner.x + inner.width <= outer.x + outer.width + 1e-7 && inner.y + inner.height <= outer.y + outer.height + 1e-7;

describe('artwork planning fixtures', () => {
  it.each(fixtures)('$name produces a deterministic, feasible plan and document', ({ options, expected }) => {
    const { document, plan } = composeArtwork(options);
    expect(composeArtwork(options)).toEqual({ document, plan });
    expect(document.sourceText).toBe(options.text);
    expect(document.canvas).toEqual(plan.canvas);
    expect(rectValues(plan.contentArea)).toEqual(expected.contentArea);
    expect(plan.columns.map(column => [...rectValues(column.rect), column.glyphCount])).toEqual(expected.columns);
    expect(plan.reservedRegions.map(region => [region.id, region.kind, ...rectValues(region.rect)])).toEqual(expected.reservations);
    expect(document.glyphs.map(glyph => [glyph.text, glyph.sourceIndex, glyph.column, ...[glyph.x, glyph.y, glyph.size, glyph.rotation].map(round)])).toEqual(expected.glyphs);
    expect(contains(plan.safeArea, plan.contentArea)).toBe(true);
    for (const region of plan.reservedRegions) {
      expect(contains(plan.safeArea, region.rect)).toBe(true);
      expect(overlaps(plan.contentArea, region.rect)).toBe(false);
    }
    for (const lane of plan.columns) {
      expect(contains(plan.contentArea, lane.rect)).toBe(true);
      const glyphs = document.glyphs.filter(glyph => glyph.column === lane.column);
      expect(glyphs).toHaveLength(lane.glyphCount);
      for (const glyph of glyphs) {
        const bounds = logicalBounds(glyph);
        expect(contains(lane.rect, bounds)).toBe(true);
        for (const region of plan.reservedRegions) expect(overlaps(bounds, region.rect)).toBe(false);
      }
    }
    expect(validateDocument(document).valid).toBe(true);
    expect(deserializeDocument(serializeDocument(document))).toEqual(document);
  });
  it('uses distinct preset shapes and supports custom canvas and asymmetric margins', () => {
    const text = '山\n水';
    const scroll = composeArtwork({ format: 'hanging-scroll', text });
    const square = composeArtwork({ format: 'square', text });
    const handscroll = composeArtwork({ format: 'handscroll', text });
    const couplet = composeArtwork({ format: 'couplet', text });
    expect(scroll.plan.canvas.height).toBeGreaterThan(scroll.plan.canvas.width);
    expect(square.plan.canvas.width).toBe(square.plan.canvas.height);
    expect(handscroll.plan.canvas.width).toBeGreaterThan(handscroll.plan.canvas.height);
    expect(couplet.plan.columns[0]!.rect.x).toBeGreaterThan(couplet.plan.columns[1]!.rect.x + couplet.plan.columns[1]!.rect.width);
    const custom = composeArtwork({ format: 'custom', text, canvas: { width: 700, height: 900 }, margins: { top: 30, right: 40, bottom: 50, left: 60 } });
    expect(custom.plan.safeArea).toEqual({ x: 60, y: 30, width: 600, height: 820 });
    expect(custom.document.settings.margin).toBe(30);
  });
  it('preserves unequal and empty columns without stretching short columns', () => {
    const { document, plan } = composeArtwork({ format: 'square', text: '山\n水水水\n\n雲雲', style: 'formal', fontSize: 80 });
    expect(plan.columns.map(column => column.glyphCount)).toEqual([1, 3, 0, 2]);
    expect(document.glyphs.map(glyph => glyph.column)).toEqual([0, 1, 1, 1, 3, 3]);
    const first = document.glyphs.filter(glyph => glyph.column === 0);
    const next = document.glyphs.filter(glyph => glyph.column === 1);
    expect(first[0]!.y).toBe(next[0]!.y);
    expect(next[1]!.y - next[0]!.y).toBeCloseTo(80 * 1.13);
  });
  it('preserves supplementary graphemes, selectors and repeated characters in reading order', () => {
    const text = '𠀀\u{E0100}山山\n𠀀\u{E0100}水';
    const { document } = composeArtwork({ format: 'square', text, style: 'flowing', seed: 41 });
    expect(document.glyphs.map(glyph => glyph.text)).toEqual(['𠀀\u{E0100}', '山', '山', '𠀀\u{E0100}', '水']);
    for (const glyph of document.glyphs) expect(text.slice(glyph.sourceIndex, glyph.sourceIndex + glyph.text.length)).toBe(glyph.text);
    expect(validateDocument(document).valid).toBe(true);
  });
  it('tries a smaller feasible area if the largest free area cannot hold the text', () => {
    const { plan } = composeArtwork({
      format: 'custom', canvas: { width: 1000, height: 1000 }, margins: { top: 50, right: 50, bottom: 50, left: 50 },
      text: '天地玄黃宇', fontSize: 80, style: 'formal',
      regions: [{ id: 'blank', kind: 'inscription', rect: { x: 50, y: 450, width: 700, height: 500 } }],
    });
    expect(plan.contentArea).toEqual({ x: 750, y: 50, width: 200, height: 900 });
  });
  it('leaves the legacy compose output unchanged', () => {
    const input = { text: '山\n水', canvas: { width: 800, height: 1200 }, style: 'flowing' as const, seed: 7 };
    expect(composeArtwork({ format: 'custom', ...input, margins: { top: 80, right: 80, bottom: 80, left: 80 } }).document).toEqual(compose(input));
  });
  it('returns a detached plan after caller-owned options change', () => {
    const canvas = { width: 800, height: 1000 };
    const margins = { top: 50, right: 50, bottom: 50, left: 50 };
    const regions = [{ id: 'stamp', kind: 'seal' as const, rect: { x: 50, y: 800, width: 80, height: 80 } }];
    const result = composeArtwork({ format: 'custom', text: '山水', canvas, margins, regions });
    canvas.width = 1; margins.left = 999; regions[0]!.rect.x = -1;
    expect(result.plan.canvas.width).toBe(800);
    expect(result.plan.margins.left).toBe(50);
    expect(result.plan.reservedRegions[0]!.rect.x).toBe(50);
  });
  it('reads custom reservation identity and rectangle once', () => {
    let ids = 0; let kinds = 0; let rectangles = 0;
    const region = {
      get id() { ids++; return ids === 1 ? 'stamp' : ''; },
      get kind() { kinds++; return kinds === 1 ? 'seal' as const : 'inscription' as const; },
      get rect() { rectangles++; return rectangles === 1 ? { x: 80, y: 800, width: 80, height: 80 } : { x: -1, y: -1, width: 0, height: 0 }; },
    };
    const { plan } = composeArtwork({ format: 'square', text: '山', regions: [region] });
    expect(plan.reservedRegions[0]).toEqual({ id: 'stamp', kind: 'seal', rect: { x: 80, y: 800, width: 80, height: 80 } });
    expect([ids, kinds, rectangles]).toEqual([1, 1, 1]);
  });
});

describe('planning diagnostics', () => {
  it('requires two non-empty columns for a couplet', () => {
    for (const text of ['山', '山\n\n水', '山\n']) expect(() => composeArtwork({ format: 'couplet', text })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT', message: expect.stringContaining('two non-empty') }));
  });
  it('rejects invalid, overlapping, out-of-safe-area and excessive reservations', () => {
    const base: ArtworkOptions = { format: 'square', text: '山' };
    expect(() => composeArtwork({ ...base, reserve: ['seal', 'seal'] })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
    expect(() => composeArtwork({ ...base, reserve: Array(1) })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
    expect(() => composeArtwork({ ...base, regions: [{ id: 'bad', kind: 'seal', rect: { x: 0, y: 0, width: 5, height: 5 } }] })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
    const rect = { x: 100, y: 100, width: 100, height: 100 };
    expect(() => composeArtwork({ ...base, regions: [{ id: 'a', kind: 'seal', rect }, { id: 'b', kind: 'inscription', rect }] })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
    expect(() => composeArtwork({ ...base, regions: Array.from({ length: 5 }, (_, i) => ({ id: String(i), kind: 'seal' as const, rect })) })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
    expect(() => composeArtwork({ ...base, regions: [{ id: 'a', kind: 'seal', rect: { ...rect, width: NaN } }] })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
  });
  it('reports missing canvas, invalid margins, and infeasible area', () => {
    expect(() => composeArtwork({ format: 'custom', text: '山' })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
    expect(() => composeArtwork({ format: 'square', text: '山', margins: { top: -1, right: 0, bottom: 0, left: 0 } })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
    expect(() => composeArtwork({ format: 'custom', canvas: { width: 100, height: 100 }, margins: { top: 10, right: 10, bottom: 10, left: 10 }, text: '山水', fontSize: 90 })).toThrowError(expect.objectContaining({ code: 'INSUFFICIENT_SPACE' }));
    expect(() => composeArtwork({ format: 'custom', canvas: { width: 400, height: 400 }, margins: { top: 50, right: 50, bottom: 50, left: 50 }, text: '山', regions: [{ id: 'full', kind: 'seal', rect: { x: 50, y: 50, width: 300, height: 300 } }] })).toThrowError(expect.objectContaining({ code: 'INSUFFICIENT_SPACE' }));
    expect(() => composeArtwork({ format: 'fan' as ArtworkOptions['format'], text: '山' })).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
  });
});
