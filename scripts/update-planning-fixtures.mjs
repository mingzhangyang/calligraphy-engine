import { readFileSync, writeFileSync } from 'node:fs';
import { URL } from 'node:url';
import { composeArtwork } from '../packages/engine/dist/index.js';

const file = new URL('../fixtures/planning-samples.json', import.meta.url);
const fixtures = JSON.parse(readFileSync(file, 'utf8'));
const round = value => Number(value.toFixed(6));
const rect = value => [value.x, value.y, value.width, value.height].map(round);
const cases = fixtures.map(({ name, options }) => {
  const { document, plan } = composeArtwork(options);
  return { name, options, expected: {
    contentArea: rect(plan.contentArea),
    columns: plan.columns.map(column => [...rect(column.rect), column.glyphCount]),
    reservations: plan.reservedRegions.map(region => [region.id, region.kind, ...rect(region.rect)]),
    glyphs: document.glyphs.map(glyph => [glyph.text, glyph.sourceIndex, glyph.column, ...[glyph.x, glyph.y, glyph.size, glyph.rotation].map(round)]),
  } };
});
const rows = cases.map(item => `  {\n    "name": ${JSON.stringify(item.name)},\n    "options": ${JSON.stringify(item.options)},\n    "expected": {\n      "contentArea": ${JSON.stringify(item.expected.contentArea)},\n      "columns": ${JSON.stringify(item.expected.columns)},\n      "reservations": ${JSON.stringify(item.expected.reservations)},\n      "glyphs": [\n${item.expected.glyphs.map(glyph => `        ${JSON.stringify(glyph)}`).join(',\n')}\n      ]\n    }\n  }`).join(',\n');
writeFileSync(file, `[\n${rows}\n]\n`);
console.log(`Updated ${cases.length} planning fixtures; review all layout changes.`);
