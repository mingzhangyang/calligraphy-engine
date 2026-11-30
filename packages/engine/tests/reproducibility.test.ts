import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compose, createRandom, type ComposeOptions } from '../src/index';

const fixture = JSON.parse(readFileSync(new URL('../../../fixtures/reproducibility.json', import.meta.url), 'utf8')) as {
  format: string; cases: { name: string; input: ComposeOptions; glyphs: (string | number | boolean)[][] }[];
};

describe('fixed reproducibility fixtures', () => {
  it('keeps the published Mulberry32 sequence for seed zero', () => {
    const random = createRandom(0);
    expect(Array.from({ length: 6 }, () => random() * 4294967296)).toEqual([1144304738, 1416247, 958946056, 627933444, 2007157716, 2340967985]);
  });
  it.each(fixture.cases)('$name preserves the recorded layout', ({ input, glyphs }) => {
    const actual = compose(input).glyphs.map(g => [g.id, g.text, g.sourceIndex, g.column, Number(g.x.toFixed(6)), Number(g.y.toFixed(6)), Number(g.size.toFixed(6)), Number(g.rotation.toFixed(6)), g.scaleX, g.scaleY, g.locked]);
    expect(actual).toEqual(glyphs);
  });
});
