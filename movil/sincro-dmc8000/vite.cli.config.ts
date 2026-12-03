import { defineConfig } from "vite";

// Compila solo la CLI (sin React ni PWA) a un módulo ES para Node.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: "dist-cli",
    emptyOutDir: true,
    target: "node20",
    minify: false,
    lib: { entry: "src/cli/comandos.ts", formats: ["es"], fileName: () => "comandos.mjs" },
  },
});
