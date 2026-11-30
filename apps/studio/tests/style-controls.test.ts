import { describe, expect, it } from 'vitest';
import { styleControlState } from '../src/style-controls';

describe('style control availability', () => {
  it('disables all variation controls and regeneration in formal', () => {
    expect(styleControlState('formal')).toEqual({ freedom: false, sizeVariation: false, rhythm: false, regenerate: false });
  });
  it('enables all variation controls in flowing', () => {
    expect(styleControlState('flowing')).toEqual({ freedom: true, sizeVariation: true, rhythm: true, regenerate: true });
  });
  it('enables all variation controls in rhythmic', () => {
    expect(styleControlState('rhythmic')).toEqual({ freedom: true, sizeVariation: true, rhythm: true, regenerate: true });
  });
  it.each(['spacious', 'archaic', 'unrestrained'] as const)('enables the controls used by %s', style => {
    expect(styleControlState(style)).toEqual({ freedom: true, sizeVariation: true, rhythm: true, regenerate: true });
  });
});
