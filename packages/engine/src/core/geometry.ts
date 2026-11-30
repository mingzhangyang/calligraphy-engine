/** Permit floating-point noise without letting tiny canvases inherit a large absolute slack. */
export function boundsTolerance(span: number): number {
  return Math.min(1e-8, span * 1e-12);
}
