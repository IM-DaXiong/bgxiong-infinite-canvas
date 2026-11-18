# Release and verification

手势算法及其验收合同见[画布开发规范](DEVELOPMENT.md#触摸板平移方向)。

## Frozen candidate

- Package: `@bgxiong/infinite-canvas@0.1.0-rc.4`, ESM, 117982 bytes.
- Runtime source: `a48d5fb22b049d2f833b720486616392357d75ec`.
- Tarball: `bgxiong-infinite-canvas-0.1.0-rc.4.tgz`.
- SHA-256: `57a094941511eb0b3f24471beb79c76f5d6bf72d76744969d0d2fa3d41029731`.
- Exports: `.` (JavaScript and TypeScript declarations) and `./styles.css`.
- Distribution: [private GitHub release](https://github.com/IM-DaXiong/bgxiong-infinite-canvas/releases/tag/v0.1.0-rc.4), with access controlled
  by repository permissions.
- Assets: `bgxiong-infinite-canvas-0.1.0-rc.4-private.zip` and its `SHA256SUMS`.
  The bundle includes the frozen tarball, example, and third-party license texts.

The source snapshot contains only the standalone package source, tests, package
locks, the browser example and its sample image, plus documentation. The example
tarball and the desktop host's vendored tarball use the same bytes. The example
has no dependency on the desktop checkout or on the desktop data directory.

## Verify a local copy

Check the SHA-256 of the downloaded ZIP against the `SHA256SUMS` release
asset. Then extract the ZIP and verify the nested tarball before running the
example. On PowerShell:

```powershell
$pack = 'examples/browser/vendor/bgxiong-infinite-canvas-0.1.0-rc.4.tgz'
$expected = '57a094941511eb0b3f24471beb79c76f5d6bf72d76744969d0d2fa3d41029731'
if ((Get-FileHash -LiteralPath $pack -Algorithm SHA256).Hash -ne $expected) {
  throw 'Canvas tarball SHA-256 mismatch'
}
tar -tf $pack
```

Then follow [the browser example instructions](README.md#run-the-browser-example).
For a clean trial, use a new directory with no `node_modules` and use
`npm ci --cache <new-empty-cache-directory>` to avoid reusing the usual cache.

## Future public release criteria

1. Record the rights holder's project license, copyright notice and approved
   file scope. The standalone source and private release are maintained here.
2. Include the project `LICENSE`, [third-party notices](THIRD_PARTY_NOTICES.md)
   and their license texts in both the source and the package. The frozen rc.4
   lacks these package files and declares `private: true`. Leave it unchanged.
   Use a new package version for the release metadata and notices; if npm
   publication is part of the release, set the appropriate package visibility
   in that new version. Keep the verified runtime source unchanged and compare
   built JavaScript, declarations and CSS byte-for-byte with rc.4.
3. Publish versioned source, the complete npm tarball, a browser-example
   archive with its relative tarball and lock, and a SHA-256 file. The
   npm tarball should contain only the manifest, distribution output, README
   and license/notice material. Keep dependency directories, source maps,
   user data, product code and internal receipts out of release assets.
4. From a fresh directory with no repository or npm cache, download the public
   assets without private credentials, verify their checksums, install, build,
   and run the example. Verify the desktop host can restore the same tarball
   through its dependency lock before recording a consumer version change.
