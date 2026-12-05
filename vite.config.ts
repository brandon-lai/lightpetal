import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    {
      // Minifying drops three.js's @license header, and the fonts arrive as
      // bare WOFF2 files, so the full licence texts ship beside the bundle.
      name: "third-party-notices",
      apply: "build",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "THIRD_PARTY_NOTICES.txt",
          source: readFileSync(resolve(import.meta.dirname, "THIRD_PARTY_NOTICES.txt"), "utf8"),
        });
      },
    },
  ],
  build: {
    target: "es2022",
    // three.js alone is about 620 kB before gzip; it is the piece, not bloat.
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        notFound: resolve(import.meta.dirname, "404.html"),
      },
    },
  },
  server: { host: "127.0.0.1", strictPort: true },
});
