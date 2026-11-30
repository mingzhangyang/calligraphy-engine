import { strict as assert } from 'node:assert';
import { it } from 'vitest';
import { compose, renderCanvas, renderSVG, resolveGlyphs, type CalligraphyDocument, type CanvasTarget, type GlyphProvider, type GlyphResolution, type GlyphVariant } from '../src/index';

const doc = () => compose({ text: '山水山', canvas: { width: 400, height: 800 }, margin: 20, fontSize: 80 });
const mountain = '山';
const water = '水';
const variant = (text: string, resourceId = text): GlyphVariant => ({
  ref: { providerId: 'test', collectionId: 'collection', resourceId, revision: '1', contentHash: `hash:${text}` },
  license: { id: 'test-license', source: 'fixture' },
  fontFamily: `Font ${text}`,
});
const provider: GlyphProvider = { id: 'test', list: async ({ grapheme }) => grapheme === mountain ? [variant(mountain), variant(mountain, 'alternate')] : [] };

function assertRejected(document: CalligraphyDocument, resolution: GlyphResolution, message: RegExp) {
  let draws = 0;
  const target: CanvasTarget = {
    fillStyle: '', font: '', textAlign: 'start', textBaseline: 'alphabetic',
    save: () => { draws++; }, restore() {}, translate() {}, rotate() {}, scale() {}, fillRect() {}, fillText() {},
  };
  assert.throws(() => renderSVG(document, { resolution }), message);
  assert.throws(() => renderCanvas(document, target, { resolution }), message);
  assert.equal(draws, 0);
}

it('does not cache a pending glyph lookup under edited text', async () => {
  const document = doc();
  const requests: string[] = [];
  let release!: (variants: readonly GlyphVariant[]) => void;
  const waiting = new Promise<readonly GlyphVariant[]>(resolve => { release = resolve; });
  const delayed: GlyphProvider = {
    id: 'test',
    list: async ({ grapheme }) => {
      requests.push(grapheme);
      return grapheme === mountain ? waiting : [];
    },
  };
  const pending = resolveGlyphs(document, delayed, { collectionId: 'collection', fallbackFontFamily: 'serif' });
  document.glyphs[0]!.text = water;
  release([variant(mountain)]);
  const resolution = await pending;
  assert.deepEqual(requests, [mountain, water]);
  assert.deepEqual(resolution.glyphs.map(g => [g.text, g.fontFamily]), [
    [mountain, `Font ${mountain}`], [water, 'serif'], [mountain, `Font ${mountain}`],
  ]);
  assertRejected(document, resolution, /does not match document/);
});

it('snapshots all glyph identities and options before an asynchronous provider lookup', async () => {
  const document = doc();
  const original = structuredClone(document);
  const options = { collectionId: 'collection', fallbackFontFamily: 'serif' };
  const requests: [string, string][] = [];
  let release!: (variants: readonly GlyphVariant[]) => void;
  const waiting = new Promise<readonly GlyphVariant[]>(resolve => { release = resolve; });
  const delayed: GlyphProvider = {
    id: 'test',
    list: async ({ grapheme, collectionId }) => {
      requests.push([grapheme, collectionId]);
      return grapheme === mountain ? waiting : [];
    },
  };
  const pending = resolveGlyphs(document, delayed, options);
  document.glyphs[0]!.text = water;
  document.glyphs[0]!.variantId = 'alternate';
  document.glyphs[1]!.id = 'edited';
  document.glyphs[1]!.sourceIndex = 99;
  document.glyphs[2]!.text = water;
  options.collectionId = 'changed';
  options.fallbackFontFamily = 'sans-serif';
  delayed.id = 'changed';
  release([variant(mountain)]);
  const resolution = await pending;
  assert.deepEqual(requests, [[mountain, 'collection'], [water, 'collection']]);
  assert.deepEqual(resolution.glyphs.map(g => [g.placementId, g.text, g.sourceIndex, g.requestedVariantId, g.fontFamily]), [
    ['g0', mountain, 0, undefined, `Font ${mountain}`], ['g1', water, 1, undefined, 'serif'], ['g2', mountain, 2, undefined, `Font ${mountain}`],
  ]);
  assert.deepEqual(resolution.missing, [{ placementId: 'g1', text: water, sourceIndex: 1, reason: 'missing-glyph' }]);
  assert.doesNotThrow(() => renderSVG(original, { resolution }));
  assertRejected(document, resolution, /does not match document/);
});

for (const [before, after] of [
  ['alternate', 'missing'], ['alternate', undefined], ['missing', 'alternate'], ['missing', undefined],
  [undefined, mountain],
] as const) {
  it(`rejects a stale variant request (${String(before)} -> ${String(after)})`, async () => {
    const document = doc();
    const glyph = document.glyphs[0]!;
    if (before !== undefined) glyph.variantId = before;
    const resolution = await resolveGlyphs(document, provider, { collectionId: 'collection', fallbackFontFamily: 'serif' });
    assert.equal(resolution.glyphs[0]!.requestedVariantId, before);
    assert.equal(resolution.glyphs[0]!.fallback, before === 'missing');
    assert.doesNotThrow(() => renderSVG(document, { resolution }));
    if (after === undefined) delete glyph.variantId;
    else glyph.variantId = after;
    assertRejected(document, resolution, /does not match requested variant/);
  });
}

it('rejects a new pin for a previously unpinned fallback', async () => {
  const document = doc();
  const resolution = await resolveGlyphs(document, provider, { collectionId: 'collection', fallbackFontFamily: 'serif' });
  document.glyphs[1]!.variantId = 'missing';
  assertRejected(document, resolution, /does not match requested variant/);
});

it('allows geometry edits but rejects an edited source offset', async () => {
  const document = doc();
  const resolution = await resolveGlyphs(document, provider, { collectionId: 'collection', fallbackFontFamily: 'serif' });
  document.glyphs[0]!.x += 2;
  assert.doesNotThrow(() => renderSVG(document, { resolution }));
  document.glyphs[1]!.sourceIndex += 1;
  assertRejected(document, resolution, /does not match document/);
});
