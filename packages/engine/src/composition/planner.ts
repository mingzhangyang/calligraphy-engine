import { ComposeError, type CanvasSpec, type Rect } from '../index.js';

export type ArtworkFormat = 'hanging-scroll' | 'square' | 'handscroll' | 'couplet' | 'custom';
export type ReservationKind = 'inscription' | 'seal';
export interface Margins { top: number; right: number; bottom: number; left: number }
export interface ReservedRegion { id: string; kind: ReservationKind; rect: Rect }
export interface ColumnPlan { column: number; glyphCount: number; rect: Rect }
export interface CompositionPlan {
  format: ArtworkFormat;
  canvas: CanvasSpec;
  margins: Margins;
  safeArea: Rect;
  contentArea: Rect;
  columns: ColumnPlan[];
  reservedRegions: ReservedRegion[];
}

const presets: Record<Exclude<ArtworkFormat, 'custom'>, CanvasSpec> = {
  'hanging-scroll': { width: 800, height: 1200 },
  square: { width: 1000, height: 1000 },
  handscroll: { width: 1400, height: 800 },
  couplet: { width: 1000, height: 1200 },
};
export interface PlanOptions {
  format: ArtworkFormat;
  canvas?: CanvasSpec;
  margins?: Margins;
  /** Explicitly request standard blank regions; they do not render text or seals. */
  reserve?: readonly ReservationKind[];
  /** Additional caller-defined blank rectangles, in canvas coordinates. */
  regions?: readonly ReservedRegion[];
}
export interface PlanningArea {
  format: ArtworkFormat;
  canvas: CanvasSpec;
  margins: Margins;
  safeArea: Rect;
  reservedRegions: ReservedRegion[];
}
function validNumber(value: number): boolean { return Number.isFinite(value); }
function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Validate and snapshot the requested frame before trying any layouts. */
export function preparePlanningArea(options: PlanOptions): PlanningArea {
  const format = options.format;
  if (!['hanging-scroll', 'square', 'handscroll', 'couplet', 'custom'].includes(format)) throw new ComposeError('INVALID_INPUT', 'unknown artwork format');
  const suppliedCanvas = options.canvas;
  const preset = format === 'custom' ? undefined : presets[format];
  const source = suppliedCanvas ?? preset;
  if (!source || typeof source !== 'object') throw new ComposeError('INVALID_INPUT', 'custom format requires a canvas');
  const { width, height } = source;
  if (!validNumber(width) || !validNumber(height) || width <= 0 || height <= 0 || width > 1_000_000 || height > 1_000_000) throw new ComposeError('INVALID_INPUT', 'canvas dimensions must be finite and in (0, 1000000]');
  const sourceMargins = options.margins ?? { top: 80, right: 80, bottom: 80, left: 80 };
  if (!sourceMargins || typeof sourceMargins !== 'object') throw new ComposeError('INVALID_INPUT', 'margins must be an object');
  const { top, right, bottom, left } = sourceMargins;
  if (![top, right, bottom, left].every(value => validNumber(value) && value >= 0 && value <= 500_000)) throw new ComposeError('INVALID_INPUT', 'margins must be finite and in [0, 500000]');
  const safeArea: Rect = { x: left, y: top, width: width - left - right, height: height - top - bottom };
  if (safeArea.width <= 0 || safeArea.height <= 0) throw new ComposeError('INSUFFICIENT_SPACE', 'margins leave no usable canvas area');
  const requests = options.reserve ?? [];
  const extra = options.regions ?? [];
  if (!Array.isArray(requests) || !Array.isArray(extra)) throw new ComposeError('INVALID_INPUT', 'reserve and regions must be arrays');
  if (requests.length + extra.length > 4) throw new ComposeError('INVALID_INPUT', 'at most four reserved regions are supported');
  const requested = new Set<ReservationKind>();
  for (const kind of requests) {
    if ((kind !== 'inscription' && kind !== 'seal') || requested.has(kind)) throw new ComposeError('INVALID_INPUT', 'reserve must contain unique inscription or seal requests');
    requested.add(kind);
  }
  const reservedRegions: ReservedRegion[] = [];
  if (requested.has('inscription')) {
    reservedRegions.push({ id: 'auto:inscription', kind: 'inscription', rect: { x: safeArea.x, y: safeArea.y, width: safeArea.width * 0.14, height: safeArea.height * (requested.has('seal') ? 0.65 : 1) } });
  }
  if (requested.has('seal')) {
    const side = Math.min(safeArea.width * 0.18, safeArea.height * 0.18);
    reservedRegions.push({ id: 'auto:seal', kind: 'seal', rect: { x: safeArea.x, y: safeArea.y + safeArea.height - side, width: side, height: side } });
  }
  for (const item of extra) {
    if (!item || typeof item !== 'object') throw new ComposeError('INVALID_INPUT', 'each reserved region needs a non-empty id, kind and rectangle');
    const { id, kind, rect: sourceRect } = item;
    if (typeof id !== 'string' || !id.trim() || (kind !== 'inscription' && kind !== 'seal') || !sourceRect || typeof sourceRect !== 'object') throw new ComposeError('INVALID_INPUT', 'each reserved region needs a non-empty id, kind and rectangle');
    const { x, y, width: w, height: h } = sourceRect;
    reservedRegions.push({ id, kind, rect: { x, y, width: w, height: h } });
  }
  const ids = new Set<string>();
  for (const region of reservedRegions) {
    const rect = region.rect;
    if (ids.has(region.id)) throw new ComposeError('INVALID_INPUT', `duplicate reserved region id: ${region.id}`);
    ids.add(region.id);
    if (![rect.x, rect.y, rect.width, rect.height].every(validNumber) || rect.width <= 0 || rect.height <= 0 || rect.x < safeArea.x || rect.y < safeArea.y || rect.x + rect.width > safeArea.x + safeArea.width || rect.y + rect.height > safeArea.y + safeArea.height) throw new ComposeError('INVALID_INPUT', `reserved region ${region.id} must have positive bounds inside the safe area`);
  }
  for (let i = 0; i < reservedRegions.length; i++) for (let j = i + 1; j < reservedRegions.length; j++) {
    if (overlaps(reservedRegions[i]!.rect, reservedRegions[j]!.rect)) throw new ComposeError('INVALID_INPUT', 'reserved regions must not overlap');
  }
  return { format, canvas: { width, height }, margins: { top, right, bottom, left }, safeArea, reservedRegions };
}

/** Finite candidate rectangles defined by region edges, largest area first. */
export function contentCandidates(area: PlanningArea): Rect[] {
  const safe = area.safeArea;
  if (!area.reservedRegions.length) return [{ ...safe }];
  const xs = [...new Set([safe.x, safe.x + safe.width, ...area.reservedRegions.flatMap(({ rect }) => [rect.x, rect.x + rect.width])])].sort((a, b) => a - b);
  const ys = [...new Set([safe.y, safe.y + safe.height, ...area.reservedRegions.flatMap(({ rect }) => [rect.y, rect.y + rect.height])])].sort((a, b) => a - b);
  const result: Rect[] = [];
  for (let l = 0; l < xs.length; l++) for (let r = l + 1; r < xs.length; r++) {
    for (let t = 0; t < ys.length; t++) for (let b = t + 1; b < ys.length; b++) {
      const rect = { x: xs[l]!, y: ys[t]!, width: xs[r]! - xs[l]!, height: ys[b]! - ys[t]! };
      if (rect.width > 0 && rect.height > 0 && !area.reservedRegions.some(region => overlaps(rect, region.rect))) result.push(rect);
    }
  }
  result.sort((a, b) => (b.width * b.height - a.width * a.height) || (b.width - a.width) || (b.x - a.x) || (a.y - b.y));
  return result;
}

/** Allocate lanes in reading order; couplets reserve a 12% central gutter. */
export function allocateColumns(format: ArtworkFormat, rect: Rect, counts: readonly number[]): ColumnPlan[] {
  if (format === 'couplet') {
    if (counts.length !== 2 || counts.some(count => count === 0)) throw new ComposeError('INVALID_INPUT', 'couplet format requires exactly two non-empty text columns');
    const gutter = rect.width * 0.12;
    const width = (rect.width - gutter) / 2;
    if (!Number.isFinite(width) || width <= 0) throw new ComposeError('INSUFFICIENT_SPACE', 'couplet lanes have no usable width');
    return counts.map((glyphCount, column) => ({ column, glyphCount, rect: { x: rect.x + (column === 0 ? width + gutter : 0), y: rect.y, width, height: rect.height } }));
  }
  const width = rect.width / counts.length;
  if (!Number.isFinite(width) || width <= 0) throw new ComposeError('INSUFFICIENT_SPACE', 'columns have no usable width');
  return counts.map((glyphCount, column) => ({ column, glyphCount, rect: { x: rect.x + rect.width - width * (column + 1), y: rect.y, width, height: rect.height } }));
}
