import { describe, expect, it, vi } from 'vitest';
import { compose, MissingGlyphError, renderCanvas, renderSVG, resolveGlyphs, type CanvasTarget, type GlyphProvider, type GlyphVariant } from '../src/index';

const doc = () => compose({ text: '山水山', canvas: { width: 400, height: 800 }, margin: 20, fontSize: 80, style: 'flowing', seed: 3 });
const variant = (text: string, resourceId = text): GlyphVariant => ({
  ref: { providerId: 'test', collectionId: 'collection', resourceId, revision: '1', contentHash: `sha256:${text}` },
  license: { id: 'test-license', source: 'test fixture', attribution: 'test' },
  fontFamily: `Font ${text}`,
});
function provider(): GlyphProvider {
  return { id: 'test', list: vi.fn(async ({ grapheme }) => grapheme === '山' ? [variant('山'), variant('山', 'alternate')] : []) };
}

describe('glyph provider resolution', () => {
  it('reports missing glyphs and deduplicates repeated lookups', async () => {
    const mock = provider();
    let failure: unknown;
    try { await resolveGlyphs(doc(), mock, { collectionId: 'collection' }); } catch (error) { failure = error; }
    expect(failure).toBeInstanceOf(MissingGlyphError);
    expect((failure as MissingGlyphError).missing).toEqual([{ placementId: 'g1', text: '水', sourceIndex: 1, reason: 'missing-glyph' }]);
    expect(mock.list).toHaveBeenCalledTimes(2);
  });
  it('uses fallback only when explicitly requested and retains diagnostics and metadata', async () => {
    const result = await resolveGlyphs(doc(), provider(), { collectionId: 'collection', fallbackFontFamily: 'serif' });
    expect(result.glyphs.map(g => [g.text, g.fontFamily, g.fallback])).toEqual([['山', 'Font 山', false], ['水', 'serif', true], ['山', 'Font 山', false]]);
    expect(result.missing.map(issue => issue.text)).toEqual(['水']);
    expect(result.glyphs[0]!.license).toEqual({ id: 'test-license', source: 'test fixture', attribution: 'test' });
    expect(result.glyphs[0]!.ref?.contentHash).toBe('sha256:山');
  });
  it('selects only a requested variant and reports a missing variant', async () => {
    const document = doc();
    document.glyphs[0]!.variantId = 'alternate';
    document.glyphs[2]!.variantId = 'absent';
    const result = await resolveGlyphs(document, provider(), { collectionId: 'collection', fallbackFontFamily: 'serif' });
    expect(result.glyphs[0]!.ref?.resourceId).toBe('alternate');
    expect(result.missing[1]).toMatchObject({ placementId: 'g2', variantId: 'absent', reason: 'missing-variant' });
    await expect(resolveGlyphs(document, provider(), { collectionId: 'collection' })).rejects.toBeInstanceOf(MissingGlyphError);
  });
  it('rejects mismatched provider metadata instead of pretending it resolved', async () => {
    const bad: GlyphProvider = { id: 'other', list: async () => [variant('山')] };
    await expect(resolveGlyphs(doc(), bad, { collectionId: 'collection' })).rejects.toThrow('mismatched glyph metadata');
  });
});

function fakeCanvas() {
  const calls: unknown[][] = [];
  const target: CanvasTarget = {
    fillStyle: '', font: '', textAlign: 'start', textBaseline: 'alphabetic',
    save: () => calls.push(['save']), restore: () => calls.push(['restore']),
    translate: (x, y) => calls.push(['translate', x, y]), rotate: a => calls.push(['rotate', a]),
    scale: (x, y) => calls.push(['scale', x, y]), fillRect: (x, y, w, h) => calls.push(['rect', x, y, w, h]),
    fillText: (text, x, y) => calls.push(['text', text, x, y, target.font, target.fillStyle, target.textAlign, target.textBaseline]),
  };
  return { target, calls };
}

describe('renderer contracts', () => {
  it('renders stored transforms and reading order to SVG and Canvas without modifying the document', async () => {
    const document = doc();
    document.glyphs[1]!.scaleX = 1.2; document.glyphs[1]!.scaleY = 0.8;
    const before = structuredClone(document);
    const resolution = await resolveGlyphs(document, provider(), { collectionId: 'collection', fallbackFontFamily: 'serif' });
    const svg = renderSVG(document, { resolution });
    const { target, calls } = fakeCanvas();
    renderCanvas(document, target, { resolution });
    for (const glyph of document.glyphs) {
      expect(svg).toContain(`translate(${glyph.x} ${glyph.y}) rotate(${glyph.rotation}) scale(${glyph.scaleX} ${glyph.scaleY})`);
      expect(calls).toContainEqual(['translate', glyph.x, glyph.y]);
      expect(calls).toContainEqual(['rotate', glyph.rotation * Math.PI / 180]);
      expect(calls).toContainEqual(['scale', glyph.scaleX, glyph.scaleY]);
    }
    expect(calls.filter(call => call[0] === 'text').map(call => [call[1], call[4]])).toEqual(document.glyphs.map((g, i) => [g.text, `${g.size}px ${resolution.glyphs[i]!.fontFamily}`]));
    expect(calls.filter(call => call[0] === 'save')).toHaveLength(4);
    expect(calls.filter(call => call[0] === 'restore')).toHaveLength(4);
    expect(document).toEqual(before);
  });
  it('escapes user text and attributes in SVG', () => {
    const document = compose({ text: '<&"', canvas: { width: 400, height: 800 }, margin: 20, fontSize: 80 });
    const svg = renderSVG(document, { fontFamily: '"<&', ink: '"<&' });
    expect(svg).toContain('&lt;'); expect(svg).toContain('&amp;'); expect(svg).toContain('&quot;');
    expect(svg).toContain('font-family="&quot;&lt;&amp;"');
    expect(svg).not.toContain('font-family=""');
    expect(() => renderSVG(document, { fontFamily: 'bad\u0000font' })).toThrow('XML 1.0');
  });
  it('rejects stale or incomplete resolutions and pinned variants before drawing', async () => {
    const document = doc();
    const resolution = await resolveGlyphs(document, provider(), { collectionId: 'collection', fallbackFontFamily: 'serif' });
    document.glyphs[0]!.text = '雲';
    const { target, calls } = fakeCanvas();
    expect(() => renderSVG(document, { resolution })).toThrow('does not match');
    expect(() => renderCanvas(document, target, { resolution })).toThrow('does not match');
    expect(calls).toEqual([]);
    document.glyphs[0]!.variantId = 'selected';
    expect(() => renderSVG(document)).toThrow('require explicit resolution');
  });
  it('rejects invalid dimensions and placements rather than emitting unsafe markup', () => {
    const document = doc();
    document.glyphs[0]!.size = NaN;
    expect(() => renderSVG(document)).toThrow('invalid glyph placement');
    expect(() => renderCanvas(document, fakeCanvas().target)).toThrow('invalid glyph placement');
  });
  it('restores Canvas state even if drawing fails', () => {
    const { target, calls } = fakeCanvas();
    target.fillText = () => { throw new Error('draw failed'); };
    expect(() => renderCanvas(doc(), target)).toThrow('draw failed');
    expect(calls.filter(call => call[0] === 'restore')).toHaveLength(2);
  });
});
