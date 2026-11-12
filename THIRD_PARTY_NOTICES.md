# Third-party notices

- **Lucide `refresh-cw`** (adapted inline path in
  `src/components/CanvasZoomHud.tsx`): [upstream SVG](https://github.com/lucide-icons/lucide/blob/main/icons/refresh-cw.svg)
  and [ISC license](https://lucide.dev/license). See
  [the bundled upstream license text](licenses/lucide-LICENSE.txt).
- **Feather `message-circle`** (matching path in the dialogue glyph of
  `src/components/canvas/CanvasNodeKindIcon.tsx`):
  [upstream SVG](https://github.com/feathericons/feather/blob/v4.29.2/icons/message-circle.svg)
  and [MIT license](licenses/feather-LICENSE.txt). The remaining node glyphs
  and resize marks are inline geometry; no icon library is loaded at runtime.
- **React and React DOM**: external peer dependencies in the library build.
  The example installs their separately licensed npm packages. Their notices
  accompany those dependencies. The example archive contains its source and
  lockfile, rather than a bundled React build.
- **Example assets**: the repository fixture defines both graphs. The PNG is
  the abstract 160 × 120 color grid tracked with the initial example; it
  contains no embedded metadata. The example uses system fonts and ships no
  fonts.

These notices do not grant a license to the project's own code. The notice
texts accompany the frozen npm tarball in the private release bundle.
Keep the bundle and its notices together. A versioned public build must include the notices in the
tarball itself.
