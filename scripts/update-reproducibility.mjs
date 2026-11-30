import { readFileSync, writeFileSync } from 'node:fs';
import { URL } from 'node:url';
import { compose } from '../packages/engine/dist/index.js';

const samples = JSON.parse(readFileSync(new URL('../fixtures/visual-samples.json', import.meta.url), 'utf8'));
const cases = [];
for (const sample of samples) {
  for (const style of ['formal', 'flowing', 'rhythmic']) {
    const input = { text: sample.text, canvas: { width: 800, height: 1200 }, fontSize: 96, margin: 80, style, seed: sample.seed };
    const glyphs = compose(input).glyphs.map(g => [g.id, g.text, g.sourceIndex, g.column, Number(g.x.toFixed(6)), Number(g.y.toFixed(6)), Number(g.size.toFixed(6)), Number(g.rotation.toFixed(6)), g.scaleX, g.scaleY, g.locked]);
    cases.push({ name: `${sample.name}-${style}`, input, glyphs });
  }
}
const body = cases.map(item => `    {\n      "name": ${JSON.stringify(item.name)},\n      "input": ${JSON.stringify(item.input)},\n      "glyphs": [\n${item.glyphs.map(glyph => `        ${JSON.stringify(glyph)}`).join(',\n')}\n      ]\n    }`).join(',\n');
writeFileSync(new URL('../fixtures/reproducibility.json', import.meta.url), `{\n  "format": "glyph-layout-6dp-v1",\n  "cases": [\n${body}\n  ]\n}\n`);
console.log(`Updated ${cases.length} reproducibility fixtures; review all layout changes.`);
