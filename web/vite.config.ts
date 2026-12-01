import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  base: "./",
  build: {
    // 不产出 sourcemap，避免泄露源码并减小体积。
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // 分包：框架、图标、其余第三方各自独立 chunk，便于并行加载与长缓存。
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return;
          if (id.includes("react-dom") || id.includes(`${path.sep}react${path.sep}`)) {
            return "react-vendor";
          }
          if (id.includes("lucide-react")) {
            return "icons";
          }
          return "vendor";
        },
      },
    },
  },
});
