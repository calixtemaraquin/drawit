import { appendFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [
    react(),
    {
      // The list below only knows the libraries.
      name: "font-license",
      async writeBundle({ dir }) {
        await appendFile(
          resolve(dir!, "licenses.md"),
          `\n${await readFile("src/fonts/LICENSE.md", "utf8")}`,
        );
      },
    },
  ],
  // Loaded on demand; bundled up front so the dev server never reloads mid-use.
  optimizeDeps: { include: ["tesseract.js"] },
  build: {
    // The licences of the libraries must travel with every copy of Drawit.
    license: { fileName: "licenses.md" },
    ...(mode === "standalone"
      ? {
          outDir: "dist/portable",
          assetsInlineLimit: (filePath) => /\.(webp|woff2|ttf)$/.test(filePath),
          rollupOptions: { output: { inlineDynamicImports: true } },
          // The single-file build carries PDF.js and MathJax.
          chunkSizeWarningLimit: 6000,
        }
      : {
          chunkSizeWarningLimit: 1500,
          // The app, then its presentation in two languages.
          rollupOptions: {
            input: {
              index: "index.html",
              fr: "fr/index.html",
              en: "en/index.html",
            },
          },
        }),
  },
}));
