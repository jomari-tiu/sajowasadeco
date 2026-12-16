import path from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  server: {
    port: 5173,
    // Proxy API calls to Express so the browser sees one origin (cookies stay SameSite=strict).
    proxy: { "/api": { target: "http://localhost:4000", changeOrigin: true } },
  },
});
