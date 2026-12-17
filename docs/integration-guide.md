# 集成指南

比格熊官网 [www.bgxiong.com](https://www.bgxiong.com)｜微信公众号：天途影像｜[比格熊开发治理 Skill](https://www.bgxiong.com/goods/9p65SRB2Sl)

本文说明如何把 BGXiong Infinite Canvas 嵌入你自己的 React 宿主。组件名 `InfiniteCanvas`、npm 包名 `@bgxiong/infinite-canvas` 以及仓库路径保持不变。公开 API 片段以当前的 `src/index.ts` 和 `src/types.ts` 为准。

该包为 `private: true`，尚未发布到 npm 公共源。请从本仓库打包出的 tarball 安装。源码许可见 [LICENSE](../LICENSE)。

## 库负责什么，宿主负责什么

本库渲染一块可缩放、可平移的画布：节点、选区、尺寸调整、可选的端口和连线、视口命令，以及内置 HUD。它不包含桌面外壳、数据库或持久化后端。

你（宿主）负责：

- 节点与边的数据，以及它们如何提交回你的状态
- 节点和边的渲染（`renderNode` 必填；若要画出连线，还需 `renderEdge`）
- 连接规则、主题（或使用默认的 `.bgx-canvas-theme`），以及任何持久化
- 给画布一个具有非零布局宽高的容器

## 依赖与包形态

对等依赖是 React 和 React DOM `^19.2.4`（兼容的 19.x 即可）。包为 ESM，导出：

- `.` — `dist/index.js` 与 `dist/index.d.ts`
- `./styles.css` — `dist/styles.css`

在单独的应用中安装时，请从本仓库根目录构建并打包当前版本 `0.1.0-rc.37`：

```sh
npm ci
npm run build
npm pack
```

然后在该应用中安装生成的 tarball：

```sh
npm install ./bgxiong-infinite-canvas-0.1.0-rc.37.tgz
```

如果 tarball 在别的路径，传入该路径即可。不要对公共源执行 `npm install @bgxiong/infinite-canvas`；当前版本不是这样分发的。

仓库内示例则不同：它依赖 `"@bgxiong/infinite-canvas": "file:../.."`。在仓库根目录先执行 `npm ci`，再执行 `npm run demo`（该脚本会构建本库，然后安装并启动 `examples/browser`）。开发服务器默认地址是 [http://127.0.0.1:3000/](http://127.0.0.1:3000/)；若 Vite 改用了后面的空闲端口，请以它打印的地址为准。逐步命令和预览说明见[入门指南](getting-started.md)。当宿主是一个单独的项目时，请使用打包出的 tarball。

本仓库根目录的 `npm run typecheck`（`tsc -p tsconfig.json`）目前会失败，因为部分既有测试缺少诸如 `edges` 的类型。这并不改变公开声明的生成：`npm run build` 使用只包含 `src`、排除测试的 `tsconfig.build.json`。

## 引入样式并为画布提供实际尺寸

在宿主入口中导入一次样式表：

```tsx
import { InfiniteCanvas } from "@bgxiong/infinite-canvas";
import "@bgxiong/infinite-canvas/styles.css";
```

`InfiniteCanvas` 会填满其宿主的 100%，并用 `clientWidth` / `clientHeight`（以及 `ResizeObserver`）测量该元素。0×0 的宿主会被忽略，因此容器有布局尺寸之前，画布不会出现。若要做全窗口宿主，可以跟随示例：把 `html`、`body` 和 `#root` 设为 `width: 100%; height: 100%`，再给画布父级 `flex: 1; min-height: 0`（或显式的宽高）。

`.bgx-canvas-theme` 包装器提供默认主题；宿主也可以提供自己的 CSS 变量。也可以保持 `useDefaultTheme` 的默认值 `true`，让 `InfiniteCanvas` 自己加上该类名。

## 数据类型

常用类型来自包导出（定义在 `src/types.ts`）：

```ts
type CanvasViewport = { panX: number; panY: number; scale: number };

type CanvasNode<T = unknown> = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  data: T;
  // 以及可选的外观 / 交互字段
};

type CanvasEdge = {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  toPortIndex: number;
};
```

节点的 `data` 由宿主解释。边描述的是从输出节点到目标节点某个输入端口索引的连接。端口几何与手势会用到 `CanvasConnectorProfile`，以及 `useCanvasLinkGesture` 相关类型。

## 最小受控宿主

`renderNode` 是必填的。若省略 `edges`，默认是 `[]`。下面的片段只是一个起始宿主，不能代替完整示例。

```tsx
import { useRef, useState } from "react";
import {
  InfiniteCanvas,
  type CanvasEdge,
  type CanvasInteractionApi,
  type CanvasNode,
  type CanvasViewport,
} from "@bgxiong/infinite-canvas";
import "@bgxiong/infinite-canvas/styles.css";

export function Host() {
  const [nodes, setNodes] = useState<CanvasNode[]>([/* ... */]);
  const [edges, setEdges] = useState<CanvasEdge[]>([]);
  const [viewport, setViewport] = useState<CanvasViewport>({ panX: 0, panY: 0, scale: 1 });
  const canvasInteractionRef = useRef<CanvasInteractionApi | null>(null);

  return (
    <div className="bgx-canvas-theme" style={{ width: "100%", height: "100%" }}>
      <InfiniteCanvas
        nodes={nodes}
        edges={edges}
        viewport={viewport}
        canvasInteractionRef={canvasInteractionRef}
        onViewportChange={setViewport}
        onAllNodePositionsCommit={(positions) => {
          setNodes((current) =>
            current.map((node) =>
              positions[node.id]
                ? { ...node, x: positions[node.id].x, y: positions[node.id].y }
                : node,
            ),
          );
        }}
        renderNode={({ node }) => <article>{String(node.data)}</article>}
      />
    </div>
  );
}
```

完整的受控视口更新、渲染回调、端口手势和图谱提交，见 [`examples/browser/src/App.tsx`](../examples/browser/src/App.tsx)。

## 重要的 InfiniteCanvas 属性

`InfiniteCanvasProps<T>` 位于 `src/types.ts`。下面的默认值是你省略该属性时，`InfiniteCanvas` / `useInfiniteCanvasCompose` 会应用的值。

### 必填与几乎总会用到的属性

- `nodes` — 必填。
- `renderNode` — 必填。
- `edges` — 可选，默认 `[]`。
- `viewport` 与 `onViewportChange` — 受控视口。也可以使用 `initialViewport` 加上 `viewportScopeKey`（`viewportHydrateKey` 已弃用）。
- `canvasInteractionRef` — 用于读取 `CanvasInteractionApi`（例如 `clientToWorld`）。
- `onAllNodePositionsCommit` / `onNodePositionCommit` — 拖拽结束后的位置提交。瀑布流一类布局应使用前者，以免未拖动的瓦片被重算回去。
- `onNodeResizeCommit` — 尺寸调整结束。
- `onNodeDragPrepare` / `onDragStateChange` / `onNodeDragScreenMove` — 可选的拖拽生命周期回调。

### 边的绘制与远距缩放替身

- `renderEdge` — 自定义边。若要看见连线，宿主通常应提供它。
- `promotedEdgeIds`、`submitBadgeEdgeIds`、`submitBadgeContentKey` — 边的强调与提交胶囊。
- 远距缩放时的节点剪影通过 `CanvasNodeSilhouetteKind` / 相关渲染属性配置。

### 交互与界面装饰

- `useDefaultTheme` — 默认 `true`。
- `showZoomControls`、`showGrid`、`dotPattern`、`resetLabel`、`onReset`、`formatNodeStats`。
- `minScale` / 与 `DENSE_GRAPH_CANVAS_MIN_SCALE` 等相关常量。
- `clickSelectMode`、`resizeLockAspectRatio`、`resolveTileResetSize`、`resolveDragCompanionIds`。
- `onHistoryGesture`、`onBlankClick`，以及其他选区和手势回调。

完整字段以 `src/types.ts` 中的 `InfiniteCanvasProps` 为准。不要依赖未导出的内部模块路径。

## 端口与连线

端口和连线是可选能力。本库不会替你发明一套图谱协议：你需要提供 `edges`、`renderEdge`、端口组件，以及 `useCanvasLinkGesture`。

### 连接器配置

```ts
const profile: CanvasConnectorProfile = {
  profileId: "example",
  distributionMode: "centerSpan",
  portReferenceMinDimensionPx: 140,
  portSizingMode: "screenConstant",
  portGeometry: {
    inputPortAnchorLeftPx: -8,
    inputPortAnchorTopBiasPx: -8,
    outputPortAnchorRightPx: -8,
    inputEdgeAnchorOffsetX: 0,
    outputEdgeAnchorExtraX: 0,
  },
};
```

`distributionMode` 目前是字面量 `"centerSpan"`。`portSizingMode` 可以是 `"nodeScaled"`（随节点缩放）或 `"screenConstant"`（示例的选择）。

### Hook

```ts
const link = useCanvasLinkGesture({ edges, interaction, adapter });
```

`useCanvasLinkGesture({ edges, interaction, adapter, disabled?, connectDisabled?, disconnectDisabled?, canvasKind? })` 会返回 `linkDrag`、`connectFromNodeId`、`hoverInputPort`、`portVisualStore`、setter，以及你要传给端口组件的指针处理函数。

`interaction` 需要 `rootRef`、`viewport`、`screenToWorld` 和 `getWorldTransform`。示例用 `canvasInteractionRef.current?.clientToWorld(...)` 实现 `screenToWorld`。

`adapter` 必须包含当前公开类型所要求的解析与提交回调（例如连接、断开，以及端口布局解析）。请以 `useCanvasLinkGesture` 的导出类型为准，不要依赖已从 `CanvasLinkGestureAdapter` 中移除的字段。

### 在 renderNode / renderEdge 中渲染的组件

常用导出包括：

- `CanvasNodeOutputPort`、`CanvasNodeInputPorts`
- `CanvasBezierEdge`、`CanvasLinkDragPreview`
- `CanvasTileBorderResizeHandles`
- `CanvasNodeEditableTitle`、`CanvasNodeShell`、`MediaNodeTileShell`
- `buildCanvasEdgePortGeometryKey`、`computeEdgeScreenBezier`、`inputPortWorldY`

把库提供的端口和边组件放到你的 `renderNode` / `renderEdge` 中，并接到 `useCanvasLinkGesture` 返回的处理函数上。完整接线见示例宿主。

默认有 3 个及以上输入端口时，闲置的输入点与所有入线端点一起收在端口区域中点。悬停、拖线或重排时，端点随输入点展开。将同一份 `visualStore={gesture.portVisualStore}` 传给 `CanvasNodeInputPorts` 和 `CanvasBezierEdge`。如果宿主自行框选连线，请在命中测试时读取 `getInputPortExpansion(gesture.portVisualStore, edge.toNodeId, visibleInputPortCount)`，作为 `computeEdgeScreenBezier` 的 `inputPortExpansion` 参数，保持框选和渲染一致。

## 拖拽宿主辅助

`useInfiniteCanvasDragHost` 会在拖拽期间冻结布局，并在复位后忽略过期提交（`tryCommitPositions`、`bumpResetEpoch`）。当前浏览器示例**没有**使用这个 hook；它直接写入 `onAllNodePositionsCommit`。当父级布局（例如瀑布流）会在拖拽中途重算位置时，再使用该 hook。

## 视口辅助、诊断与桌面宿主服务

也导出了 `clampCanvasViewportToBounds`、`viewportToCenterTileBounds`，以及诊断 / 性能探测辅助（`setCanvasDiagnostics`、`setCanvasPerfEnabled`、`canvasPerfSnapshot` 等）。`setCanvasHostServices` 供桌面或其他宿主注入服务；浏览器示例不是必须使用它。

`useCanvasViewportScale` 可从上下文读取世界层缩放，供需要保持屏幕恒定尺寸的自定义界面使用。

## 公开导出一览

以 `src/index.ts` 的当前导出为准，其中包括：

- `InfiniteCanvas` 以及 `InfiniteCanvasProps`、`CanvasNode`、`CanvasEdge`、`CanvasViewport`、`CanvasInteractionApi` 等类型
- 缩放与尺寸常量（`CANVAS_MIN_SCALE`、`CANVAS_MAX_SCALE`、`DENSE_GRAPH_CANVAS_MIN_SCALE` 等）
- 视口辅助和画布数学函数
- 连接器组件、hook、几何函数与类型
- 瓦片外壳、可编辑标题、媒体瓦片与缩放上下文
- 可选的性能探测与宿主服务入口

添加新的公开名字时，应以 `src/index.ts` 为准，而不是依赖深层内部文件。

## 故障排除

**无法从 npm 安装。** 从本仓库打包 `0.1.0-rc.37` 并安装该 tarball。该包不是公共源上的发行版。

**TypeScript 无法解析包类型。** 请安装在 `npm run build` 之后打包出的 tarball，以确保存在 `dist/index.d.ts`。包的 `exports` 映射指向 `dist/`，而不是 `src/`。

**样式缺失。** 请导入 `@bgxiong/infinite-canvas/styles.css`。只覆盖主题变量而不导入该文件时，也会缺少界面装饰规则（光标、端口光标、尺寸调整动画）。

**画布不接受指针输入，或布局是空的。** 请给宿主一个非零尺寸。根节点使用 `touch-action: none` 和 `overflow: hidden`。

**连线始终不出现。** 请提供 `edges`、`renderEdge`、端口组件和 `useCanvasLinkGesture`。本库不会替你发明图谱协议。

**你拉取了本仓库的新修订，但单独的宿主仍在运行旧行为。** 请重新构建，再次 `npm pack`，并把新的 tarball 安装进该宿主。先前解包的 `0.1.0-rc.4` vendor 文件不是当前的库。若你运行的是仓库内示例，请用 `npm run build` 或 `npm run demo` 重新构建 `dist/`。

## 示例宿主与验证

仓库内示例是集成参考。它依赖 `"@bgxiong/infinite-canvas": "file:../.."`。在仓库根目录执行 `npm ci` 之后，`npm run demo` 会构建本库并启动示例（默认 [http://127.0.0.1:3000/](http://127.0.0.1:3000/)）。**单独的**应用应安装打包出的 `0.1.0-rc.37` tarball，而不是 vendor tarball，也不是公共 npm 源。完整的启动、预览、夹具和内存状态说明见[入门指南](getting-started.md)。

对本仓库的一次校验记录了：库构建成功、示例 typecheck 与 build 成功、根目录 160 个测试通过，以及开发服务器和生产预览的 HTTP 响应、静态资源可加载。那次校验没有包含在浏览器里逐项走过视觉交互。根目录 `npm run typecheck` 仍然会因为既有测试缺少诸如 `edges` 的类型而失败。

## 许可

本仓采用自定义许可：允许个人使用，也可在自有项目和产品中商用；禁止将本仓库内容原样或改造后作为独立商业产品、付费包、付费镜像或付费画布库出售。完整条款见 [LICENSE](../LICENSE)。

## 关于比格熊

比格熊官网 [www.bgxiong.com](https://www.bgxiong.com)｜微信公众号：天途影像｜[比格熊开发治理 Skill](https://www.bgxiong.com/goods/9p65SRB2Sl)
