import type { CompositionSettings, CompositionStyle } from '../index.js';

interface FlowSample {
  x: number;
  rotation: number;
  size: number;
  extent: number;
}

/** A bounded, continuously differentiable axis and a shared rhythm signal. */
export function createColumnFlow(
  style: CompositionStyle, settings: CompositionSettings, center: number, top: number,
  laneWidth: number, phase: number, phase2: number,
) {
  const flowing = style === 'flowing';
  const rhythmic = style === 'rhythmic';
  const scaleStrength = rhythmic ? 0.24 : flowing ? 0.08 : 0;
  const gapStrength = rhythmic ? 0.1 : flowing ? 0.04 : 0;
  const maxSize = settings.fontSize * (1 + scaleStrength * settings.sizeVariation);
  const desiredDrift = settings.fontSize * settings.freedom * (flowing ? 0.27 : rhythmic ? 0.1 : 0);

  // Bound the whole path against the widest possible rotated glyph, not just sampled points.
  // If a lane is narrower still, suppress drift and check the actual glyphs individually.
  const maxSlope = desiredDrift / settings.fontSize * 0.55 * (0.75 + 0.25 * 0.5);
  const maxAngle = Math.atan(maxSlope);
  const maxHalfWidth = maxSize / 2 * (Math.cos(maxAngle) + Math.sin(maxAngle));
  const drift = Math.max(0, Math.min(desiredDrift, laneWidth / 2 - maxHalfWidth));

  function waves(y: number) {
    const u = (y - top) / settings.fontSize;
    const a = 0.55 * u + phase;
    const b = 0.275 * u + phase2;
    return {
      pulse: 0.75 * Math.sin(a) + 0.25 * Math.sin(b),
      slope: drift / settings.fontSize * (0.75 * 0.55 * Math.cos(a) + 0.25 * 0.275 * Math.cos(b)),
    };
  }

  function sample(y: number): FlowSample {
    const { pulse, slope } = waves(y);
    const size = settings.fontSize * (1 + scaleStrength * settings.sizeVariation * pulse);
    // A positive clockwise rotation tilts the vertical glyph axis left in canvas coordinates.
    const angle = -Math.atan(slope);
    const rotation = angle === 0 ? 0 : angle * 180 / Math.PI;
    const extent = size / 2 * (Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle)));
    return { x: center + drift * pulse, rotation, size, extent };
  }

  return {
    maxSize,
    sample,
    gap(y: number) {
      return settings.fontSize * (0.13 + gapStrength * settings.rhythm * waves(y).pulse);
    },
  };
}
