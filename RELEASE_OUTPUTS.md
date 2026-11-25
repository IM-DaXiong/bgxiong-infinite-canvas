# 本仓交付归集入口

维护者可以把已验收的发行包归集到环境变量 `BGX_RELEASE_ROOT` 指向的目录。每台机器自己设置该变量，不要在仓库文档里写死盘符、用户名或其他机器绝对路径。外部使用者构建或安装本包时不需要这个目录。

在该根目录下按用途与项目名平级放置成品，例如：

- `dev-bgxiong-infinite-canvas`
- `release-bgxiong-infinite-canvas`
- `cdn-bgxiong-infinite-canvas`（如有 CDN 载荷）
- `deploy-bgxiong-infinite-canvas`（如有部署载荷）

进入对应项目目录即可选取或复制成品。包内的模块或平台结构保持不变。若有 CDN 对象，只把该远端前缀下的成套载荷放进对应目录，上传时拖其中内容，不要把本机分类父目录当成包装层。

同一项目、用途、类型、平台或渠道只保留有版本或构建证据的最新完整成品；核验后再删除旧版，不要按复制时间判断新旧。源码 checkout、工具缓存、运行中的安装目录、配置、密钥、私有配置、数据库或备份、以及日志都不要迁入该根目录。

## 本包产物

BGXiong Infinite Canvas 的对外交付物是 npm tarball（以及随后附带的许可与摘要文件）。`dist/` 只是仓库内的编译输出，不能单独当作已交付成品。保留 tarball 内部的 `package/` 布局，不要再外包一层。未经权利人授权，不要执行 `npm publish`。

在仓库根目录完成 `npm ci`、`npm test`、`npm run typecheck` 和 `npm run build` 后，把包打到发行目录。先确认已经设置 `BGX_RELEASE_ROOT`。

Unix-like shells:

```sh
npm pack --pack-destination "$BGX_RELEASE_ROOT/release-bgxiong-infinite-canvas"
```

PowerShell:

```powershell
if (-not $env:BGX_RELEASE_ROOT) { throw 'Set BGX_RELEASE_ROOT to your delivery root' }
npm pack --pack-destination (Join-Path $env:BGX_RELEASE_ROOT 'release-bgxiong-infinite-canvas')
```

ZIP、摘要或其他成套校验文件应与对应 tarball 放在同一目录。完成归集后，记录真实目标路径、版本、文件闭包与摘要，以及实际做过的验证；空目录或一次复制成功不能代替构建、测试或运行验收。

更完整的跨项目归集约定若存在，属于维护者本机文档，不是使用本仓库或安装本包的前提。
