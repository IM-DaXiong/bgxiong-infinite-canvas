# BGXiong Infinite Canvas

比格熊官网 [www.bgxiong.com](https://www.bgxiong.com)｜微信公众号：天途影像｜[比格熊开发治理 Skill](https://www.bgxiong.com/goods/9p65SRB2Sl)

BGXiong Infinite Canvas（npm 包名 `@bgxiong/infinite-canvas`）是一套可缩放的 React 画布库，提供节点、选区、尺寸调整、端口和连线。宿主负责节点内容、连接规则、主题和持久化。本库不依赖桌面应用或数据库。

本仓库中的当前版本是 `0.1.0-rc.25`。包为 ESM，带 TypeScript 声明，需要 React 与 React DOM 19.2.4 或兼容的 19.x。包清单仍标记为 `private: true`。获取途径为本仓库：[IM-DaXiong/bgxiong-infinite-canvas](https://github.com/IM-DaXiong/bgxiong-infinite-canvas)。项目源码许可证尚未确定。

## 能做什么

- 在可测量宽高的容器中缩放、平移画布
- 拖动卡片、框选、从瓦片边框调整尺寸
- 从输出端口连线、改接或断开，也可把连线拖到空白处新建并连接文本节点
- 编辑标题、添加或删除节点，以及 Reset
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
npm install ./bgxiong-infinite-canvas-0.1.0-rc.25.tgz
```

引入默认 CSS，并给画布一个具有实际宽高的容器：

```tsx
import { InfiniteCanvas } from "@bgxiong/infinite-canvas";
import "@bgxiong/infinite-canvas/styles.css";
```

受控视口更新、渲染回调、端口手势和图谱提交，见[集成指南](docs/integration-guide.md)和[仓库内示例宿主](examples/browser/src/App.tsx)。`.bgx-canvas-theme` 包装器提供默认主题；宿主也可以提供自己的 CSS 变量。本包没有持久化后端。

比格熊官网 [www.bgxiong.com](https://www.bgxiong.com)｜微信公众号：天途影像｜[比格熊开发治理 Skill](https://www.bgxiong.com/goods/9p65SRB2Sl)
