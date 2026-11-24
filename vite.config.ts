import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  build:
    mode === "standalone"
      ? {
          outDir: "dist/portable",
          rollupOptions: { output: { inlineDynamicImports: true } },
          chunkSizeWarningLimit: 3000,
        }
      : { chunkSizeWarningLimit: 1500 },
}));
