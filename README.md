# BGXiong Infinite Canvas

比格熊官网 [www.bgxiong.com](https://www.bgxiong.com)｜微信公众号：天途影像｜[比格熊开发治理 Skill](https://www.bgxiong.com/goods/9p65SRB2Sl)

BGXiong Infinite Canvas（npm 包名 `@bgxiong/infinite-canvas`）是一套面向 React 的可缩放画布库。它在一块可测量尺寸的容器里提供平移、缩放、节点、选区、尺寸调整，以及可选的端口和连线。宿主自己保有节点内容、连接规则、主题和持久化；本库不依赖桌面应用或数据库。

当节点和连线变多时，如果把整张图都挂进 DOM，并在每次平移、缩放时完整绘制细节，交互会迅速变重。本库的默认路径是：只挂载视口附近的节点，远距缩放时降低节点与连线的细节，并把密集的滚轮事件合并到同一帧处理。仓库内演示提供了 1,000 个节点、800 条连线的密图夹具，用来观察这条路径；本仓库没有公布帧率或对比基准，下文只说明已经实现、可以在源码和测试里核对的机制。

A zoomable React canvas with viewport-windowed mounting, a quadtree spatial index, far-zoom silhouettes, and frame-coalesced wheel input. The host owns graph data, rendering, and persistence. The source is licensed under the custom [BGXiong Infinite Canvas License](LICENSE). The npm package remains `private` and is not published to the public registry.

本仓库中的当前版本是 `0.1.0-rc.35`。包为 ESM，带 TypeScript 声明，需要 React 与 React DOM 19.2.4 或兼容的 19.x。包清单仍标记为 `private: true`，尚未发布到 npm 公共源。源码获取途径为本仓库：[IM-DaXiong/bgxiong-infinite-canvas](https://github.com/IM-DaXiong/bgxiong-infinite-canvas)。源码许可见 [LICENSE](LICENSE)。

## 性能与算法

这些是当前实现里的默认或可配置行为，不是尚未完成的规划。

### 按视口窗口化渲染

`useWindowedNodes` 不会把全部节点交给渲染层。它根据当前平移、缩放和宿主宽高，算出世界坐标系下的视口矩形，再查询附近节点。默认在可见区域外再留 200 个屏幕像素的缓冲区（`cullBuffer`）。快速平移时，缓冲区会按速度扩展，最多到基准值的三倍（`dynamicCullBuffer`，默认开启），以减少快速滑过时突然露出空白。若查询结果的 id 集和节点引用与上一帧相同，会直接复用上次物化出的数组。

当视口已经覆盖全部内容时，查询会走 `containsAll` 短路，直接返回全部 id，不再遍历索引。拖拽时默认仍保持窗口化：被拖动的节点及其邻近节点会强制完整挂载，其余继续使用占位或既有挂载。宿主也可以用 `pinnedNodeIds` 把某些节点钉在挂载集里。新进入视口的节点可以先显示占位（`renderPlaceholder`），再在随后的布局周期挂上完整内容。连线只绘制至少一端仍在有效可见集中的边。

### 几何与数据分离的空间索引

窗口查询建立在四叉树上。空间索引只保存节点 id 和包围盒，活动节点数据放在单独的 `Map` 里；节点内容变了但几何没变时，不会重建索引。条目按轴对齐包围盒插入四叉树，做矩形相交查询；单个象限超过容量且未到最大深度时会分裂。视口完全包住全部内容时，则不必走这棵树。

`useCanvasSpatialModel` 负责拖动过程中的空间一致性：拖动期间冻结内容包围盒和世界层原点，提交后等到宿主节点位置同步再解除冻结。当缩放小于 1、内容原点发生变化时，会补偿平移，避免画面跳动。

### 远距细节分层

当宿主提供了 `resolveNodeSilhouetteVm`（`detailLodEnabled` 默认为 true）时，节点会在「完整内容」和「剪影」之间切换。进入剪影需要同时满足：当前缩放小于 0.5，且节点较长边投影到屏幕后不足 80 CSS 像素。退出时有滞后：缩放达到 0.58，或投影边长达到 96 CSS 像素，以避免在阈值附近来回切换。投影边长小于 12 CSS 像素时，剪影只保留色块；达到 48 CSS 像素后才显示标签。拖动、尺寸调整、中键平移或框选进行中，细节层级会暂时冻结。

未提供 `resolveNodeSilhouetteVm` 时，节点不会进入剪影。使用库提供的贝塞尔连线时，同一组缩放阈值会关掉流动叠加层和提交徽标，并停止相关动画帧，只保留描边。边的路径始终是贝塞尔曲线，没有另做折线降级。平移时，连线层的浅比较会跳过与平移无关的重算。

### 滚轮事件按帧合并

触控板和鼠标滚轮会在短时间内打出一连串事件。`wheelZoomCoalescer` 把同一动画帧内的缩放因子连乘、平移增量累加，在 `requestAnimationFrame` 里只更新一次视口，避免连续多次写入导致锚点漂移。视口放在独立的 store 里，与 React 订阅同步，平移、缩放和裁剪共用同一份快照。

### 渲染层上的辅助手段

世界层使用 CSS `contain: layout style`（不含 `paint`，以免拖到边缘时被裁切）。位于严格视口外的节点壳层会加上 `content-visibility: auto` 和对应的固有尺寸。多节点拖动时，参与者会设置 `will-change: transform`；带内联视频预览的节点会跳过该项。这些是缩小浏览器布局和绘制范围的辅助手段，不能单独作为性能承诺。

## 使用上如何方便

接入时只需引入组件和样式，并给画布一个具有实际宽高的容器。`renderNode` 是唯一必填的渲染回调；不画连线时，不必接线端口协议。视口可以完全受控（`viewport` 与 `onViewportChange`），也可以使用 `initialViewport` 和 `viewportScopeKey`。拖拽、框选、尺寸调整、缩放和平移由库处理，位置和尺寸通过提交回调回到宿主状态。

库还提供可直接放到 `renderNode` / `renderEdge` 里的部件：节点外壳、可编辑标题、媒体瓦片、边框缩放手柄、贝塞尔连线、输入/输出端口，以及 `useCanvasLinkGesture`。默认主题类名是 `.bgx-canvas-theme`，也可以只用 CSS 变量覆盖。内置缩放 HUD 和节点统计可按需关闭。坐标换算等能力通过 `canvasInteractionRef` 暴露。

在仓库根目录执行 `npm ci` 和 `npm run demo`，即可打开浏览器示例。示例可以切换小图和密图，用来观察窗口化和远距剪影，而不必先搭建宿主。把连线拖到空白处新建文本节点，以及工具栏里的增删节点，都是示例宿主用库提供的回调实现的，并不是库内部写死的业务规则。

## 能做什么

- 在可测量宽高的容器中缩放、平移画布（滚轮缩放、触摸板平移、中键拖动平移；库默认缩放范围是 0.1–5，密图演示会把下限放到 0.01）
- 拖动卡片、框选、从瓦片边框调整尺寸
- 从输出端口连线、改接或断开；示例支持把连线拖到空白处新建并连接文本节点
- 编辑标题；示例还提供添加、删除节点，以及复位视口或重置图谱
- 由宿主保有数据、主题和持久化；库本身没有后端

## 运行演示

在仓库根目录执行：

```sh
npm ci
npm run demo
```

`npm run demo` 会先构建本库，再在 `examples/browser` 中执行 `npm install` 和 `npm run dev`。打开 [http://127.0.0.1:3000/](http://127.0.0.1:3000/)。若 3000 端口已被占用，Vite 可能改用下一个空闲端口，请以终端里打印的地址为准。

同样的步骤也可以写成：

```sh
npm ci
npm run build
cd examples/browser
npm ci
npm run dev
```

示例依赖仓库根目录的 `"@bgxiong/infinite-canvas": "file:../.."`。请先构建本库，确保存在 `dist/`。示例不会安装 vendor 目录里的 tarball。

在仓库根目录做生产构建和预览：

```sh
npm run demo:build
npm run demo:preview
```

预览服务默认地址是 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)。若该端口已被占用，请以 Vite 打印的地址为准。

小图有 4 个节点、3 条连线；密图有 1,000 个节点、800 条连线。你可以拖动卡片、在空白处拖出矩形框选、缩放和平移、连接或改接端口、把连线拖到空白处新建并连接文本节点、编辑标题、从瓦片边框调整尺寸、添加或删除节点，以及使用 Reset。编辑只保存在内存中，刷新页面后会丢失。

更完整的说明见[入门指南](docs/getting-started.md)。若要把本库嵌入自己的应用，见[集成指南](docs/integration-guide.md)。

## 文档

- [入门指南](docs/getting-started.md) — 安装、构建并运行演示
- [集成指南](docs/integration-guide.md) — 在宿主应用中使用本库
- [发行与校验](RELEASING.md)
- [第三方声明](THIRD_PARTY_NOTICES.md)
- [维护者交付布局](RELEASE_OUTPUTS.md)

## 环境要求

请使用 Node.js 20.19+（20.x 线），或 22.12+ 及受支持的更新版本。本仓库早期工作曾在 Node.js 25.9.0 和 npm 11.12.1 上验证。本检出中的库测试套件也曾在 Node.js 26.13.0 和 npm 11.20.0 上通过。

## 从源码开发

在仓库根目录执行：

```sh
npm ci
npm test
npm run build
```

`npm run build` 会把库输出到 `dist/`，这也是包导出所指向的目录。`dist/` 不会提交进仓库。根目录的 `npm run typecheck` 可用，但目前会因为 `tsconfig.json` 纳入的既有测试缺少类型（例如缺少 `edges`）而失败。校验本库请优先使用 `npm test` 和 `npm run build`。生产声明构建使用排除测试的 `tsconfig.build.json`。

## 在自己的应用中使用

构建成功后，在仓库根目录打包当前版本。文件名跟随 `package.json`：

```sh
npm pack
```

在单独的 React 应用中安装该 tarball：

```sh
npm install ./bgxiong-infinite-canvas-0.1.0-rc.35.tgz
```

引入默认 CSS，并给画布一个具有实际宽高的容器：

```tsx
import { InfiniteCanvas } from "@bgxiong/infinite-canvas";
import "@bgxiong/infinite-canvas/styles.css";
```

受控视口更新、渲染回调、端口手势和图谱提交，见[集成指南](docs/integration-guide.md)和[仓库内示例宿主](examples/browser/src/App.tsx)。`.bgx-canvas-theme` 包装器提供默认主题；宿主也可以提供自己的 CSS 变量。本包没有持久化后端。

## 许可

本仓采用自定义许可：允许个人使用，也可在自有项目和产品中商用（含内部使用与面向最终用户的使用）；禁止将本仓库内容原样或改造后作为独立商业产品、付费包、付费镜像或付费画布库出售。完整条款见 [LICENSE](LICENSE)。本仓库不是 MIT 许可。第三方组件声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 关于比格熊

比格熊官网 [www.bgxiong.com](https://www.bgxiong.com)｜微信公众号：天途影像｜[比格熊开发治理 Skill](https://www.bgxiong.com/goods/9p65SRB2Sl)
