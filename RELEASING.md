# 发行与校验

手势算法及其验收合同见[画布开发规范](DEVELOPMENT.md#触摸板平移方向)。

## 当前包装

本仓库源码和 `package.json` 描述的是
`@bgxiong/infinite-canvas@0.1.0-rc.28`。该包为 ESM，导出
`.`（JavaScript 与 TypeScript 声明）以及 `./styles.css`。
清单仍标记为 `private: true`。项目许可见 [LICENSE](LICENSE)。本仓库目前是私有的；除非权利人另行授权，否则不要更改其可见性，也不要执行 `npm publish`。

本仓库目前仅有 Git 标签 `v0.1.0-rc.4`。该标签是历史冻结候选，不能代表当前源码。请从本仓库构建并打包，而不要把较旧的 GitHub Release 当作当前包装。

## 构建与打包

在仓库根目录执行：

```sh
npm ci
npm test
npm run build
npm pack
```

`npm run typecheck` 目前不能作为发行门槛。它仍会因为 `tsconfig.json` 纳入的既有测试而失败。请优先使用 `npm test` 和 `npm run build`（后者使用排除测试的 `tsconfig.build.json`）。

这会生成 `bgxiong-infinite-canvas-0.1.0-rc.28.tgz`（文件名跟随 `package.json`）。请记录你刚打包出的文件的 SHA-256。仓库内浏览器示例不会从 `examples/browser/vendor/` 安装这个 tarball。它在本地完成库构建后，依赖仓库根目录的 `"@bgxiong/infinite-canvas": "file:../.."`。若要运行示例，请在仓库根目录使用 `npm run demo`，或遵循[入门指南](docs/getting-started.md)和 README 中的[运行演示](README.md#运行演示)一节。

打包出的 tarball 用于把本库安装到**单独的**应用中，或供维护者归集。维护者可以把通过校验的 tarball 复制到 [RELEASE_OUTPUTS.md](RELEASE_OUTPUTS.md) 中说明的 `release-bgxiong-infinite-canvas` 目录。

用 PowerShell 校验你刚打包的 tarball（把期望哈希换成你记录的摘要；若文件写到了别处，请调整路径）：

```powershell
$pack = 'bgxiong-infinite-canvas-0.1.0-rc.28.tgz'
$expected = '<sha256-of-the-tarball-you-just-packed>'
if ((Get-FileHash -LiteralPath $pack -Algorithm SHA256).Hash -ne $expected) {
  throw 'Canvas tarball SHA-256 mismatch'
}
tar -tf $pack
```

若要干净地试用仓库内示例，请使用没有 `node_modules` 的检出，并在仓库根目录执行 `npm ci`，然后执行 `npm run demo`。若要避免复用日常 npm 缓存，可以传入 `npm ci --cache <new-empty-cache-directory>`。

npm tarball 应只包含清单、发行输出、README、[LICENSE](LICENSE) 和 [第三方声明](THIRD_PARTY_NOTICES.md)（及其许可文本）。不要把依赖目录、source map、用户数据和内部回执放进发行资产。

## 历史冻结候选（v0.1.0-rc.4）

以下事实只适用于较旧的私有 GitHub Release，不得当作当前 `0.1.0-rc.28` 包装的摘要或文件名。

- 包装：`@bgxiong/infinite-canvas@0.1.0-rc.4`，ESM，117982 字节。
- 运行时源码：`a48d5fb22b049d2f833b720486616392357d75ec`。
- Tarball：`bgxiong-infinite-canvas-0.1.0-rc.4.tgz`。
- SHA-256：`57a094941511eb0b3f24471beb79c76f5d6bf72d76744969d0d2fa3d41029731`。
- 分发：[私有 GitHub Release](https://github.com/IM-DaXiong/bgxiong-infinite-canvas/releases/tag/v0.1.0-rc.4)，访问由仓库权限控制。
- 资产：`bgxiong-infinite-canvas-0.1.0-rc.4-private.zip` 及其 `SHA256SUMS`。该包曾包含冻结的 tarball、示例和第三方许可文本。

那次快照包含独立包装源码、测试、包锁、浏览器示例及其样例图片，以及文档。示例和桌面宿主当时可以 vendor 同一份 tarball 字节。示例不依赖桌面检出或桌面数据目录。当前仓库内示例已不再使用 vendor tarball。

## 未来公开发行条件

1. 项目许可已记录在根目录 [LICENSE](LICENSE)，版权声明为 Copyright (c) 2026 BGXiong / 比格熊（天途影像）。独立源码在本仓库维护。第三方组件声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
2. 在源码和包装中同时包含项目 `LICENSE`、[第三方声明](THIRD_PARTY_NOTICES.md) 及其许可文本。当前包装仍声明 `private: true`。打新的包装版本时应把这些文件放进 tarball；若发行包含向 npm 发布，只在获得授权后，再在该新版本中设置合适的包装可见性。
3. 发布带版本的源码、完整的 npm tarball、带锁文件的浏览器示例归档，以及 SHA-256 文件。npm tarball 应只包含清单、发行输出、README，以及许可证或声明材料。仓库内示例当前在库构建之后依赖 `file:../..`，而不是 vendor tarball；若要制作公开的示例归档，请写明该归档应如何安装。
4. 在没有仓库或 npm 缓存的全新目录中，不借助私有凭据获取公开资产，校验其校验和，完成安装、构建并运行示例后，再记录消费者版本变更。
