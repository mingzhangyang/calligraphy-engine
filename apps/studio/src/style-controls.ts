import type { CompositionStyle } from '@calligraphy-engine/engine';

/** Controls reflect which parameters the selected layout actually uses. */
export function styleControlState(style: CompositionStyle) {
  return {
    freedom: style !== 'formal',
    sizeVariation: style !== 'formal',
    rhythm: style !== 'formal',
    regenerate: style !== 'formal',
  };
}
