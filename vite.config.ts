import { defineConfig } from "vitest/config";
import { gameDataPlugin } from "./scripts/vite-plugin-game-data.ts";

export default defineConfig({
  // Relative URLs, so the site works under any path (it is hosted at /nms-crafting-map/).
  base: "./",
  plugins: [gameDataPlugin()],
  build: {
    // public/assets holds the item icons; keep Vite's bundles apart from them.
    assetsDir: "build",
    target: "es2024",
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
