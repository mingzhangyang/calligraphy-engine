import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { compose, createRandom, deserializeDocument, DocumentError, serializeDocument, validateDocument, type CalligraphyDocument, type DocumentIssue } from '../src/index';

const legacy = readFileSync(new URL('../../../fixtures/schema1-m2b-codec.json', import.meta.url), 'utf8');
const sample = (): CalligraphyDocument => JSON.parse(legacy) as CalligraphyDocument;
function codes(value: unknown): string[] {
  const result = validateDocument(value);
  return result.valid ? [] : result.issues.map(item => item.code);
}
function expectIssue(value: unknown, code: DocumentIssue['code'], path?: string): void {
  const result = validateDocument(value);
  expect(result.valid).toBe(false);
  if (!result.valid) expect(result.issues).toContainEqual(expect.objectContaining({ code, ...(path ? { path } : {}) }));
}

describe('schema 1 document codec', () => {
  it('round trips edited placements, locks, variants and Unicode without recomposition', () => {
    const document = sample();
    document.glyphs[0]!.x += 10;
    document.glyphs[0]!.rotation = -7;
    document.glyphs[0]!.scaleX = 1.15;
    document.glyphs[0]!.locked = true;
    document.glyphs[0]!.variantId = 'alternate';
    const result = validateDocument(document);
    expect(result.valid).toBe(true);
    const json = serializeDocument(document);
    expect(deserializeDocument(json)).toEqual(document);
    expect(serializeDocument(deserializeDocument(json))).toBe(json);
    expect(document.glyphs[0]!.x).not.toBe(sample().glyphs[0]!.x);
  });
  it('returns a detached snapshot and canonicalizes negative zero', () => {
    const document = sample();
    document.glyphs[0]!.rotation = -0;
    const result = validateDocument(document);
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(Object.is(result.document.glyphs[0]!.rotation, 0)).toBe(true);
    result.document.glyphs[0]!.text = 'changed';
    expect(document.glyphs[0]!.text).toBe('𠀀\u{E0100}');
    const roundTrip = deserializeDocument(serializeDocument(document));
    expect(Object.is(roundTrip.glyphs[0]!.rotation, 0)).toBe(true);
  });
  it('handles empty text and all built-in styles', () => {
    for (const style of ['formal', 'flowing', 'rhythmic'] as const) {
      const doc = compose({ text: '', canvas: { width: 800, height: 1200 }, style });
      expect(deserializeDocument(serializeDocument(doc))).toEqual(doc);
    }
  });
  it('composes canonical zeros so JSON round trips preserve all emitted numbers', () => {
    for (const style of ['formal', 'flowing', 'rhythmic'] as const) {
      const document = compose({ text: '天地', canvas: { width: 800, height: 1200 }, style, seed: -0, margin: -0, freedom: -0, sizeVariation: -0, rhythm: -0 });
      expect(Object.is(document.seed, 0)).toBe(true);
      expect(Object.is(document.settings.margin, 0)).toBe(true);
      expect(document.glyphs.every(glyph => Object.is(glyph.rotation, 0))).toBe(true);
      expect(deserializeDocument(serializeDocument(document))).toEqual(document);
    }
  });
  it('accepts the current version and explicitly rejects unavailable migrations', () => {
    const document = sample();
    expect(deserializeDocument(serializeDocument(document)).schemaVersion).toBe(1);
    for (const schemaVersion of [0, 3, 100]) {
      const input = { ...document, schemaVersion };
      expectIssue(input, 'UNSUPPORTED_VERSION', '$.schemaVersion');
      expect(() => deserializeDocument(JSON.stringify(input))).toThrowError(expect.objectContaining({ issues: expect.arrayContaining([expect.objectContaining({ code: 'UNSUPPORTED_VERSION' })]) }));
    }
    expectIssue({ ...document, schemaVersion: '1' }, 'INVALID_VALUE', '$.schemaVersion');
    expect(validateDocument({ ...document, engineVersion: 'future-engine' }).valid).toBe(true);
  });
  it('rejects malformed JSON, non-objects and invalid fields with structured paths', () => {
    expect(() => deserializeDocument('{')).toThrowError(expect.objectContaining({ name: 'DocumentError', issues: [expect.objectContaining({ code: 'INVALID_JSON' })] }));
    expect(() => deserializeDocument(null as unknown as string)).toThrow(DocumentError);
    expectIssue(null, 'INVALID_TYPE', '$');
    expectIssue({ ...sample(), seed: Infinity }, 'INVALID_VALUE', '$.seed');
    expectIssue({ ...sample(), style: 'future' }, 'INVALID_VALUE', '$.style');
    expectIssue({ ...sample(), canvas: { width: 0, height: 100 } }, 'INVALID_VALUE', '$.canvas.width');
    expectIssue({ ...sample(), settings: { ...sample().settings, margin: 400 } }, 'INVALID_VALUE', '$.settings.margin');
    expect(() => serializeDocument({ ...sample(), seed: NaN })).toThrow(DocumentError);
    expect(() => deserializeDocument(JSON.stringify({ ...sample(), seed: null }))).toThrow(DocumentError);
  });
  it('rejects duplicate JSON keys, including escaped and nested keys', () => {
    const json = serializeDocument(sample());
    const duplicates = [
      json.replace('"schemaVersion":1', '"schemaVersion":0,"schemaVersion":1'),
      json.replace('"schemaVersion":1', '"\\u0073chemaVersion":0,"schemaVersion":1'),
      json.replace('"width":800', '"width":700,"width":800'),
    ];
    for (const input of duplicates) {
      expect(() => deserializeDocument(input)).toThrowError(expect.objectContaining({ issues: [expect.objectContaining({ code: 'INVALID_JSON', message: expect.stringContaining('duplicate') })] }));
    }
    const punctuation = compose({ text: '{,:"\\]', canvas: { width: 800, height: 1200 } });
    expect(deserializeDocument(serializeDocument(punctuation))).toEqual(punctuation);
  });
  it('serializes equal data identically regardless of input property order', () => {
    const document = sample();
    const reversed = Object.fromEntries(Object.entries(document).reverse()) as unknown as CalligraphyDocument;
    reversed.glyphs = document.glyphs.map(glyph => Object.fromEntries(Object.entries(glyph).reverse()) as unknown as typeof glyph);
    expect(serializeDocument(reversed)).toBe(serializeDocument(document));
  });
  it('rejects unknown fields rather than silently dropping data', () => {
    const document = sample();
    expectIssue({ ...document, future: 1 }, 'UNKNOWN_FIELD', '$.future');
    expectIssue({ ...document, canvas: { ...document.canvas, color: 'red' } }, 'UNKNOWN_FIELD', '$.canvas.color');
    expectIssue({ ...document, glyphs: [{ ...document.glyphs[0], extra: true }] }, 'UNKNOWN_FIELD', '$.glyphs[0].extra');
    const cyclic: { self?: unknown } = {}; cyclic.self = cyclic;
    expectIssue({ ...document, cyclic }, 'UNKNOWN_FIELD', '$.cyclic');
  });
  it('does not invoke getters or toJSON and rejects sparse arrays and undefined optionals', () => {
    let called = 0;
    const document = sample();
    Object.defineProperty(document, 'seed', { enumerable: true, get() { called++; throw new Error('do not call'); } });
    expectIssue(document, 'INVALID_TYPE', '$.seed');
    expect(called).toBe(0);
    const withToJSON = { ...sample(), toJSON() { called++; return {}; } };
    expectIssue(withToJSON, 'UNKNOWN_FIELD', '$.toJSON');
    expect(called).toBe(0);
    const sparse = sample(); delete sparse.glyphs[0];
    expectIssue(sparse, 'INVALID_TYPE', '$.glyphs');
    const optional = sample() as unknown as { glyphs: { variantId: unknown }[] };
    optional.glyphs[0]!.variantId = undefined;
    expectIssue(optional, 'INVALID_VALUE', '$.glyphs[0].variantId');
  });
});

describe('semantic document invariants', () => {
  it('accepts a range of freshly composed documents and preserves their data', () => {
    const random = createRandom(729);
    for (let i = 0; i < 120; i++) {
      const styles = ['formal', 'flowing', 'rhythmic'] as const;
      const document = compose({
        text: i % 2 ? '𠀀\u{E0100}山山\r\n水月' : '行到水窮處\n坐看雲起時',
        canvas: { width: 800, height: 1200 }, style: styles[i % 3]!, seed: Math.floor(random() * 0x100000000),
        fontSize: 40 + random() * 100, margin: random() * 100,
        freedom: random(), sizeVariation: random(), rhythm: random(),
      });
      const result = validateDocument(document);
      expect(result.valid).toBe(true);
      expect(deserializeDocument(serializeDocument(document))).toEqual(JSON.parse(JSON.stringify(document)));
    }
  });
  it('detects lost, repeated, reordered or altered graphemes and wrong source columns', () => {
    const missing = sample(); missing.glyphs.pop(); expect(codes(missing)).toContain('TEXT_MISMATCH');
    const duplicated = sample(); duplicated.glyphs.push({ ...duplicated.glyphs[0]! }); expect(codes(duplicated)).toContain('DUPLICATE_ID');
    const reordered = sample(); [reordered.glyphs[0], reordered.glyphs[1]] = [reordered.glyphs[1]!, reordered.glyphs[0]!]; expect(codes(reordered)).toContain('TEXT_MISMATCH');
    const split = sample(); split.glyphs[0]!.text = '𠀀'; expectIssue(split, 'TEXT_MISMATCH', '$.glyphs[0]');
    const column = sample(); column.glyphs[3]!.column = 1; expectIssue(column, 'TEXT_MISMATCH', '$.glyphs[3]');
    const offset = sample(); offset.glyphs[1]!.sourceIndex++; expectIssue(offset, 'TEXT_MISMATCH', '$.glyphs[1]');
  });
  it('rejects non-finite, non-positive and out-of-canvas logical geometry', () => {
    const document = sample(); document.glyphs[0]!.size = -1; expectIssue(document, 'INVALID_VALUE', '$.glyphs[0].size');
    document.glyphs[0]!.size = 100; document.glyphs[0]!.scaleX = Infinity; expectIssue(document, 'INVALID_VALUE', '$.glyphs[0].scaleX');
    document.glyphs[0]!.scaleX = 1; document.glyphs[0]!.x = -100; expectIssue(document, 'OUT_OF_BOUNDS', '$.glyphs[0]');
    document.glyphs[0]!.x = 300; document.glyphs[0]!.rotation = Number.MAX_VALUE; expectIssue(document, 'OUT_OF_BOUNDS', '$.glyphs[0]');
    document.glyphs[0]!.rotation = 0; document.glyphs[0]!.size = Number.MIN_VALUE; document.glyphs[0]!.scaleX = Number.MIN_VALUE;
    expectIssue(document, 'OUT_OF_BOUNDS', '$.glyphs[0]');
  });
  it('rejects source text with invalid XML or unsupported whitespace', () => {
    expectIssue({ ...sample(), sourceText: '\uD800' }, 'INVALID_VALUE', '$.sourceText');
    expectIssue({ ...sample(), sourceText: '山\u00a0水' }, 'INVALID_VALUE', '$.sourceText');
  });
  it('does not let absolute floating-point tolerance overwhelm a tiny canvas', () => {
    const document = compose({ text: '山', canvas: { width: 1, height: 1 }, fontSize: 0.1, margin: 0 });
    document.canvas = { width: 1e-12, height: 1e-12 };
    Object.assign(document.glyphs[0]!, { x: 5e-13, y: 5e-9, size: 1e-8, rotation: 0 });
    expectIssue(document, 'OUT_OF_BOUNDS', '$.glyphs[0]');
  });
});
