/** A source segment keeps its original UTF-16 offset and explicit column. */
export interface SourceSegment { text: string; index: number }

export class SourceTextError extends Error {}

export function invalidXmlOffset(text: string): number | undefined {
  // /u treats valid surrogate pairs as one code point.
  return text.match(/[\uD800-\uDFFF\uFFFE\uFFFF]/u)?.index;
}

/** Split at grapheme boundaries, retaining empty columns and whitespace slots. */
export function segmentColumns(text: string): SourceSegment[][] {
  const columns: SourceSegment[][] = [[]];
  for (const part of new Intl.Segmenter('und', { granularity: 'grapheme' }).segment(text)) {
    if (part.segment === '\n' || part.segment === '\r' || part.segment === '\r\n') columns.push([]);
    else {
      if (/[^\S\r\n]/u.test(part.segment) && part.segment !== ' ' && part.segment !== '\t' && part.segment !== '\u3000') {
        throw new SourceTextError('unsupported whitespace; use space, ideographic space, tab or newline');
      }
      if (/\p{Cc}/u.test(part.segment) && part.segment !== '\t') throw new SourceTextError('unsupported control character');
      columns[columns.length - 1]!.push({ text: part.segment, index: part.index });
    }
  }
  return columns;
}
