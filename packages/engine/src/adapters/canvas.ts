import type { CalligraphyDocument } from '../index.js';
import { DEFAULT_BACKGROUND, DEFAULT_INK, renderFonts, type RenderOptions } from '../renderers/common.js';

/** Structural subset implemented by CanvasRenderingContext2D, with no DOM dependency. */
export interface CanvasTarget {
  fillStyle: unknown;
  font: string;
  textAlign: 'start' | 'end' | 'left' | 'right' | 'center';
  textBaseline: 'top' | 'hanging' | 'middle' | 'alphabetic' | 'ideographic' | 'bottom';
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;
  scale(x: number, y: number): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  fillText(text: string, x: number, y: number): void;
}

/** Draws in logical units into the supplied context; caller owns canvas size and DPR. */
export function renderCanvas(document: CalligraphyDocument, target: CanvasTarget, options: RenderOptions = {}): void {
  const fonts = renderFonts(document, options);
  target.save();
  try {
    target.fillStyle = options.background ?? DEFAULT_BACKGROUND;
    target.fillRect(0, 0, document.canvas.width, document.canvas.height);
    target.fillStyle = options.ink ?? DEFAULT_INK;
    target.textAlign = 'center';
    target.textBaseline = 'middle';
    for (const [index, glyph] of document.glyphs.entries()) {
      target.save();
      try {
        target.translate(glyph.x, glyph.y);
        target.rotate(glyph.rotation * Math.PI / 180);
        target.scale(glyph.scaleX, glyph.scaleY);
        target.font = `${glyph.size}px ${fonts[index]}`;
        target.fillText(glyph.text, 0, 0);
      } finally {
        target.restore();
      }
    }
  } finally {
    target.restore();
  }
}
