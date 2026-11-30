import type { CalligraphyDocument } from '../index.js';
import { DEFAULT_BACKGROUND, DEFAULT_INK, renderFonts, type RenderOptions } from './common.js';

function xml(value: string): string {
  for (const character of value) {
    const code = character.codePointAt(0)!;
    if (!(code === 9 || code === 10 || code === 13 || (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff))) {
      throw new TypeError('value contains a character not allowed in XML 1.0');
    }
  }
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

/** Pure SVG serializer. The stored placements are authoritative; this never composes. */
export function renderSVG(document: CalligraphyDocument, options: RenderOptions = {}): string {
  const fonts = renderFonts(document, options);
  const { width, height } = document.canvas;
  const ink = xml(options.ink ?? DEFAULT_INK);
  const background = xml(options.background ?? DEFAULT_BACKGROUND);
  const glyphs = document.glyphs.map((glyph, index) => {
    const transform = `translate(${glyph.x} ${glyph.y}) rotate(${glyph.rotation}) scale(${glyph.scaleX} ${glyph.scaleY})`;
    return `<text x="0" y="0" font-size="${glyph.size}" font-family="${xml(fonts[index]!)}" transform="${transform}" xml:space="preserve">${xml(glyph.text)}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><rect x="0" y="0" width="${width}" height="${height}" fill="${background}"/><g fill="${ink}" text-anchor="middle" dominant-baseline="central">${glyphs}</g></svg>`;
}
