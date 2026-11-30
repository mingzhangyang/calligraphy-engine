# 字形资源

统一 GlyphProvider：id、getVariants(text): Promise<GlyphVariant[]>。
GlyphVariant: id, text, sourceId, artwork (VectorGlyph | BitmapGlyph), metrics, license。
GlyphMetrics: inkBounds, inkArea, centerOfMass, aspectRatio, density, occupancyMask (Uint8Array)。

支持 OpenType TTF/OTF、碑帖单字、SVG、透明位图、自定义字库；一个字可有多个变体。未来按上下文选择变体。资源引用记录稳定 ID、版本、内容哈希、来源、许可证；设计缓存和缺字诊断，不静默丢字。字体轮廓导出和商业使用权限单独核实；代码 MIT 不意味着资源 MIT。M0 可用系统字体或明确授权测试字体，不提交大型中文字体；系统字体跨设备字形可能不同。
