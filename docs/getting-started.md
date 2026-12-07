# 入门指南

比格熊官网 [www.bgxiong.com](https://www.bgxiong.com)｜微信公众号：天途影像｜[比格熊开发治理 Skill](https://www.bgxiong.com/goods/9p65SRB2Sl)

本文说明如何在本仓库中安装、校验 BGXiong Infinite Canvas，并运行浏览器演示。组件名 `InfiniteCanvas`、npm 包名 `@bgxiong/infinite-canvas` 以及仓库路径 `bgxiong-infinite-canvas` 保持不变。

本包名为 `@bgxiong/infinite-canvas`。本仓库中的版本是 `0.1.0-rc.35`。包清单仍标记为 `private: true`，尚未发布到 npm 公共源。源码获取途径为本仓库。源码许可见 [LICENSE](../LICENSE)。

## 环境要求

- **Node.js：** 20.19+（20.x 线），或 22.12+ 及受支持的更新版本。本仓库早期工作曾在 Node.js 25.9.0 和 npm 11.12.1 上验证。本检出中的库测试套件也曾在 Node.js 26.13.0 和 npm 11.20.0 上运行。
- **npm：** 使用随 Node.js 提供的 npm（锁文件是 npm lockfile）。

## 获取源码

```sh
git clone <repository-url>
cd bgxiong-infinite-canvas
```

请把 `<repository-url>` 换成你有权访问的本仓库地址。

## 在仓库根目录安装、测试与构建

```sh
npm ci
```

```sh
npm test
```

对**库源码、测试以及 Vite 配置**一起做类型检查（`tsc -p tsconfig.json`）：

```sh
npm run typecheck
```

不要把一次绿色的 `npm run typecheck` 当作当前保证。撰写本指南时，该命令会失败，因为 `tsconfig.json` 纳入的部分既有测试缺少类型（例如缺少 `edges`）。库的生产构建使用另一个 TypeScript 项目 `tsconfig.build.json`，它只包含 `src` 并排除测试。

```sh
npm run build
```

`npm run build` 会先运行 `vite build`，再运行 `tsc -p tsconfig.build.json`。它把包的发布形态写到 `dist/`：

- `dist/index.js` — ESM 打包结果（React 和 React DOM 保持外部依赖）
- `dist/index.d.ts` — TypeScript 声明，以及 `dist/` 下的声明树
- `dist/styles.css` — 以 `@bgxiong/infinite-canvas/styles.css` 导出的样式表

`dist/` 不会提交进仓库。在打包或按包导出导入之前，必须先在本地构建。

若要生成可安装的 tarball，文件名跟随 `package.json`（`bgxiong-infinite-canvas-0.1.0-rc.35.tgz`）：

```sh
npm pack
```

## 运行浏览器示例

仓库内的演示宿主位于 [`examples/browser`](../examples/browser)。它是 Vite + React + TypeScript 应用，源码面向当前公开 API（`InfiniteCanvas`、端口组件、`useCanvasLinkGesture` 以及相关导出）。示例把图谱编辑保存在 React 状态中，重新加载后会重置。它没有持久化后端，也不需要桌面应用或数据库。

示例清单依赖仓库根目录的包：

```json
"@bgxiong/infinite-canvas": "file:../.."
```

根目录包导出的是 `dist/`，而 `dist/` 不会提交，因此必须先构建本库，示例才能解析该包。请**不要**安装 `examples/browser/vendor/` 下被忽略的文件（包括旧的 `0.1.0-rc.4` tarball）。示例已经不再按这条 vendor 路径接线。只有把本库安装进**单独的**应用时才需要打包 tarball；见[集成指南](integration-guide.md)。

### 启动示例

在仓库根目录执行：

```sh
npm ci
npm run demo
```

根目录 `package.json` 把 `npm run demo` 定义为：先 `npm run build`，再 `npm --prefix examples/browser install`，然后 `npm --prefix examples/browser run dev`。它会在示例按 `file:../..` 安装之前，先把本库构建到 `dist/`。

[`examples/browser/vite.config.ts`](../examples/browser/vite.config.ts) 把开发服务器绑在 `127.0.0.1:3000`。打开 [http://127.0.0.1:3000/](http://127.0.0.1:3000/)。若该端口已被占用，Vite 可能改用下一个空闲端口，请以终端里打印的地址为准。

同样的流程也可以拆成逐步命令（后两步在 `examples/browser` 内执行，那里的 `npm ci` 使用该应用自己的锁文件）：

```sh
npm ci
npm run build
cd examples/browser
npm ci
npm run dev
```

在仓库根目录对示例做生产构建和预览：

```sh
npm run demo:build
npm run demo:preview
```

`demo:build` 会构建本库、安装示例，并运行示例的 `npm run build`（`tsc --noEmit && vite build`）。`demo:preview` 运行 `npm --prefix examples/browser run preview`。Vite 配置把预览服务绑在 `127.0.0.1:4173`。打开 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)，若 Vite 改用了后面的空闲端口，则以它打印的地址为准。

若 `dist/` 不存在，直接执行 `cd examples/browser && npm run dev` 会失败。请先在仓库根目录构建。

### 当前示例展示的内容

[`examples/browser/src/App.tsx`](../examples/browser/src/App.tsx) 的工具栏包含：

- **Small graph（小图）** — 4 个节点、3 条连线，来自 [`examples/browser/src/fixture.ts`](../examples/browser/src/fixture.ts)：`Prompt`（文本）、`Reference`（图片，使用 `fixture.png`）、`Video` 和 `Audio`。连线为 Prompt → Reference、Reference → Video，以及 Prompt → Audio。
- **Dense graph（密图）** — 1,000 个文本节点和 800 条连线，按网格排布。
- **Reset graph（重置图谱）** — 重新挂载当前夹具，并丢弃本次会话中的编辑。
- **Add text node（添加文本节点）** — 在当前视口中心追加一个宿主拥有的、标题为 `Note` 的文本节点，并选中它。
- **Delete selected（删除选中项）** — 删除选中的节点及附着在它们上面的边。未选中任何节点时该按钮禁用。
- **How to use（使用说明）** — 一个说明面板，内容与下文操作一致。
- 实时显示节点数、连线数、选中节点数和图谱提交次数。

画布宿主填满剩余视口（`.example-host` 是具有实际尺寸的 flex 子元素）。页面使用默认主题类名 `.bgx-canvas-theme`。除非你关闭内置界面，否则还包括：

- 左上角统计胶囊：`{n} nodes · {m} links`。
- 右上角缩放 HUD：`−`、一个缩放到 100% 的百分比按钮、`+`，以及复位控件。示例把 `resetLabel` 设为 `Reset view`。默认的 `onReset` 路径会把视口重新居中并设为缩放 `1`，不会重置图谱。要重置图谱请用 **Reset graph**。

示例还设置了 `minScale={DENSE_GRAPH_CANVAS_MIN_SCALE}`（`0.01`），以便密图夹具可以缩到比库默认值 `0.1` 更小。默认 `maxScale` 为 `5`。网格和点阵图案处于打开状态（`showGrid`、`dotPattern`）。

## 主要操作

这些手势由本库实现，并在当前示例宿主中接线。需要 `zoomHudFocusCanvasId` / `keyboardZoomStepEnabled` 的键盘缩放快捷键在当前示例中**尚未启用**。

### 视口

- **缩放 HUD：** `−` / `+` 以宿主中心为基准，按 `1.08` 步进缩放。百分比按钮会动画到 100%。**Reset view** 使用默认复位（`pan` 在宿主中心，`scale = 1`），除非宿主传入了 `onReset`。
- **鼠标滚轮**（无修饰键，常见的纵向刻度）：缩放。
- **触摸板双指平移：** 节点在屏幕上的移动方向与手指滑动方向一致。捏合缩放会被当作带修饰键的滚轮，围绕指针位置缩放。
- **Ctrl/Meta + 鼠标滚轮：** 锁定到水平平移。**Alt + 鼠标滚轮：** 锁定到垂直平移。同时按住 Ctrl/Meta 和 Alt 时，Ctrl/Meta 优先（水平）。
- **鼠标中键拖动：** 平移视口。

### 节点与选区

- **单击**节点以选中它（默认 `clickSelectMode`）。**Ctrl/Cmd-单击**会把它加入或移出选区。
- **从空白画布拖动**可画出选框并选中节点。**Ctrl/Cmd** 加上从节点上开始的拖动也可以框选。
- **拖动卡片**以移动它。移动会在超过 8 个屏幕像素的阈值后开始。示例通过 `onAllNodePositionsCommit` 提交全部节点位置。
- 从瓦片边框手柄（`se`、`e`、`s`）**调整尺寸**。左上角保持固定。默认锁定宽高比（`resizeLockAspectRatio`，默认 `true`）。最小尺寸是 `40×30` CSS/世界像素（`CANVAS_TILE_RESIZE_MIN_WIDTH` / `CANVAS_TILE_RESIZE_MIN_HEIGHT`）。
- **恢复节点尺寸：** 示例提供一个恢复控件，会调用 `canvasInteractionRef.current.requestTileResetSize(nodeId)`，使用夹具里由 `resolveTileResetSize` 给出的原始宽高。
- **重命名：** 双击节点标题（`CanvasNodeEditableTitle`）。当恰好只选中一个节点时，**Tab** 也会进入重命名，并把光标放到标题末尾。

### 连线

- **创建连线：** 从节点右侧的输出端口拖到另一节点上尚未占用的输入端口，或放到目标节点本体上（会使用第一个空闲输入槽）。节点不能连接到自己；示例也会拒绝同一对节点之间的第二条边。
- **把连线拖到空白画布：** 示例的 `onConnectEndBlank` 处理函数会在落点创建一个新的文本节点，并把被拖动的输出端口连接到它。
- **改接或断开：** 拖动已被占用的输入端口以分离该边，然后放到另一个端口上，或取消。
- **选中连线：** 单击这条边。示例会高亮它，并可以显示带有源节点标题的提交徽标。
- **清除边选中 / 进行中的连接：** 单击空白画布（`onBlankClick`）。
- **添加文本节点：** 工具栏按钮会在宿主中心放置一个 `Note` 节点。
- **删除选中的卡片：** 使用工具栏按钮，或按 **Delete** 或 **Backspace**。当事件目标是 `input`、`textarea`、`select` 或可编辑内容元素，或当前没有选中项时，键盘处理函数不会生效。

编辑只保存在内存中。重新加载页面，或使用 **Reset graph**，都会丢弃这些编辑。

## 下一步

- 把本库嵌入自己的应用：[集成指南](integration-guide.md)。
- 发行打包规则与校验说明：[发行与校验](../RELEASING.md)。
- 第三方声明：[第三方声明](../THIRD_PARTY_NOTICES.md)。

## 故障排除

**对公共源执行 `npm install @bgxiong/infinite-canvas` 失败，或在 npm 上找不到这个包。** 该包为 `private: true`，并未发布到那里。请在本仓库构建并执行 `npm pack`，然后安装得到的 `0.1.0-rc.35` tarball。

**`cd examples/browser && npm run dev` 失败，或示例无法解析 `@bgxiong/infinite-canvas`。** 请先在仓库根目录构建本库（`npm run build`），或使用已经会在安装并启动示例之前先构建的 `npm run demo`。示例依赖 `file:../..`，其包导出指向 `dist/`。

**你在 `examples/browser/vendor/` 下仍有 vendor tarball。** 当前示例不会使用它。不要把 `0.1.0-rc.4` 或其他被忽略的 vendor 文件安装进示例。

**画布是空白的，或没有尺寸。** 宿主元素必须有非零的布局宽高。本库会测量 `clientWidth` / `clientHeight`，并忽略 0×0 的宿主。示例把 `html`、`body` 和 `#root` 设为 `height: 100%`，并给 `.example-host` 设置 `flex: 1; min-height: 0`。

**节点没有主题颜色，或界面装饰看起来没有样式。** 请在宿主入口中导入一次 `@bgxiong/infinite-canvas/styles.css`（示例在 `src/main.tsx` 中导入）。把 `.bgx-canvas-theme` 放在包装器上，或保持 `useDefaultTheme` 的默认值 `true`，让 `InfiniteCanvas` 自己加上该类名。

**示例运行的是比 `src/` 更旧的构建。** 仓库内示例加载的是 `file:../..`，也就是你上次构建出的 `dist/`。拉取库的变更后，请先在仓库根目录重新构建，再重启示例。把旧的 vendor tarball（例如 `0.1.0-rc.4`）安装进示例不是受支持的路径。

**仓库根目录的 `npm run typecheck` 失败。** 见[在仓库根目录安装、测试与构建](#在仓库根目录安装测试与构建)中的说明。校验库源码请优先使用 `npm test` 和 `npm run build`。`tsconfig.build.json` 不会对那些失败的测试做类型检查。

**Node.js 版本过旧。** Vite 8 和本仓库需要上文记录的 Node.js 20.19+ 或 22.12+。

**对 `src/` 的修改没有出现在示例中。** 示例依赖的是根目录包构建出的 `dist/`，而不是实时的 TypeScript 源码。更改本库后，请在仓库根目录运行 `npm run build`（或停掉后再运行 `npm run demo`）。

## 验证说明

一次校验记录了：

- 根目录 `npm run build` 成功（得到 `0.1.0-rc.28` 的库 `dist/`）。
- 示例的 `typecheck`（`tsc --noEmit`）和 `npm run build` 成功。
- 根目录 `npm test`（`vitest run`）报告 160 个测试通过。
- 开发服务器和生产预览都有 HTTP 响应，静态资源可以加载。默认地址是 [http://127.0.0.1:3000/](http://127.0.0.1:3000/) 和 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)。

那次校验**没有**包含在浏览器里逐项走过视觉交互。根目录 `npm run typecheck` 仍然会失败，因为 `tsconfig.json` 纳入的既有测试缺少诸如 `edges` 的类型。不要把一次绿色的根目录类型检查当作当前保证。

## 许可

本仓采用自定义许可：允许个人使用，也可在自有项目和产品中商用；禁止将本仓库内容原样或改造后作为独立商业产品、付费包、付费镜像或付费画布库出售。完整条款见 [LICENSE](../LICENSE)。

## 关于比格熊

比格熊官网 [www.bgxiong.com](https://www.bgxiong.com)｜微信公众号：天途影像｜[比格熊开发治理 Skill](https://www.bgxiong.com/goods/9p65SRB2Sl)
