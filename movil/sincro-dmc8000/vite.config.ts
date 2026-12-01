import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icono.svg"],
      manifest: {
        name: "Sincronismo grupo–red · DMC 8000",
        short_name: "Sincro DMC",
        description: "Ventanas de cierre, reparto con red, diagnóstico y pruebas de sincronismo, sin conexión.",
        lang: "es",
        start_url: "./",
        display: "standalone",
        background_color: "#11151c",
        theme_color: "#11151c",
        icons: [{ src: "icono.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
      },
      workbox: { globPatterns: ["**/*.{js,css,html,svg}"] },
    }),
  ],
  test: { environment: "node", include: ["src/tests/**/*.test.ts"] },
});
