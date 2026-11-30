# 作品数据模型（拟议）

CalligraphyDocument: schemaVersion, engineVersion, sourceText, seed, canvas {width,height}, style, glyphs, resources, decorations。
GlyphPlacement: id, text, sourceIndex, variantId, column, x, y, size, rotation, scaleX, scaleY, locked。
Point: x,y；Rect: x,y,width,height。

M0 实施时明确坐标原点、方向、逻辑单位、变换锚点、角度单位及旋转方向、size 含义、字符索引、换行/空白/标点处理；记录决策并测试。建议左上原点、向右/下为正，中心锚点，顺时针角度；阅读顺序独立于空间位置。以 grapheme cluster 为文字单位，考虑扩展汉字及 variation selector，不以 UTF-16 code unit 作为唯一切分方式。不得丢字、重复或改变阅读顺序。

保存最终布局及种子；种子用于再生成，最终布局用于恢复。记录引擎版本与资源版本/内容哈希；不承诺跨版本仅凭种子恢复一致。序列化往返一致，校验有限数值、正尺寸和合法边界。
