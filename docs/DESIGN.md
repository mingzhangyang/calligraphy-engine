# Calligraphy Engine — 总体设计

Make text flow like calligraphy. 让文字具有书法的行气与章法。

独立 MIT TypeScript SDK 与 Calligraphy Studio，面向浏览器及 Node.js；local-first，无必需后端或 AI。InkPoem 是未来消费者而非依赖。字体与艺术资源独立授权。

## 原则
逐字空间对象；关系优先于随机；章法与笔墨分离；自动生成与人工编辑并存；固定种子可复现；轻量可嵌入。先章法后笔墨。非目标：电子毛笔绘画、扩散模型、M0 真实笔画生成。

## 架构
应用层 Studio / InkPoem / third-party → Document & Editing → Composition → Glyph/Geometry → Rendering adapters。核心不依赖 DOM、Canvas 或 UI 框架；渲染不重新计算章法。
- Document：文本、画布、阅读顺序、逐字变换、锁定、资源、版本、序列化。
- Glyph：Provider、变体、墨迹边界、面积、重心、占用掩膜。
- Composition：Planner、Flow、Rhythm、Harmony、Collision、Optimizer。
- Rendering：SVG、Canvas、PNG。
- Editing：移动、缩放、旋转、换字形、锁定、局部/全局重排、Undo/Redo。

## SDK
拟议 API：createEngine、compose、composeVariants、reflow、updateGlyph、evaluate、validate、serialize、deserialize、renderSVG、renderCanvas。核心 compose 可独立运行于 Node.js；浏览器适配器负责资源加载与渲染。

## 工程
npm workspaces；packages/engine/src/{core,document,geometry,glyph,composition,styles,renderers,adapters}；apps/studio（Vite + strict TypeScript，优先原生 DOM/CSS）；examples、fixtures、docs。按需创建目录，不堆空模块。Vitest，后续 Playwright；npm ESM 与类型；静态部署可考虑 Cloudflare。无需历史兼容。
性能目标（未验证）：核心 gzip ≤50 KiB（不含字体及可选解析器）；资源就绪后百字桌面生成 ≤200ms；编辑 60 FPS；常规局部优化 ≤100ms。建立可重复体积统计；首屏不加载大型字体。

## Studio
作品为视觉主体，暖白/浅米纸、深墨、克制控制区、桌面移动适配。逐字编辑、锁定、局部重排、候选方案、调试视图、JSON/SVG/PNG 导出逐步实现。形制：条幅、斗方、手卷、对联、扇面；正文、落款、印章分区。不复制 InkPoem 的诗词资源、背景模板与分享系统。
