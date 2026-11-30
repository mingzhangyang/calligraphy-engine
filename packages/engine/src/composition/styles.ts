/** Dimensionless preset strengths; drift and spacing are measured in em units. */
export interface StyleProfile {
  axisDrift: number;
  sizeVariation: number;
  spacingVariation: number;
  baseSpacing: number;
}

export const STYLE_NAMES = Object.freeze(['formal', 'spacious', 'flowing', 'rhythmic', 'archaic', 'unrestrained'] as const);
export type CompositionStyle = typeof STYLE_NAMES[number];
export type LegacyCompositionStyle = 'formal' | 'flowing' | 'rhythmic';

/** Presets describe spatial composition, independent of any font or glyph resource. */
export const STYLE_PRESETS: Readonly<Record<CompositionStyle, Readonly<StyleProfile>>> = Object.freeze({
  formal: Object.freeze({ axisDrift: 0, sizeVariation: 0, spacingVariation: 0, baseSpacing: 0.13 }),
  spacious: Object.freeze({ axisDrift: 0.04, sizeVariation: 0.04, spacingVariation: 0.02, baseSpacing: 0.30 }),
  flowing: Object.freeze({ axisDrift: 0.27, sizeVariation: 0.08, spacingVariation: 0.04, baseSpacing: 0.13 }),
  rhythmic: Object.freeze({ axisDrift: 0.10, sizeVariation: 0.24, spacingVariation: 0.10, baseSpacing: 0.13 }),
  archaic: Object.freeze({ axisDrift: 0.07, sizeVariation: 0.14, spacingVariation: 0.04, baseSpacing: 0.22 }),
  unrestrained: Object.freeze({ axisDrift: 0.32, sizeVariation: 0.30, spacingVariation: 0.12, baseSpacing: 0.16 }),
});

/** Bounds keep glyphs positive, gaps positive and the placement search monotonic. */
export const STYLE_PROFILE_RANGES: Readonly<Record<keyof StyleProfile, readonly [number, number]>> = Object.freeze({
  axisDrift: Object.freeze([0, 0.35] as const),
  sizeVariation: Object.freeze([0, 0.30] as const),
  spacingVariation: Object.freeze([0, 0.12] as const),
  baseSpacing: Object.freeze([0.13, 0.40] as const),
});
