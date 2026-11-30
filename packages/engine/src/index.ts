import { invalidXmlOffset, segmentColumns, SourceTextError } from './core/text.js';
import { boundsTolerance } from './core/geometry.js';
import { allocateColumns, contentCandidates, preparePlanningArea, type ColumnPlan, type CompositionPlan, type PlanOptions } from './composition/planner.js';
import { createColumnFlow } from './composition/flow.js';
import { STYLE_NAMES, STYLE_PRESETS, STYLE_PROFILE_RANGES, type CompositionStyle, type LegacyCompositionStyle, type StyleProfile } from './composition/styles.js';

/** M0 uses logical em squares, not measured ink. Coordinates are canvas units. */
export interface Point { x: number; y: number }
export interface Rect extends Point { width: number; height: number }
export interface CanvasSpec { width: number; height: number }
export { STYLE_NAMES, STYLE_PRESETS, STYLE_PROFILE_RANGES } from './composition/styles.js';
export type { CompositionStyle, LegacyCompositionStyle, StyleProfile } from './composition/styles.js';
export interface GlyphPlacement extends Point {
  id: string;
  text: string;
  /** UTF-16 offset into sourceText, always at a grapheme boundary. */
  sourceIndex: number;
  variantId?: string;
  column: number;
  size: number;
  /** Clockwise degrees, around (x, y). */
  rotation: number;
  scaleX: number;
  scaleY: number;
  locked: boolean;
}
export interface CompositionSettings {
  fontSize: number;
  margin: number;
  freedom: number;
  sizeVariation: number;
  rhythm: number;
}
interface DocumentBase {
  engineVersion: string;
  sourceText: string;
  seed: number;
  canvas: CanvasSpec;
  settings: CompositionSettings;
  glyphs: GlyphPlacement[];
}
export interface CalligraphyDocumentV1 extends DocumentBase {
  schemaVersion: 1;
  style: LegacyCompositionStyle;
}
export interface CalligraphyDocumentV2 extends DocumentBase {
  schemaVersion: 2;
  style: CompositionStyle;
  /** Null means a migrated legacy document did not record its style profile. */
  styleProfile: StyleProfile | null;
}
export type CalligraphyDocument = CalligraphyDocumentV1 | CalligraphyDocumentV2;
export interface ComposeOptions {
  text: string;
  canvas: CanvasSpec;
  style?: CompositionStyle;
  seed?: number;
  fontSize?: number;
  margin?: number;
  freedom?: number;
  sizeVariation?: number;
  rhythm?: number;
  /** Override selected preset strengths; omitted fields retain their preset values. */
  styleProfile?: Partial<StyleProfile>;
}
export type ComposeErrorCode = 'INVALID_INPUT' | 'INSUFFICIENT_SPACE';
export class ComposeError extends Error {
  constructor(public readonly code: ComposeErrorCode, message: string) {
    super(message);
    this.name = 'ComposeError';
  }
}

/** Stable 32-bit Mulberry32 generator. */
export function createRandom(seed: number): () => number {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new ComposeError('INVALID_INPUT', 'seed must be an unsigned 32-bit integer');
  }
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = state;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function numberInRange(name: string, value: number, min: number, max: number, inclusiveMin = true): void {
  if (!Number.isFinite(value) || (inclusiveMin ? value < min : value <= min) || value > max) {
    throw new ComposeError('INVALID_INPUT', `${name} must be finite and ${inclusiveMin ? 'between' : 'greater than'} ${min} and at most ${max}`);
  }
}

/** Axis-aligned bounds of the transformed logical em square. */
export function logicalBounds(glyph: GlyphPlacement): Rect {
  const angle = glyph.rotation * Math.PI / 180;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const width = glyph.size * (glyph.scaleX * cos + glyph.scaleY * sin);
  const height = glyph.size * (glyph.scaleX * sin + glyph.scaleY * cos);
  return { x: glyph.x - width / 2, y: glyph.y - height / 2, width, height };
}

/** Compose explicitly separated columns, in source reading order, right to left. */
interface PreparedComposition {
  text: string;
  canvasWidth: number;
  canvasHeight: number;
  style: CompositionStyle;
  seed: number;
  settings: CompositionSettings;
  styleProfile: StyleProfile;
  columns: ReturnType<typeof segmentColumns>;
}

function prepareComposition(options: ComposeOptions): PreparedComposition {
  if (!options || typeof options !== 'object') {
    throw new ComposeError('INVALID_INPUT', 'text and canvas are required');
  }
  const text = options.text;
  if (typeof text !== 'string') {
    throw new ComposeError('INVALID_INPUT', 'text and canvas are required');
  }
  const canvas = options.canvas;
  if (!canvas || typeof canvas !== 'object') {
    throw new ComposeError('INVALID_INPUT', 'text and canvas are required');
  }
  const { width: canvasWidth, height: canvasHeight } = canvas;
  numberInRange('canvas.width', canvasWidth, 0, 1_000_000, false);
  numberInRange('canvas.height', canvasHeight, 0, 1_000_000, false);
  const invalidXml = invalidXmlOffset(text);
  if (invalidXml !== undefined) throw new ComposeError('INVALID_INPUT', `text contains a character not allowed in XML 1.0 at UTF-16 offset ${invalidXml}`);
  const style = options.style ?? 'formal';
  if (!(STYLE_NAMES as readonly string[]).includes(style)) throw new ComposeError('INVALID_INPUT', 'unknown composition style');
  const requestedSeed = options.seed ?? 2026;
  createRandom(requestedSeed); // validate once before planning any candidates
  const seed = requestedSeed === 0 ? 0 : requestedSeed;
  const settings: CompositionSettings = {
    fontSize: options.fontSize ?? 96, margin: options.margin ?? 80,
    freedom: options.freedom ?? 0.6, sizeVariation: options.sizeVariation ?? 0.5, rhythm: options.rhythm ?? 0.5,
  };
  numberInRange('fontSize', settings.fontSize, 0, 1_000_000, false);
  numberInRange('margin', settings.margin, 0, 500_000);
  numberInRange('freedom', settings.freedom, 0, 1);
  numberInRange('sizeVariation', settings.sizeVariation, 0, 1);
  numberInRange('rhythm', settings.rhythm, 0, 1);
  const styleProfile: StyleProfile = { ...STYLE_PRESETS[style] };
  const overrides = options.styleProfile;
  if (overrides !== undefined) {
    if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) throw new ComposeError('INVALID_INPUT', 'styleProfile must be an object');
    const prototype = Object.getPrototypeOf(overrides);
    if (prototype !== Object.prototype && prototype !== null) throw new ComposeError('INVALID_INPUT', 'styleProfile must be a plain object');
    for (const key of Reflect.ownKeys(overrides)) {
      if (typeof key !== 'string' || !Object.hasOwn(STYLE_PROFILE_RANGES, key)) throw new ComposeError('INVALID_INPUT', `unknown styleProfile field: ${String(key)}`);
      const descriptor = Object.getOwnPropertyDescriptor(overrides, key)!;
      if (!descriptor.enumerable || !('value' in descriptor)) throw new ComposeError('INVALID_INPUT', `styleProfile.${key} must be an enumerable data property`);
      const field = key as keyof StyleProfile;
      const value: unknown = descriptor.value;
      const [min, max] = STYLE_PROFILE_RANGES[field];
      if (typeof value !== 'number') throw new ComposeError('INVALID_INPUT', `styleProfile.${key} must be a number`);
      numberInRange(`styleProfile.${key}`, value, min, max);
      styleProfile[field] = value === 0 ? 0 : value;
    }
  }
  // JSON has no distinct negative zero; emit canonical zeros for stable round trips.
  if (settings.margin === 0) settings.margin = 0;
  if (settings.freedom === 0) settings.freedom = 0;
  if (settings.sizeVariation === 0) settings.sizeVariation = 0;
  if (settings.rhythm === 0) settings.rhythm = 0;
  const width = canvasWidth - 2 * settings.margin;
  const height = canvasHeight - 2 * settings.margin;
  if (width <= 0 || height <= 0) throw new ComposeError('INSUFFICIENT_SPACE', 'margins leave no usable canvas area');

  // Segment the original string so sourceIndex remains an exact UTF-16 offset, including CRLF.
  let columns;
  try { columns = segmentColumns(text); }
  catch (error) {
    if (error instanceof SourceTextError) throw new ComposeError('INVALID_INPUT', error.message);
    throw error;
  }
  return { text, canvasWidth, canvasHeight, style, seed, settings, styleProfile, columns };
}

function layoutComposition(prepared: PreparedComposition, plannedColumns?: readonly ColumnPlan[]): CalligraphyDocumentV2 {
  const { text, canvasWidth, canvasHeight, style, seed, settings, styleProfile, columns } = prepared;
  const random = createRandom(seed);
  const glyphs: GlyphPlacement[] = [];
  const columnWidth = (canvasWidth - 2 * settings.margin) / columns.length;
  for (const [column, items] of columns.entries()) {
    const phase = random() * Math.PI * 2;
    const phase2 = random() * Math.PI * 2;
    const lane = plannedColumns?.[column]?.rect;
    const center = lane ? lane.x + lane.width / 2 : canvasWidth - settings.margin - columnWidth * (column + 0.5);
    const laneTop = lane ? lane.y : settings.margin;
    const laneRight = lane ? lane.x + lane.width : canvasWidth - settings.margin - column * columnWidth;
    const laneLeft = lane ? lane.x : laneRight - columnWidth;
    const laneBottom = lane ? lane.y + lane.height : canvasHeight - settings.margin;
    const flow = createColumnFlow(styleProfile, settings, center, laneTop, laneRight - laneLeft, phase, phase2);
    let cursor = laneTop;
    let previousBottom: number | undefined;
    for (const [i, item] of items.entries()) {
      // Find the first center whose transformed logical box starts at or below the cursor.
      // The signal varies slowly enough that y - extent(y) is strictly increasing.
      let y: number;
      // M2-B always bisected flowing/rhythmic, even for uniform glyphs.
      // Preserve their exact floating-point placements when variation is zero or drift is lane-limited.
      if (flow.uniformGlyphs && style !== 'flowing' && style !== 'rhythmic') {
        y = cursor + settings.fontSize / 2;
      } else {
        let low = cursor;
        let high = cursor + flow.maxSize * Math.SQRT1_2;
        if (!(high > cursor)) throw new ComposeError('INSUFFICIENT_SPACE', `column ${column + 1}, grapheme ${i + 1} is too small for canvas coordinate precision`);
        for (let step = 0; step < 48; step++) {
          const mid = low + (high - low) / 2;
          if (mid === low || mid === high) break;
          if (mid - flow.sample(mid).extent >= cursor) high = mid;
          else low = mid;
        }
        y = high;
      }
      const { x, rotation, size, extent } = flow.sample(y);
      if (!(y > cursor) || !(extent > 0) || ![x, y, rotation, size, extent].every(Number.isFinite)) {
        throw new ComposeError('INSUFFICIENT_SPACE', `column ${column + 1}, grapheme ${i + 1} cannot be represented at this canvas scale`);
      }
      const glyph: GlyphPlacement = { id: `g${item.index}`, text: item.text, sourceIndex: item.index, column, x, y, size, rotation, scaleX: 1, scaleY: 1, locked: false };
      const bounds = logicalBounds(glyph);
      const bottom = bounds.y + bounds.height;
      // Check the actual rounded bounds, not only the unrounded half-extent.
      if (!Number.isFinite(bottom) || !(bottom > bounds.y) || (previousBottom !== undefined && !(bounds.y > previousBottom))) {
        throw new ComposeError('INSUFFICIENT_SPACE', `column ${column + 1}, grapheme ${i + 1} has no representable logical height or separation`);
      }
      // Each column owns a lane: this is conservative logical geometry, never ink collision detection.
      const epsilonX = boundsTolerance(canvasWidth);
      const epsilonY = boundsTolerance(canvasHeight);
      if (bounds.x < laneLeft - epsilonX || bounds.x + bounds.width > laneRight + epsilonX || bounds.y < laneTop - epsilonY || bounds.y + bounds.height > laneBottom + epsilonY) {
        throw new ComposeError('INSUFFICIENT_SPACE', `column ${column + 1}, grapheme ${i + 1} does not fit; enlarge canvas or reduce font size/margins`);
      }
      glyphs.push(glyph);
      const gap = flow.gap(y + extent);
      const nextCursor = y + extent + gap;
      if (i + 1 < items.length && (!Number.isFinite(nextCursor) || !(nextCursor > Math.max(bottom, y + extent)))) {
        throw new ComposeError('INSUFFICIENT_SPACE', `column ${column + 1}, grapheme ${i + 1} has no representable following gap`);
      }
      previousBottom = bottom;
      cursor = nextCursor;
    }
  }
  return { schemaVersion: 2, engineVersion: '0.0.0-m2c', sourceText: text, seed, canvas: { width: canvasWidth, height: canvasHeight }, style, settings, styleProfile: { ...styleProfile }, glyphs };
}


/** Compose with the original uniform-margin layout. */
export function compose(options: ComposeOptions): CalligraphyDocumentV2 {
  return layoutComposition(prepareComposition(options));
}

export interface ArtworkOptions extends Omit<ComposeOptions, 'canvas' | 'margin'>, PlanOptions {}
export interface ArtworkComposition { document: CalligraphyDocumentV2; plan: CompositionPlan }

/** Plan a format and explicit blank regions, then compose in a feasible set of lanes. */
export function composeArtwork(options: ArtworkOptions): ArtworkComposition {
  if (!options || typeof options !== 'object') throw new ComposeError('INVALID_INPUT', 'artwork options are required');
  const { text, style, seed, fontSize, freedom, sizeVariation, rhythm, styleProfile } = options;
  const area = preparePlanningArea(options);
  const margin = Math.min(area.margins.top, area.margins.right, area.margins.bottom, area.margins.left);
  const composeOptions: ComposeOptions = { text, canvas: area.canvas, margin };
  if (style !== undefined) composeOptions.style = style;
  if (seed !== undefined) composeOptions.seed = seed;
  if (fontSize !== undefined) composeOptions.fontSize = fontSize;
  if (freedom !== undefined) composeOptions.freedom = freedom;
  if (sizeVariation !== undefined) composeOptions.sizeVariation = sizeVariation;
  if (rhythm !== undefined) composeOptions.rhythm = rhythm;
  if (styleProfile !== undefined) composeOptions.styleProfile = styleProfile;
  const prepared = prepareComposition(composeOptions);
  const counts = prepared.columns.map(column => column.length);
  // Validate format-specific column rules even if there is no candidate area.
  allocateColumns(area.format, area.safeArea, counts);
  let reason = 'no unobstructed area is available';
  let sawFailure = false;
  for (const contentArea of contentCandidates(area)) {
    try {
      const columns = allocateColumns(area.format, contentArea, counts);
      const document = layoutComposition(prepared, columns);
      return { document, plan: { ...area, contentArea, columns } };
    } catch (error) {
      if (!(error instanceof ComposeError) || error.code !== 'INSUFFICIENT_SPACE') throw error;
      if (!sawFailure) reason = error.message;
      sawFailure = true;
    }
  }
  throw new ComposeError('INSUFFICIENT_SPACE', `no feasible main text area: ${reason}`);
}

export type { ArtworkFormat, ReservationKind, Margins, ReservedRegion, ColumnPlan, CompositionPlan, PlanOptions } from './composition/planner.js';

export { resolveGlyphs, MissingGlyphError } from './glyph/provider.js';
export type { GlyphProvider, GlyphRequest, GlyphVariant, GlyphResourceRef, GlyphLicense, GlyphResolution, ResolvedGlyph, MissingGlyph, ResolveGlyphOptions } from './glyph/provider.js';
export { renderSVG } from './renderers/svg.js';
export type { RenderOptions } from './renderers/common.js';
export { renderCanvas } from './adapters/canvas.js';
export type { CanvasTarget } from './adapters/canvas.js';

export { validateDocument, serializeDocument, deserializeDocument, migrateDocument, DocumentError } from './document/codec.js';
export type { DocumentIssue, DocumentValidationResult } from './document/codec.js';
