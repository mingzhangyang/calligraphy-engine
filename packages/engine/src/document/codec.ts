import { invalidXmlOffset, segmentColumns, SourceTextError } from '../core/text.js';
import { boundsTolerance } from '../core/geometry.js';
import { logicalBounds, type CalligraphyDocument, type CalligraphyDocumentV2, type CompositionStyle, type LegacyCompositionStyle, type GlyphPlacement, type StyleProfile } from '../index.js';
import { STYLE_NAMES, STYLE_PROFILE_RANGES } from '../composition/styles.js';

export interface DocumentIssue {
  code: 'INVALID_TYPE' | 'INVALID_VALUE' | 'UNKNOWN_FIELD' | 'UNSUPPORTED_VERSION' | 'TEXT_MISMATCH' | 'DUPLICATE_ID' | 'OUT_OF_BOUNDS' | 'INVALID_JSON';
  path: string;
  message: string;
}
export type DocumentValidationResult =
  | { valid: true; document: CalligraphyDocument }
  | { valid: false; issues: readonly DocumentIssue[] };

export class DocumentError extends Error {
  constructor(public readonly issues: readonly DocumentIssue[]) {
    super(issues.map(issue => `${issue.path}: ${issue.message}`).join('; '));
    this.name = 'DocumentError';
  }
}

type Fields = Map<string, unknown>;

/** Validate and snapshot schema 1 or 2 without invoking user-defined getters or toJSON methods. */
export function validateDocument(input: unknown): DocumentValidationResult {
  const issues: DocumentIssue[] = [];
  const issue = (code: DocumentIssue['code'], path: string, message: string) => { issues.push({ code, path, message }); };
  function record(value: unknown, path: string, required: readonly string[], optional: readonly string[] = []): Fields | undefined {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      issue('INVALID_TYPE', path, 'expected an object'); return undefined;
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      issue('INVALID_TYPE', path, 'expected a plain object'); return undefined;
    }
    const fields: Fields = new Map();
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== 'string') { issue('UNKNOWN_FIELD', path, 'symbol properties are not supported'); continue; }
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
      if (!required.includes(key) && !optional.includes(key)) { issue('UNKNOWN_FIELD', `${path}.${key}`, 'unknown field'); continue; }
      if (!descriptor.enumerable || !('value' in descriptor)) { issue('INVALID_TYPE', `${path}.${key}`, 'expected an enumerable data property'); continue; }
      fields.set(key, descriptor.value);
    }
    for (const key of required) if (!fields.has(key)) issue('INVALID_TYPE', `${path}.${key}`, 'missing required field');
    return fields;
  }
  function array(value: unknown, path: string): unknown[] | undefined {
    if (!Array.isArray(value)) { issue('INVALID_TYPE', path, 'expected an array'); return undefined; }
    const length = Object.getOwnPropertyDescriptor(value, 'length')!.value as number;
    const keys = Reflect.ownKeys(value).filter(key => key !== 'length');
    if (keys.length !== length) { issue('INVALID_TYPE', path, 'expected a dense array without extra properties'); return undefined; }
    const result: unknown[] = [];
    for (let i = 0; i < length; i++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) {
        issue('INVALID_TYPE', `${path}[${i}]`, 'expected an array data element'); return undefined;
      }
      result.push(descriptor.value);
    }
    return result;
  }
  function string(fields: Fields | undefined, key: string, path: string, allowEmpty = false): string | undefined {
    if (!fields?.has(key)) return undefined;
    const value = fields.get(key);
    if (typeof value !== 'string' || (!allowEmpty && !value.trim())) {
      issue('INVALID_VALUE', `${path}.${key}`, allowEmpty ? 'expected a string' : 'expected a non-empty string'); return undefined;
    }
    return value;
  }
  function number(fields: Fields | undefined, key: string, path: string, valid: (value: number) => boolean, message: string): number | undefined {
    if (!fields?.has(key)) return undefined;
    const value = fields.get(key);
    if (typeof value !== 'number' || !Number.isFinite(value) || !valid(value)) {
      issue('INVALID_VALUE', `${path}.${key}`, message); return undefined;
    }
    return value === 0 ? 0 : value; // JSON normalizes negative zero.
  }
  function boolean(fields: Fields | undefined, key: string, path: string): boolean | undefined {
    if (!fields?.has(key)) return undefined;
    const value = fields.get(key);
    if (typeof value !== 'boolean') { issue('INVALID_VALUE', `${path}.${key}`, 'expected a boolean'); return undefined; }
    return value;
  }
  const finite = () => true;
  const positive = (value: number) => value > 0;
  const unit = (value: number) => value >= 0 && value <= 1;
  try {
    const root = record(input, '$', ['schemaVersion', 'engineVersion', 'sourceText', 'seed', 'canvas', 'style', 'settings', 'glyphs'], ['styleProfile']);
    if (!root) return { valid: false, issues };
    const version = number(root, 'schemaVersion', '$', value => Number.isSafeInteger(value) && value >= 0, 'expected a non-negative integer schema version');
    if (version !== undefined && version !== 1 && version !== 2) {
      issue('UNSUPPORTED_VERSION', '$.schemaVersion', `schema version ${version} is unsupported; versions 1 and 2 are available`);
      return { valid: false, issues };
    }
    if (version === 1 && root.has('styleProfile')) issue('UNKNOWN_FIELD', '$.styleProfile', 'schema 1 does not include a style profile');
    if (version === 2 && !root.has('styleProfile')) issue('INVALID_TYPE', '$.styleProfile', 'missing required field');
    const engineVersion = string(root, 'engineVersion', '$');
    const sourceText = string(root, 'sourceText', '$', true);
    const seed = number(root, 'seed', '$', value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff, 'expected an unsigned 32-bit integer');
    const style = string(root, 'style', '$');
    const knownStyles: readonly string[] = version === 1 ? ['formal', 'flowing', 'rhythmic'] : STYLE_NAMES;
    if (style !== undefined && !knownStyles.includes(style)) issue('INVALID_VALUE', '$.style', 'unknown composition style');
    const canvas = root.has('canvas') ? record(root.get('canvas'), '$.canvas', ['width', 'height']) : undefined;
    const width = number(canvas, 'width', '$.canvas', value => positive(value) && value <= 1_000_000, 'expected a finite number in (0, 1000000]');
    const height = number(canvas, 'height', '$.canvas', value => positive(value) && value <= 1_000_000, 'expected a finite number in (0, 1000000]');
    const settings = root.has('settings') ? record(root.get('settings'), '$.settings', ['fontSize', 'margin', 'freedom', 'sizeVariation', 'rhythm']) : undefined;
    const fontSize = number(settings, 'fontSize', '$.settings', value => positive(value) && value <= 1_000_000, 'expected a finite number in (0, 1000000]');
    const margin = number(settings, 'margin', '$.settings', value => value >= 0 && value <= 500_000, 'expected a finite number in [0, 500000]');
    const freedom = number(settings, 'freedom', '$.settings', unit, 'expected a finite number in [0, 1]');
    const sizeVariation = number(settings, 'sizeVariation', '$.settings', unit, 'expected a finite number in [0, 1]');
    const rhythm = number(settings, 'rhythm', '$.settings', unit, 'expected a finite number in [0, 1]');
    let styleProfile: StyleProfile | null = null;
    if (version === 2 && root.has('styleProfile') && root.get('styleProfile') !== null) {
      const fields = record(root.get('styleProfile'), '$.styleProfile', ['axisDrift', 'sizeVariation', 'spacingVariation', 'baseSpacing']);
      const readProfile = (key: keyof StyleProfile) => {
        const [min, max] = STYLE_PROFILE_RANGES[key];
        return number(fields, key, '$.styleProfile', value => value >= min && value <= max, `expected a finite number in [${min}, ${max}]`);
      };
      const axisDrift = readProfile('axisDrift');
      const profileSize = readProfile('sizeVariation');
      const spacingVariation = readProfile('spacingVariation');
      const baseSpacing = readProfile('baseSpacing');
      if (axisDrift !== undefined && profileSize !== undefined && spacingVariation !== undefined && baseSpacing !== undefined) {
        styleProfile = { axisDrift, sizeVariation: profileSize, spacingVariation, baseSpacing };
      }
    }
    if (width !== undefined && height !== undefined && margin !== undefined && (width - 2 * margin <= 0 || height - 2 * margin <= 0)) issue('INVALID_VALUE', '$.settings.margin', 'margins leave no usable canvas area');
    const entries = root.has('glyphs') ? array(root.get('glyphs'), '$.glyphs') : undefined;
    const glyphs: GlyphPlacement[] = [];
    for (const [index, value] of (entries ?? []).entries()) {
      const path = `$.glyphs[${index}]`;
      const fields = record(value, path, ['id', 'text', 'sourceIndex', 'column', 'x', 'y', 'size', 'rotation', 'scaleX', 'scaleY', 'locked'], ['variantId']);
      if (!fields) continue;
      const id = string(fields, 'id', path);
      const text = string(fields, 'text', path, true);
      const sourceIndex = number(fields, 'sourceIndex', path, value => Number.isSafeInteger(value) && value >= 0, 'expected a non-negative safe integer');
      const column = number(fields, 'column', path, value => Number.isSafeInteger(value) && value >= 0, 'expected a non-negative safe integer');
      const x = number(fields, 'x', path, finite, 'expected a finite number');
      const y = number(fields, 'y', path, finite, 'expected a finite number');
      const size = number(fields, 'size', path, positive, 'expected a finite positive number');
      const rotation = number(fields, 'rotation', path, finite, 'expected a finite number');
      const scaleX = number(fields, 'scaleX', path, positive, 'expected a finite positive number');
      const scaleY = number(fields, 'scaleY', path, positive, 'expected a finite positive number');
      const locked = boolean(fields, 'locked', path);
      const variantId = string(fields, 'variantId', path);
      if (id !== undefined && text !== undefined && sourceIndex !== undefined && column !== undefined && x !== undefined && y !== undefined && size !== undefined && rotation !== undefined && scaleX !== undefined && scaleY !== undefined && locked !== undefined) {
        const glyph: GlyphPlacement = { id, text, sourceIndex, column, x, y, size, rotation, scaleX, scaleY, locked };
        if (variantId !== undefined) glyph.variantId = variantId;
        glyphs.push(glyph);
      }
    }
    if (issues.length) return { valid: false, issues };
    const common = { engineVersion: engineVersion!, sourceText: sourceText!, seed: seed!, canvas: { width: width!, height: height! } };
    const documentSettings = { fontSize: fontSize!, margin: margin!, freedom: freedom!, sizeVariation: sizeVariation!, rhythm: rhythm! };
    const document: CalligraphyDocument = version === 1
      ? { schemaVersion: 1, ...common, style: style as LegacyCompositionStyle, settings: documentSettings, glyphs }
      : { schemaVersion: 2, ...common, style: style as CompositionStyle, settings: documentSettings, styleProfile, glyphs };
    const invalidXml = invalidXmlOffset(document.sourceText);
    if (invalidXml !== undefined) issue('INVALID_VALUE', '$.sourceText', `character not allowed in XML 1.0 at UTF-16 offset ${invalidXml}`);
    let expected: { text: string; index: number; column: number }[] = [];
    if (invalidXml === undefined) {
      try { expected = segmentColumns(document.sourceText).flatMap((items, column) => items.map(item => ({ ...item, column }))); }
      catch (error) {
        if (error instanceof SourceTextError) issue('INVALID_VALUE', '$.sourceText', error.message);
        else throw error;
      }
    }
    if (issues.length) return { valid: false, issues };
    if (glyphs.length !== expected.length) issue('TEXT_MISMATCH', '$.glyphs', 'glyph count does not match source graphemes');
    const ids = new Set<string>();
    for (const [index, glyph] of glyphs.entries()) {
      const path = `$.glyphs[${index}]`;
      if (ids.has(glyph.id)) issue('DUPLICATE_ID', `${path}.id`, 'glyph id must be unique');
      ids.add(glyph.id);
      const segment = expected[index];
      if (!segment || glyph.text !== segment.text || glyph.sourceIndex !== segment.index || glyph.column !== segment.column) {
        issue('TEXT_MISMATCH', path, 'text, sourceIndex or column does not match source reading order');
      }
      const bounds = logicalBounds(glyph);
      const epsilonX = boundsTolerance(document.canvas.width);
      const epsilonY = boundsTolerance(document.canvas.height);
      if (!Number.isFinite(bounds.x) || !Number.isFinite(bounds.y) || !Number.isFinite(bounds.width) || !Number.isFinite(bounds.height) || bounds.width <= 0 || bounds.height <= 0 || bounds.x < -epsilonX || bounds.y < -epsilonY || bounds.x + bounds.width > document.canvas.width + epsilonX || bounds.y + bounds.height > document.canvas.height + epsilonY) {
        issue('OUT_OF_BOUNDS', path, 'transformed logical bounds must fit inside the canvas');
      }
    }
    return issues.length ? { valid: false, issues } : { valid: true, document };
  } catch {
    // Proxies or other exotic input can throw during inspection; never execute accessors.
    issue('INVALID_TYPE', '$', 'could not inspect document data');
    return { valid: false, issues };
  }
}

/** Serialize a validated snapshot in a stable field order, without re-composing it. */
export function serializeDocument(document: CalligraphyDocument): string {
  const result = validateDocument(document);
  if (!result.valid) throw new DocumentError(result.issues);
  return JSON.stringify(result.document);
}

/** JSON.parse accepts duplicate object keys; reject them before data can be silently lost. */
function hasDuplicateKeys(json: string): boolean {
  const stack: ({ kind: 'object'; keys: Set<string>; expectingKey: boolean } | { kind: 'array' })[] = [];
  for (let i = 0; i < json.length; i++) {
    const char = json[i];
    if (char === '"') {
      const start = i++;
      while (i < json.length) {
        if (json[i] === '\\') { i += 2; continue; }
        if (json[i] === '"') break;
        i++;
      }
      const frame = stack[stack.length - 1];
      if (frame?.kind === 'object' && frame.expectingKey) {
        const key = JSON.parse(json.slice(start, i + 1)) as string;
        if (frame.keys.has(key)) return true;
        frame.keys.add(key);
        frame.expectingKey = false;
      }
    } else if (char === '{') stack.push({ kind: 'object', keys: new Set(), expectingKey: true });
    else if (char === '[') stack.push({ kind: 'array' });
    else if (char === '}' || char === ']') stack.pop();
    else if (char === ',') {
      const frame = stack[stack.length - 1];
      if (frame?.kind === 'object') frame.expectingKey = true;
    }
  }
  return false;
}

/** Parse known versions without silently changing saved positions or version. */
export function deserializeDocument(json: string): CalligraphyDocument {
  if (typeof json !== 'string') throw new DocumentError([{ code: 'INVALID_JSON', path: '$', message: 'expected a JSON string' }]);
  let input: unknown;
  try { input = JSON.parse(json) as unknown; }
  catch { throw new DocumentError([{ code: 'INVALID_JSON', path: '$', message: 'invalid JSON' }]); }
  if (hasDuplicateKeys(json)) throw new DocumentError([{ code: 'INVALID_JSON', path: '$', message: 'duplicate JSON object key' }]);
  const result = validateDocument(input);
  if (!result.valid) throw new DocumentError(result.issues);
  return result.document;
}

/** Explicitly upgrade schema 1 without inventing a missing historical style profile. */
export function migrateDocument(input: unknown): CalligraphyDocumentV2 {
  const result = validateDocument(input);
  if (!result.valid) throw new DocumentError(result.issues);
  const document = result.document;
  if (document.schemaVersion === 2) return document;
  return { ...document, schemaVersion: 2, styleProfile: null };
}
