# 章法算法

1. Planner：按画幅、边距、阅读顺序、断句及正文/落款/印章区域规划列；支持不等长列，不强行填满短列。
2. Flow：样条或低频连续函数形成行轴，相邻字共享方向趋势。
3. Rhythm：相关序列与节奏组协调大小、间距、繁简、墨迹重量和语义停顿。
4. Glyph analysis：真实墨迹边界、面积、重心、宽高比、密度及 occupancy mask；初期逻辑边界不是墨迹边界。
5. Harmony：矩形粗筛，掩膜精检，允许外接矩形重叠但避免非预期墨迹碰撞，利用负空间。
6. Optimizer：规则初始化，再确定性局部搜索调整位置、尺寸、间距、旋转；评分考虑 Flow、Rhythm、Balance、Harmony、Negative Space、Collision、Stability。评分只是审美代理，需人工视觉评价。
7. 硬约束：文字完整性、阅读顺序、画布边界、锁定对象不变；不能用美学得分抵消。空间不足返回诊断。
8. 局部重排保持整体结构，锁定字不动；上下文相关选择同字异形。
9. 风格独立于字体：端庄、疏朗、飘逸、跌宕、古拙、奔放。参数包括 axisDrift、sizeVariation、spacingVariation、rotationRange、aspectVariation、rhythmStrength、alignmentStrength、interlocking、asymmetry、whitespace；可扩展专用规则与权重。

固定种子及资源版本；不以独立随机扰动冒充章法。M0 只实现连续行轴与相关节奏，不做复杂优化或字体轮廓解析。
