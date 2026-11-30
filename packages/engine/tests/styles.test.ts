import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  compose, composeArtwork, deserializeDocument, logicalBounds, migrateDocument, serializeDocument,
  STYLE_NAMES, STYLE_PRESETS, validateDocument, type ComposeOptions, type StyleProfile,
} from '../src/index';

const base: ComposeOptions = {
  text: '行到水窮處\n坐看雲起時\n偶然值林叟\n談笑無還期', canvas: { width: 1000, height: 1400 },
  seed: 2026, fontSize: 96, freedom: 0.8, sizeVariation: 0.8, rhythm: 0.8,
};
const legacy = JSON.parse(readFileSync(new URL('../../../fixtures/schema1-m2b-codec.json', import.meta.url), 'utf8')) as unknown;
const boundsGap = (a: ReturnType<typeof logicalBounds>, b: ReturnType<typeof logicalBounds>) => b.y - a.y - a.height;

describe('font-independent style presets', () => {
  it('provides six immutable, reproducible and distinguishable presets', () => {
    expect(STYLE_NAMES).toEqual(['formal', 'spacious', 'flowing', 'rhythmic', 'archaic', 'unrestrained']);
    expect(Object.isFrozen(STYLE_PRESETS)).toBe(true);
    expect(STYLE_NAMES.every(style => Object.isFrozen(STYLE_PRESETS[style]))).toBe(true);
    const geometry = STYLE_NAMES.map(style => {
      const doc = compose({ ...base, style });
      expect(compose({ ...base, style })).toEqual(doc);
      expect(doc.schemaVersion).toBe(2);
      if (doc.schemaVersion !== 2) throw new Error('new compositions must use schema 2');
      expect(doc.styleProfile).toEqual(STYLE_PRESETS[style]);
      expect(deserializeDocument(serializeDocument(doc))).toEqual(doc);
      return JSON.stringify(doc.glyphs.map(({ x, y, size, rotation }) => [x, y, size, rotation]));
    });
    expect(new Set(geometry).size).toBe(6);
  });

  it('makes spacious looser and unrestrained more varied on a wide lane', () => {
    const options = { ...base, text: '天地玄黃宇宙洪荒', freedom: 1, sizeVariation: 1, rhythm: 1 };
    const formal = compose({ ...options, style: 'formal' }).glyphs;
    const spacious = compose({ ...options, style: 'spacious' }).glyphs;
    const flowing = compose({ ...options, style: 'flowing' }).glyphs;
    const rhythmic = compose({ ...options, style: 'rhythmic' }).glyphs;
    const free = compose({ ...options, style: 'unrestrained' }).glyphs;
    const span = (values: number[]) => Math.max(...values) - Math.min(...values);
    expect(boundsGap(logicalBounds(spacious[0]!), logicalBounds(spacious[1]!)))
      .toBeGreaterThan(boundsGap(logicalBounds(formal[0]!), logicalBounds(formal[1]!)));
    expect(span(rhythmic.map(g => g.size))).toBeGreaterThan(span(flowing.map(g => g.size)));
    expect(span(free.map(g => g.x))).toBeGreaterThan(span(rhythmic.map(g => g.x)));
  });

  it.each(['axisDrift', 'sizeVariation', 'spacingVariation', 'baseSpacing'] as const)('applies and saves a %s override', key => {
    const changed: Record<keyof StyleProfile, number> = { axisDrift: 0.02, sizeVariation: 0.02, spacingVariation: 0.01, baseSpacing: 0.35 };
    const overrides = { [key]: changed[key] };
    const doc = compose({ ...base, style: 'rhythmic', styleProfile: overrides });
    expect(doc.glyphs).not.toEqual(compose({ ...base, style: 'rhythmic' }).glyphs);
    if (doc.schemaVersion !== 2 || !doc.styleProfile) throw new Error('expected a resolved profile');
    expect(doc.styleProfile[key]).toBe(changed[key]);
    expect(deserializeDocument(serializeDocument(doc))).toEqual(doc);
    expect(STYLE_PRESETS.rhythmic[key]).not.toBe(changed[key]);
  });

  it('supports customized formal and snapshots caller-owned overrides', () => {
    const profile = { axisDrift: 0.2, sizeVariation: 0.15, spacingVariation: 0.08, baseSpacing: 0.20 };
    const result = composeArtwork({ ...base, format: 'custom', style: 'formal', styleProfile: profile });
    expect(new Set(result.document.glyphs.map(g => g.rotation)).size).toBeGreaterThan(1);
    const saved = serializeDocument(result.document);
    profile.axisDrift = 0;
    expect(serializeDocument(result.document)).toBe(saved);
    const restored = deserializeDocument(saved);
    expect(restored.schemaVersion === 2 && restored.styleProfile?.axisDrift).toBe(0.2);
  });

  it('can reproduce an unedited composition using the saved resolved profile', () => {
    const original = compose({ ...base, style: 'spacious', styleProfile: { axisDrift: 0.19, baseSpacing: 0.26 } });
    const saved = deserializeDocument(serializeDocument(original));
    if (saved.schemaVersion !== 2 || !saved.styleProfile) throw new Error('expected saved style parameters');
    const replay = compose({ text: saved.sourceText, canvas: saved.canvas, style: saved.style, seed: saved.seed,
      ...saved.settings, styleProfile: saved.styleProfile });
    expect(replay.glyphs).toEqual(original.glyphs);
  });

  it('rejects invalid or unsafe preset overrides without invoking getters', () => {
    const bad: unknown[] = [null, [], { axisDrift: -1 }, { axisDrift: 0.36 }, { sizeVariation: 0.31 },
      { spacingVariation: 0.121 }, { baseSpacing: 0.12 }, { baseSpacing: 0.41 },
      { axisDrift: NaN }, { axisDrift: '0.1' }, { unknown: 0 }, Object.create({ axisDrift: 0.2 })];
    let called = false;
    bad.push({ get axisDrift() { called = true; return 0.1; } });
    for (const styleProfile of bad) {
      expect(() => compose({ ...base, styleProfile: styleProfile as Partial<StyleProfile> }))
        .toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
    }
    expect(called).toBe(false);
  });

  it.each(STYLE_NAMES)('%s preserves logical bounds and a positive gap across seeds', style => {
    for (let seed = 0; seed < 12; seed++) {
      const result = composeArtwork({ ...base, format: 'custom', style, seed, reserve: ['seal'] });
      expect(validateDocument(result.document).valid).toBe(true);
      for (const lane of result.plan.columns) {
        const boxes = result.document.glyphs.filter(g => g.column === lane.column).map(logicalBounds);
        for (let i = 0; i < boxes.length; i++) {
          const box = boxes[i]!;
          expect(box.x).toBeGreaterThanOrEqual(lane.rect.x - 1e-8);
          expect(box.x + box.width).toBeLessThanOrEqual(lane.rect.x + lane.rect.width + 1e-8);
          expect(box.y).toBeGreaterThanOrEqual(lane.rect.y - 1e-8);
          expect(box.y + box.height).toBeLessThanOrEqual(lane.rect.y + lane.rect.height + 1e-8);
          if (i) expect(boundsGap(boxes[i - 1]!, box)).toBeGreaterThan(0);
        }
      }
    }
  });

  it('keeps bounded custom profiles feasible and separated at parameter extremes', () => {
    for (const axisDrift of [0, 0.35]) for (const sizeVariation of [0, 0.30]) {
      for (const spacingVariation of [0, 0.12]) for (const baseSpacing of [0.13, 0.40]) {
        const doc = compose({ ...base, style: 'formal', seed: 41, freedom: 1, sizeVariation: 1, rhythm: 1,
          styleProfile: { axisDrift, sizeVariation, spacingVariation, baseSpacing } });
        expect(validateDocument(doc).valid).toBe(true);
        for (let column = 0; column < 4; column++) {
          const boxes = doc.glyphs.filter(g => g.column === column).map(logicalBounds);
          for (let i = 1; i < boxes.length; i++) expect(boundsGap(boxes[i - 1]!, boxes[i]!)).toBeGreaterThan(0);
        }
      }
    }
  });

  it('canonicalizes zero in a resolved profile', () => {
    const doc = compose({ ...base, styleProfile: { axisDrift: -0, sizeVariation: -0, spacingVariation: -0 } });
    expect(Object.is(doc.styleProfile!.axisDrift, 0)).toBe(true);
    expect(Object.is(doc.styleProfile!.sizeVariation, 0)).toBe(true);
    expect(Object.is(doc.styleProfile!.spacingVariation, 0)).toBe(true);
    expect(deserializeDocument(serializeDocument(doc))).toEqual(doc);
  });
});

describe('schema 1 to 2 migration', () => {
  it('preserves an archived M2-B document and explicitly marks unknown style settings', () => {
    const v1 = deserializeDocument(JSON.stringify(legacy));
    expect(v1.schemaVersion).toBe(1);
    expect(serializeDocument(v1)).toBe(JSON.stringify(legacy));
    v1.glyphs[0]!.locked = true;
    v1.glyphs[0]!.variantId = 'archived-variant';
    v1.glyphs[0]!.rotation = -5;
    const migrated = migrateDocument(v1);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.styleProfile).toBeNull();
    expect(migrated.glyphs).toEqual(v1.glyphs);
    expect(migrated.sourceText).toBe(v1.sourceText);
    expect(migrated.engineVersion).toBe(v1.engineVersion);
    expect(deserializeDocument(serializeDocument(migrated))).toEqual(migrated);
    const secondSnapshot = migrateDocument(migrated);
    expect(secondSnapshot).toEqual(migrated);
    expect(secondSnapshot).not.toBe(migrated);
    expect(secondSnapshot.glyphs).not.toBe(migrated.glyphs);
    migrated.glyphs[0]!.x += 1;
    expect(migrated.glyphs[0]!.x).not.toBe(v1.glyphs[0]!.x);
    expect(v1.schemaVersion).toBe(1);
  });

  it('enforces version-specific fields and validates stored profile data', () => {
    const doc = compose({ ...base, style: 'archaic' });
    if (doc.schemaVersion !== 2 || !doc.styleProfile) throw new Error('expected profile');
    const invalid = [
      { ...doc, styleProfile: { ...doc.styleProfile, axisDrift: 1 } },
      { ...doc, styleProfile: { ...doc.styleProfile, baseSpacing: NaN } },
      { ...doc, styleProfile: { ...doc.styleProfile, extra: 1 } },
      { ...doc, styleProfile: undefined },
      { ...doc, schemaVersion: 1 },
      { ...doc, schemaVersion: 3 },
      { ...(legacy as object), style: 'spacious' },
      { ...(legacy as object), styleProfile: null },
    ];
    for (const value of invalid) expect(validateDocument(value).valid).toBe(false);
    const withoutProfile = { ...doc } as Partial<typeof doc>;
    delete withoutProfile.styleProfile;
    expect(validateDocument(withoutProfile).valid).toBe(false);
    expect(validateDocument({ ...doc, styleProfile: null }).valid).toBe(true);
    expect(() => migrateDocument({ ...doc, styleProfile: { ...doc.styleProfile, extra: 1 } })).toThrow();
    let called = false;
    const profileWithGetter = { ...doc.styleProfile, get axisDrift() { called = true; return 0.2; } };
    expect(validateDocument({ ...doc, styleProfile: profileWithGetter }).valid).toBe(false);
    expect(called).toBe(false);
  });
});
