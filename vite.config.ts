import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig(() => ({
  server: {
    host: "::",
    port: 8080,
    hmr: { overlay: false },
  },
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes("@vladmandic/face-api") || id.includes("@tensorflow")) return "vendor-faceapi";
          if (id.includes("leaflet")) return "vendor-map";
          if (id.includes("@supabase")) return "vendor-supabase";
          if (id.includes("framer-motion")) return "vendor-motion";
          if (id.includes("@tanstack")) return "vendor-query";
          if (id.includes("node_modules/react") || id.includes("react-dom") || id.includes("react-router")) return "vendor-react";
        },
      },
    },
  },
}));
