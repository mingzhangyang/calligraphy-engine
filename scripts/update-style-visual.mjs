import { writeFileSync } from 'node:fs';
import { URL } from 'node:url';
import { compose, renderSVG, STYLE_NAMES } from '../packages/engine/dist/index.js';

const labels = {
  formal: '端庄 · Formal', spacious: '疏朗 · Spacious', flowing: '飘逸 · Flowing',
  rhythmic: '跌宕 · Rhythmic', archaic: '古拙 · Archaic', unrestrained: '奔放 · Unrestrained',
};
const input = {
  text: '朝辭白帝彩雲間\n千里江陵一日還\n兩岸猿聲啼不住', canvas: { width: 800, height: 1200 },
  seed: 2026, fontSize: 96, margin: 80, freedom: 1, sizeVariation: 1, rhythm: 1,
};
const panels = STYLE_NAMES.map((style, index) => {
  const x = 40 + index % 3 * 340;
  const y = 110 + Math.floor(index / 3) * 490;
  const svg = renderSVG(compose({ ...input, style }), { fontFamily: 'Noto Serif CJK SC, serif' })
    .replace('<svg ', `<svg x="${x}" y="${y + 32}" width="300" height="450" `);
  return `<text x="${x}" y="${y + 18}" font-size="18">${labels[style]}</text>${svg}`;
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1060" height="1110" viewBox="0 0 1060 1110">
<rect width="100%" height="100%" fill="#e9e4dc"/>
<g font-family="Noto Sans CJK SC, sans-serif" fill="#302d2a"><text x="40" y="43" font-size="26" font-weight="bold">M2-C · Six composition styles</text>
<text x="40" y="72" font-size="15">Same text, seed 2026 and variation controls at 100% · font rendered from the local system</text>
${panels.join('\n')}
</g></svg>\n`;
writeFileSync(new URL('../fixtures/m2c-style-comparison.svg', import.meta.url), svg);
console.log('Updated six-style visual comparison; review its rendered output.');
