import { STYLE_PRESETS, type CompositionStyle } from '@calligraphy-engine/engine';

/** Controls reflect which parameters the selected layout actually uses. */
export function styleControlState(style: CompositionStyle) {
  const profile = STYLE_PRESETS[style];
  return {
    freedom: profile.axisDrift > 0,
    sizeVariation: profile.sizeVariation > 0,
    rhythm: profile.spacingVariation > 0,
    regenerate: profile.axisDrift > 0 || profile.sizeVariation > 0 || profile.spacingVariation > 0,
  };
}
