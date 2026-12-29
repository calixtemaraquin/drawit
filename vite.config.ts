import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react()],
  // Loaded on demand; bundled up front so the dev server never reloads mid-use.
  optimizeDeps: { include: ["tesseract.js"] },
  build: {
    // The licences of the libraries must travel with every copy of Drawit.
    license: { fileName: "licenses.md" },
    ...(mode === "standalone"
      ? {
          outDir: "dist/portable",
          assetsInlineLimit: (filePath) => /\.(webp|woff2)$/.test(filePath),
          rollupOptions: { output: { inlineDynamicImports: true } },
          // The single-file build carries PDF.js and MathJax.
          chunkSizeWarningLimit: 6000,
        }
      : { chunkSizeWarningLimit: 1500 }),
  },
}));
