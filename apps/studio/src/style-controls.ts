import type { CompositionStyle } from '@calligraphy-engine/engine';

/** M0 controls reflect which parameters the selected layout actually uses. */
export function styleControlState(style: CompositionStyle) {
  return {
    freedom: style !== 'formal',
    sizeVariation: style !== 'formal',
    rhythm: style === 'rhythmic',
    regenerate: style !== 'formal',
  };
}
