import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: "src/renderer",
  plugins: [react()],
  clearScreen: false,
  server: { port: 1430, strictPort: true },
  build: { outDir: "../../out/renderer", emptyOutDir: true, target: ["chrome120", "safari16"] },
});
