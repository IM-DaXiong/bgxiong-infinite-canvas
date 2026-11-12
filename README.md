# Infinite Canvas

A React library for a zoomable canvas with nodes, selection, resizing, ports,
and edges. The host owns node content, connection rules, theme, and persistence.
The library does not need the desktop application or a database.

## Run the browser example

Use Node.js 20.19+ on the 20.x line, or Node.js 22.12+ on supported newer lines.
This candidate was tested with Node.js 25.9.0 and npm 11.12.1.

A complete review bundle includes the locked tarball at
`examples/browser/vendor/bgxiong-infinite-canvas-0.1.0-rc.4.tgz`. If you
checked out the source separately, place the matching tarball at that location
before installing. See [release and verification instructions](RELEASING.md)
for its digest.

```sh
cd examples/browser
npm ci
npm run build
npm run preview -- --host 127.0.0.1
```

Open the URL printed by Vite. The small graph starts with four nodes and two
links. Use the zoom buttons, drag a card, drag from one output port to an
unused input port on another card, or drag a rectangle from blank space to
select nodes. The dense graph has 1,000 nodes and 800 links. The example keeps
edits in React state and resets on reload. For development use `npm run dev`.

## Use the library

Install the exact tarball in your own React app using
`npm install ./bgxiong-infinite-canvas-0.1.0-rc.4.tgz`.
The package is ESM with TypeScript declarations and requires React and
React DOM 19.2.4 or a compatible 19.x release. Import the default CSS and
give the canvas a container with a measured width and height.

```tsx
import { InfiniteCanvas } from "@bgxiong/infinite-canvas";
import "@bgxiong/infinite-canvas/styles.css";
```

See [the example host](examples/browser/src/App.tsx) for controlled viewport
updates, render callbacks, port gestures and graph commits. The
`.bgx-canvas-theme` wrapper supplies the default theme; a host can supply its
own CSS variables. The package has no persistence backend.

From the library root, `npm ci`, `npm test`, and `npm run build` verify the
source. See [third-party notices](THIRD_PARTY_NOTICES.md). This is an internal
candidate; the project source license has not been assigned.
