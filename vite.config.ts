import { defineConfig } from "vitest/config";
import { gameDataPlugin } from "./scripts/vite-plugin-game-data";

export default defineConfig({
  // Relative URLs, so the site works under any path (it is hosted at /crafting-map/).
  base: "./",
  plugins: [gameDataPlugin()],
  build: {
    outDir: "_site",
    // public/assets holds the item icons; keep Vite's bundles apart from them.
    assetsDir: "build",
    target: "es2022",
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
