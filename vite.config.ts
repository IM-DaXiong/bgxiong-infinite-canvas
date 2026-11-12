import { realpathSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const sourceRoot = realpathSync(fileURLToPath(new URL("./src", import.meta.url)));
const isReact = (id: string) => /^(react|react-dom)(\/|$)/.test(id);

export default defineConfig({
  plugins: [
    react(),
    {
      name: "verify-canvas-library-dependencies",
      generateBundle(_options, bundle) {
        for (const output of Object.values(bundle)) {
          if (output.type !== "chunk") continue;
          for (const importer of Object.keys(output.modules)) {
            if (importer.startsWith("\0vite:")) continue;
            if (!isAbsolute(importer)) this.error(`Unexpected bundled module: ${importer}`);
            const file = realpathSync(importer.split("?")[0]);
            const path = relative(sourceRoot, file);
            if (path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) {
              this.error(`Canvas module outside src: ${file}`);
            }
          }
          for (const dependency of [...output.imports, ...output.dynamicImports]) {
            if (!isReact(dependency)) this.error(`Unexpected runtime import: ${dependency}`);
          }
        }
      },
    },
  ],
  build: {
    sourcemap: false,
    lib: {
      entry: resolve(sourceRoot, "index.ts"),
      formats: ["es"],
      fileName: () => "index.js",
      cssFileName: "styles",
    },
    rollupOptions: { external: isReact },
  },
});
