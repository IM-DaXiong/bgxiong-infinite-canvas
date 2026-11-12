# Infinite Canvas

Internal S1 candidate for the shared canvas renderer and interaction layer. The
package exposes the canvas, node shell, ports, edges, connection intent and
optional desktop bindings. A host supplies content, connections, layout commits,
and persistence. The browser example keeps its graph in React state.

Build and test with `npm ci`, `npm test`, and `npm run build`. Both consumers
install the same packed archive. The browser example expects it in
`examples/browser/vendor/`. Run its own `npm ci` and `npm run dev` after placing
the archive there. Import `@bgxiong/infinite-canvas/styles.css` for the default
theme and canvas interactions.

The distribution and source license will be determined in S3.
