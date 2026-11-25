# 第三方声明

- **Lucide `refresh-cw`**（在
  `src/components/CanvasZoomHud.tsx` 中改写的内联路径）：[上游 SVG](https://github.com/lucide-icons/lucide/blob/main/icons/refresh-cw.svg)
  与 [ISC 许可](https://lucide.dev/license)。见
  [随仓库提供的上游许可文本](licenses/lucide-LICENSE.txt)。
- **Feather `message-circle`**（与
  `src/components/canvas/CanvasNodeKindIcon.tsx` 中对话字形相匹配的路径）：
  [上游 SVG](https://github.com/feathericons/feather/blob/v4.29.2/icons/message-circle.svg)
  与 [MIT 许可](licenses/feather-LICENSE.txt)。其余节点字形和尺寸调整标记是内联几何；运行时不会加载图标库。
- **React 和 React DOM**：库构建中的外部对等依赖。
  示例会另行安装它们各自许可的 npm 包。其声明随这些依赖提供。示例归档包含源码和锁文件，而不是打包后的 React 构建结果。
- **示例资产**：仓库内夹具定义了两套图谱。PNG 是随初始示例一并跟踪的抽象 160 × 120 色块网格；它不包含嵌入元数据。示例使用系统字体，不附带字体文件。

这些声明并不构成本项目自有代码的许可。任何分发本包的打包 tarball 或发行包，都应随附这些声明文本。带版本的公开构建必须把声明放进 tarball 本身。
