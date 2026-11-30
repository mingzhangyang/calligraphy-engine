import { composeArtwork, ComposeError, logicalBounds, renderSVG, STYLE_PRESETS, type ArtworkFormat, type CompositionPlan, type CalligraphyDocument, type CompositionStyle, type ReservationKind } from '@calligraphy-engine/engine';
import './style.css';
import { styleControlState } from './style-controls';

const DEFAULT_TEXT = '行到水窮處\n坐看雲起時\n偶然值林叟\n談笑無還期';
const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <header class="topbar"><div class="brand"><span class="brand-mark">章</span><span>CALLIGRAPHY <b>STUDIO</b><small>数字书法 · 章法实验</small></span></div><span class="edition">M2-C / COMPOSITION STUDY</span></header>
  <main class="workspace">
    <aside class="controls" aria-label="章法设置">
      <div class="section-heading"><span>创作设置</span><button id="reset" class="text-button" type="button">恢复默认 ↺</button></div>
      <label class="field-label" for="text">正文 <span>TEXT</span></label>
      <textarea id="text" rows="5" spellcheck="false"></textarea>
      <p class="hint">换行开始新的一列，自右向左排列；对联需要两列。</p>
      <label class="field-label" for="format">作品形制 <span>FORMAT</span></label>
      <select id="format">
        <option value="hanging-scroll">竖幅 / Hanging scroll</option>
        <option value="square">斗方 / Square</option>
        <option value="handscroll">横卷 / Handscroll</option>
        <option value="couplet">对联 / Couplet</option>
      </select>
      <fieldset class="reserve-options"><legend class="field-label">留白预留 <span>RESERVE</span></legend>
        <label><input id="reserve-inscription" type="checkbox"> 落款区</label>
        <label><input id="reserve-seal" type="checkbox"> 印章区</label>
      </fieldset>
      <fieldset><legend class="field-label">章法 <span>COMPOSITION</span></legend>
        <div class="styles" role="radiogroup" aria-label="章法风格">
          <label><input type="radio" name="style" value="formal"><span><b>端庄</b><small>Formal</small></span></label>
          <label><input type="radio" name="style" value="spacious"><span><b>疏朗</b><small>Spacious</small></span></label>
          <label><input type="radio" name="style" value="flowing" checked><span><b>飘逸</b><small>Flowing</small></span></label>
          <label><input type="radio" name="style" value="rhythmic"><span><b>跌宕</b><small>Rhythmic</small></span></label>
          <label><input type="radio" name="style" value="archaic"><span><b>古拙</b><small>Archaic</small></span></label>
          <label><input type="radio" name="style" value="unrestrained"><span><b>奔放</b><small>Unrestrained</small></span></label>
        </div>
      </fieldset>
      <div class="sliders">
        <label for="margin"><span>画面边距 <small>MARGIN</small></span><output id="margin-value"></output></label><input id="margin" type="range" min="0" max="160" step="4" value="80">
        <label for="fontSize"><span>基准字形大小 <small>BASE SIZE</small></span><output id="fontSize-value"></output></label><input id="fontSize" type="range" min="50" max="120" step="2" value="96">
        <label for="freedom"><span>章法自由度 <small>FREEDOM</small></span><output id="freedom-value"></output></label><input id="freedom" type="range" min="0" max="1" step="0.05" value="0.6">
        <label for="sizeVariation"><span>字形大小变化 <small>SCALE</small></span><output id="sizeVariation-value"></output></label><input id="sizeVariation" type="range" min="0" max="1" step="0.05" value="0.5">
        <label for="rhythm"><span>疏密节奏 <small>RHYTHM</small></span><output id="rhythm-value"></output></label><input id="rhythm" type="range" min="0" max="1" step="0.05" value="0.5">
        <label for="baseSpacing"><span>基础字距 <small>SPACING</small></span><output id="baseSpacing-value"></output></label><input id="baseSpacing" type="range" min="0.13" max="0.40" step="0.01" value="0.13">
      </div>
      <button id="regenerate" class="primary" type="button"><span id="regenerate-label">生成另一种章法</span><span id="regenerate-arrow" aria-hidden="true">↗</span></button>
      <div class="seed-row"><span>当前种子 <strong id="seed"></strong></span><label class="debug-toggle"><input id="debug" type="checkbox"> 显示辅助线</label></div>
      <p class="control-note">字形来自系统字体，不同设备的显示效果可能有所差异。</p>
    </aside>
    <section class="preview" aria-label="作品预览">
      <div class="preview-top"><span>作品预览 <em>PREVIEW</em></span><button id="export" class="text-button" type="button">导出 SVG ↓</button></div>
      <div class="paper-wrap"><div class="paper" id="paper"></div></div>
      <div class="preview-bottom"><span>自右向左 · 竖排</span><span>CALLIGRAPHY ENGINE / M2-C</span></div>
      <p id="error" role="alert" hidden></p>
    </section>
  </main>`;

const get = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const textInput = get<HTMLTextAreaElement>('text');
const paper = get<HTMLDivElement>('paper');
const debug = get<HTMLInputElement>('debug');
const error = get<HTMLParagraphElement>('error');
const sliders = ['freedom', 'sizeVariation', 'rhythm'] as const;
let seed = 2026;
let current: CalligraphyDocument | undefined;
const svgNamespace = 'http://www.w3.org/2000/svg';
function element<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(svgNamespace, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}
function render(doc: CalligraphyDocument, plan: CompositionPlan): void {
  const markup = renderSVG(doc, { fontFamily: 'Kaiti SC, STKaiti, KaiTi, FangSong, serif' });
  const parsed = new DOMParser().parseFromString(markup, 'image/svg+xml');
  if (parsed.querySelector('parsererror')) throw new Error('SVG XML validation failed');
  const svg = document.importNode(parsed.documentElement, true) as unknown as SVGSVGElement;
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', '竖排书法作品预览');
  if (debug.checked) {
    const guides = element('g', { 'data-debug': 'true', fill: 'none', stroke: '#a56850', 'stroke-width': 1.5, opacity: 0.75, 'pointer-events': 'none' });
    guides.append(element('rect', { ...plan.safeArea, 'stroke-dasharray': '7 6' }));
    guides.append(element('rect', { ...plan.contentArea, stroke: '#537b7b', 'stroke-dasharray': '3 5' }));
    for (const region of plan.reservedRegions) {
      guides.append(element('rect', { ...region.rect, fill: '#b8866b', 'fill-opacity': 0.08, 'stroke-dasharray': '5 5' }));
      const label = element('text', { x: region.rect.x + 8, y: region.rect.y + 20, fill: '#8e5f4e', stroke: 'none', 'font-size': 15 });
      label.textContent = region.kind === 'inscription' ? '落款预留' : '印章预留';
      guides.append(label);
    }
    for (const column of new Set(doc.glyphs.map(g => g.column))) {
      const points = doc.glyphs.filter(g => g.column === column).map(g => `${g.x},${g.y}`).join(' ');
      guides.append(element('polyline', { points, stroke: '#537b7b', 'stroke-width': 2 }));
    }
    for (const glyph of doc.glyphs) {
      const bounds = logicalBounds(glyph);
      guides.append(element('rect', { ...bounds, 'stroke-width': 1 }));
      guides.append(element('circle', { cx: glyph.x, cy: glyph.y, r: 3, fill: '#a56850', stroke: 'none' }));
    }
    svg.append(guides);
  }
  paper.style.aspectRatio = `${doc.canvas.width} / ${doc.canvas.height}`;
  paper.replaceChildren(svg);
}
function update(): void {
  const style = document.querySelector<HTMLInputElement>('input[name="style"]:checked')!.value as CompositionStyle;
  const active = styleControlState(style);
  for (const id of sliders) {
    const input = get<HTMLInputElement>(id);
    input.disabled = !active[id];
    get<HTMLOutputElement>(`${id}-value`).value = active[id] ? `${Math.round(Number(input.value) * 100)}%` : '不适用';
  }
  const regenerate = get<HTMLButtonElement>('regenerate');
  regenerate.disabled = !active.regenerate;
  get('regenerate-label').textContent = active.regenerate ? '生成另一种章法' : '当前风格不使用种子';
  get('regenerate-arrow').hidden = !active.regenerate;
  get('seed').textContent = String(seed);
  get<HTMLOutputElement>('fontSize-value').value = get<HTMLInputElement>('fontSize').value;
  get<HTMLOutputElement>('baseSpacing-value').value = `${Math.round(Number(get<HTMLInputElement>('baseSpacing').value) * 100)}% 字号`;
  const margin = Number(get<HTMLInputElement>('margin').value);
  get<HTMLOutputElement>('margin-value').value = String(margin);
  try {
    const reserve: ReservationKind[] = [];
    if (get<HTMLInputElement>('reserve-inscription').checked) reserve.push('inscription');
    if (get<HTMLInputElement>('reserve-seal').checked) reserve.push('seal');
    const result = composeArtwork({
      text: textInput.value, format: get<HTMLSelectElement>('format').value as ArtworkFormat,
      fontSize: Number(get<HTMLInputElement>('fontSize').value), margins: { top: margin, right: margin, bottom: margin, left: margin }, reserve, style,
      seed, freedom: Number(get<HTMLInputElement>('freedom').value), sizeVariation: Number(get<HTMLInputElement>('sizeVariation').value), rhythm: Number(get<HTMLInputElement>('rhythm').value),
      styleProfile: { baseSpacing: Number(get<HTMLInputElement>('baseSpacing').value) },
    });
    current = result.document;
    error.hidden = true;
    get<HTMLButtonElement>('export').disabled = false;
    render(current, result.plan);
  } catch (cause) {
    current = undefined;
    paper.replaceChildren();
    get<HTMLButtonElement>('export').disabled = true;
    error.textContent = cause instanceof ComposeError && cause.code === 'INSUFFICIENT_SPACE' ? `空间不足：请减少文字、缩小字号或取消预留。 (${cause.message})` : cause instanceof ComposeError && cause.message.includes('couplet format requires') ? '对联需要恰好两列非空文字，请用换行分隔。' : `无法生成：${cause instanceof Error ? cause.message : '未知错误'}`;
    error.hidden = false;
  }
}
function reset(): void {
  textInput.value = DEFAULT_TEXT;
  get<HTMLSelectElement>('format').value = 'hanging-scroll';
  get<HTMLInputElement>('fontSize').value = '96';
  get<HTMLInputElement>('margin').value = '80';
  get<HTMLInputElement>('reserve-inscription').checked = false;
  get<HTMLInputElement>('reserve-seal').checked = false;
  get<HTMLInputElement>('freedom').value = '0.6';
  get<HTMLInputElement>('sizeVariation').value = '0.5';
  get<HTMLInputElement>('rhythm').value = '0.5';
  get<HTMLInputElement>('baseSpacing').value = String(STYLE_PRESETS.flowing.baseSpacing);
  document.querySelector<HTMLInputElement>('input[name="style"][value="flowing"]')!.checked = true;
  debug.checked = false;
  seed = 2026;
  update();
}
app.addEventListener('input', event => {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.name === 'style') {
    const style = target.value as CompositionStyle;
    get<HTMLInputElement>('baseSpacing').value = String(STYLE_PRESETS[style].baseSpacing);
  }
  update();
});
get('reset').addEventListener('click', reset);
get('regenerate').addEventListener('click', () => {
  if (get<HTMLButtonElement>('regenerate').disabled) return;
  seed = (seed + 1) >>> 0; update();
});
get('export').addEventListener('click', () => {
  if (!current) return;
  const svg = paper.querySelector('svg')?.cloneNode(true) as SVGSVGElement | undefined;
  if (!svg) return;
  svg.querySelector('[data-debug]')?.remove();
  try {
    const markup = new XMLSerializer().serializeToString(svg);
    const parsed = new DOMParser().parseFromString(markup, 'image/svg+xml');
    if (parsed.querySelector('parsererror')) throw new Error('SVG XML validation failed');
    const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
    try {
      const link = document.createElement('a'); link.href = url; link.download = `calligraphy-${seed}.svg`; link.click();
      error.hidden = true;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  } catch (cause) {
    error.textContent = `导出失败：${cause instanceof Error ? cause.message : '未知错误'}`;
    error.hidden = false;
  }
});
reset();
